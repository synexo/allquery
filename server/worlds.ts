/**
 * Accounts and shared worlds on the server (stage 7).
 *
 * An account is a private token (like a password) that holds several
 * characters. Only a hash of the token is stored, as the account file's name,
 * so the data folder never holds a token. Each character has a public id (what
 * world history stores), a display name that is unique on this server and can
 * be changed, and a key of its own for erasure (engine/seal.ts): what the
 * character writes about themselves is sealed under it, and erasing the
 * character deletes the key, so their words read as erased everywhere.
 *
 * A shared world is one seed with one log, kept in <data>/worlds/<seed>/ (server/worldstore.ts: a snapshot, a
 * log that only grows and the players' state); a moment after it changes and on every world tick, what is new
 * is appended.
 * Stage 8: it runs in this thread or in region shards (server/hosts.ts), and new
 * packs reach it without disconnecting anyone (`reload`).
 *
 * Plain Node, paths built with node:path, so it runs on Windows and Linux.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createSecrets, checkPlayerText, nearby, cleanSeed, isAdventurer, DEFAULT_SEED, type Clock, type KeyRing, type Message, type PackFile, type Registry, type SecretKey, type Status, type System, type TurnResult, type WorldSave } from '../engine/index.js';
import { createHost, type Host, type Hosted, type HostTurn } from './hosts.js';
import { createWorldStore, worldDir, worldsIn, type WorldStore } from './worldstore.js';
import { AWAKE_MS, createAdventurers } from './adventurers.js';

export const MAX_CHARACTERS = 8;
/** A character's name: a letter first, then letters, spaces, hyphens or apostrophes; 2 to 24 long. */
const NAME = /^[A-Za-z][A-Za-z' -]{1,23}$/;
/** Commands one request may carry (client automation), each still within the rate limit. */
export const MAX_BATCH = 10;

interface Character { id: string; name: string; key: string }
/** `recovery` is a hash of the account's recovery code, never the code itself. */
interface Account { created: number; characters: Character[]; recovery?: string }

/** Recovery codes: 25 letters and digits from Crockford's base 32 (no I, L, O or U), 125 bits, in groups of five. */
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function newRecoveryCode(): string {
  const b = randomBytes(25);
  const chars = [...b].map((x) => CROCKFORD[x & 31]).join('');
  return chars.match(/.{5}/g)!.join('-');
}
/** A code as typed: any case, any spaces or dashes, and the letters people mistake for digits read as those digits. */
export function cleanRecoveryCode(code: unknown): string | null {
  if (typeof code !== 'string') return null;
  const c = code.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return c.length === 25 && [...c].every((ch) => CROCKFORD.includes(ch)) ? c : null;
}

export interface WorldsOptions {
  data: string; registry: Registry; systems: System[]; clock: Clock;
  /** The world clock games read (engine/clock.ts); by default `clock`. `clock` itself is real time. */
  worldClock?: Clock;
  secretKey: SecretKey; disabled?: string[]; actorMemory?: boolean;
  /** Version 19 starts newcomers in a town (on unless false; tests built around the open-country start turn it off). */
  startInTown?: boolean;
  /** Stage 8: region shards per world (0: the world runs in the server's own thread), and how they run. */
  shards?: number; shardMode?: 'worker' | 'local'; block?: number;
  /** Fold a world's log into a new snapshot once it holds this many deltas (server/worldstore.ts). */
  compactAt?: number;
  /** The packs the registry was made from (shards in workers build their own registry from them). */
  packs?: { source: string; file: PackFile }[];
  /** Characters the server plays in each world (server/adventurers.ts); 0 or absent for none. */
  adventurers?: number;
}

export function createWorlds(o: WorldsOptions) {
  const ACC = join(o.data, 'accounts'), WORLDS = join(o.data, 'worlds');
  mkdirSync(ACC, { recursive: true }); mkdirSync(WORLDS, { recursive: true });
  const hashOf = (token: string) => createHash('sha256').update('allquery-account:' + token).digest('hex');
  const write = (p: string, v: unknown) => { const tmp = p + '.tmp'; writeFileSync(tmp, JSON.stringify(v)); renameSync(tmp, p); };

  // every character's key and name, loaded once
  const keys = new Map<string, Uint8Array>();
  const names = new Map<string, string>(); // lower-case name -> character id
  const owner = new Map<string, string>(); // character id -> account hash
  const recovering = new Map<string, string>(); // recovery code hash -> account hash
  for (const f of readdirSync(ACC).filter((f) => f.endsWith('.json'))) {
    const a = JSON.parse(readFileSync(join(ACC, f), 'utf8')) as Account;
    for (const c of a.characters) { keys.set(c.id, Buffer.from(c.key, 'hex')); names.set(c.name.toLowerCase(), c.id); owner.set(c.id, f.slice(0, -5)); }
    if (a.recovery) recovering.set(a.recovery, f.slice(0, -5));
  }
  const recoveryHash = (clean: string) => createHash('sha256').update('allquery-recovery:' + clean).digest('hex');
  const ring: KeyRing = { get: (id) => keys.get(id) };
  const adv = createAdventurers({ registry: o.registry, clock: o.clock, count: o.adventurers ?? 0, taken: (n) => names.has(n.toLowerCase()) });

  function account(token: unknown): { h: string; a: Account } | null {
    if (typeof token !== 'string' || !/^[0-9a-f-]{36}$/.test(token)) return null;
    const h = hashOf(token), p = join(ACC, h + '.json');
    if (!existsSync(p)) return null;
    return { h, a: JSON.parse(readFileSync(p, 'utf8')) as Account };
  }
  const saveAccount = (h: string, a: Account) => write(join(ACC, h + '.json'), a);

  /** A new account, with its recovery code: the only time the code is shown until the player asks for a new one. */
  function newAccount(): { token: string; recovery: string } {
    const token = randomUUID(), h = hashOf(token);
    const a: Account = { created: o.clock.now(), characters: [] };
    const recovery = setRecovery(h, a);
    saveAccount(h, a);
    return { token, recovery };
  }
  /** Give an account a new recovery code (the old one stops working). The caller saves the account. */
  function setRecovery(h: string, a: Account): string {
    if (a.recovery) recovering.delete(a.recovery);
    const code = newRecoveryCode();
    a.recovery = recoveryHash(cleanRecoveryCode(code)!);
    recovering.set(a.recovery, h);
    return code;
  }
  /** A new recovery code for an account (accounts made before codes existed get their first this way). */
  function recovery(token: unknown): { recovery: string } | { error: string } {
    const acc = account(token);
    if (!acc) return { error: 'no such account' };
    const code = setRecovery(acc.h, acc.a);
    saveAccount(acc.h, acc.a);
    return { recovery: code };
  }
  /**
   * Bring an account back with its recovery code, on a new device or after a browser forgot it: the account gets a
   * new token (the old one stops working, wherever it was) and a new code (the one just used is spent).
   */
  function recover(code: unknown): { token: string; recovery: string; characters: { id: string; name: string }[] } | { error: string } {
    const clean = cleanRecoveryCode(code);
    const old = clean ? recovering.get(recoveryHash(clean)) : undefined;
    const p = old ? join(ACC, old + '.json') : '';
    if (!old || !existsSync(p)) return { error: 'That recovery code doesn\'t open any account here.' };
    const a = JSON.parse(readFileSync(p, 'utf8')) as Account;
    const token = randomUUID(), h = hashOf(token);
    const next = setRecovery(h, a);
    // the account under its new name first, then the old name goes: a crash between leaves the old token working too
    saveAccount(h, a);
    rmSync(p, { force: true });
    for (const c of a.characters) owner.set(c.id, h);
    return { token, recovery: next, characters: a.characters.map((c) => ({ id: c.id, name: c.name })) };
  }

  function checkName(name: unknown, self?: string): string | { error: string } {
    if (typeof name !== 'string') return { error: 'A name, please.' };
    const t = checkPlayerText(name, 'name', o.registry);
    if (!t.ok || !NAME.test(t.text)) return { error: 'That name won\'t do here. Use letters (and spaces, hyphens or apostrophes), 2 to 24 of them.' };
    const taken = names.get(t.text.toLowerCase());
    if ((taken && taken !== self) || adv.holds(t.text)) return { error: 'Someone here is already called ' + t.text + '.' };
    return t.text;
  }

  function newCharacter(token: unknown, name: unknown): Character | { error: string } {
    const acc = account(token);
    if (!acc) return { error: 'no such account' };
    if (acc.a.characters.length >= MAX_CHARACTERS) return { error: 'An account holds at most ' + MAX_CHARACTERS + ' characters.' };
    const n = checkName(name);
    if (typeof n !== 'string') return n;
    const c: Character = { id: randomUUID(), name: n, key: randomBytes(32).toString('hex') };
    acc.a.characters.push(c);
    saveAccount(acc.h, acc.a);
    keys.set(c.id, Buffer.from(c.key, 'hex')); names.set(n.toLowerCase(), c.id); owner.set(c.id, acc.h);
    for (const L of worlds.values()) L.host.addKey(c.id, c.key);
    return c;
  }

  function characterOf(token: unknown, id: unknown): { acc: { h: string; a: Account }; c: Character } | null {
    const acc = account(token);
    const c = acc?.a.characters.find((x) => x.id === id);
    return acc && c ? { acc, c } : null;
  }

  function rename(token: unknown, id: unknown, name: unknown): { name: string } | { error: string } {
    const f = characterOf(token, id);
    if (!f) return { error: 'no such character' };
    const n = checkName(name, f.c.id);
    if (typeof n !== 'string') return n;
    names.delete(f.c.name.toLowerCase());
    f.c.name = n; names.set(n.toLowerCase(), f.c.id);
    saveAccount(f.acc.h, f.acc.a);
    // the new name is written down in each world at the character's next command there
    return { name: n };
  }

  /** Erase a character: their key goes, so what they wrote reads as erased in every world; they leave every world. */
  async function erase(token: unknown, id: unknown): Promise<{ erased: true } | { error: string }> {
    const f = characterOf(token, id);
    if (!f) return { error: 'no such character' };
    f.acc.a.characters = f.acc.a.characters.filter((x) => x.id !== f.c.id);
    saveAccount(f.acc.h, f.acc.a);
    keys.delete(f.c.id); names.delete(f.c.name.toLowerCase()); owner.delete(f.c.id);
    for (const L of worlds.values()) await use(L, async (h) => { await h.erase(f.c.id); dirty(L); });
    return { erased: true };
  }

  // ---- worlds ----
  /**
   * A loaded world: its host (this thread, or shards in worker threads) and the calls running on it. A reload
   * of the packs waits for those calls, swaps the host and lets the next calls through, so nobody is dropped.
   */
  interface Loaded {
    seed: string; store: WorldStore; host: Host; timer: ReturnType<typeof setTimeout> | null; running: number; paused: Promise<void> | null; idle: (() => void) | null;
    /** When a person last played in or watched this world (the adventurers play while it is recent). */
    human: number; adventuring: boolean;
  }
  const worlds = new Map<string, Loaded>();
  const loading = new Map<string, Promise<Loaded>>();
  const hostOptions = (seed: string) => ({
    shared: { registry: o.registry, systems: o.systems, clock: o.worldClock ?? o.clock, realClock: o.clock, secrets: createSecrets(o.secretKey, seed), disabled: o.disabled, actorMemory: o.actorMemory, ...(o.startInTown !== undefined ? { startInTown: o.startInTown } : {}), keys: ring },
    shards: o.shards ?? 0, mode: o.shardMode ?? 'worker', packs: o.packs ?? [], secretHex: o.secretKey.hex,
    keyHexes: () => Object.fromEntries([...keys].map(([id, k]) => [id, Buffer.from(k).toString('hex')])),
    ...(o.block ? { block: o.block } : {}),
  });
  const seedOf = (seedIn: unknown) => (typeof seedIn === 'string' && cleanSeed(seedIn)) || DEFAULT_SEED;
  async function world(seedIn: unknown): Promise<Loaded> {
    const seed = seedOf(seedIn);
    const L = worlds.get(seed);
    if (L) return L;
    let p = loading.get(seed);
    if (!p) {
      p = (async () => {
        const store = createWorldStore(join(WORLDS, worldDir(seed)), seed, o.compactAt ? { compactAt: o.compactAt } : {});
        // a world that is there but can't be read stops here: starting it afresh would write over it
        const save: WorldSave = store.load();
        // characters erased while this world was not loaded (adventurers have no account and stay)
        for (const id of Object.keys(save.players)) if (!keys.has(id) && !isAdventurer(id)) delete save.players[id];
        const host = await createHost(save, hostOptions(seed));
        const L: Loaded = { seed, store, host, timer: null, running: 0, paused: null, idle: null, human: 0, adventuring: false };
        worlds.set(seed, L);
        loading.delete(seed);
        return L;
      })();
      p.catch(() => loading.delete(seed));
      loading.set(seed, p);
    }
    return p;
  }
  /** A world that has been played in (an operator never makes one by asking for it). */
  async function made(seed: string): Promise<Loaded> {
    if (cleanSeed(seed) !== seed || (!worlds.has(seed) && !existsSync(join(WORLDS, worldDir(seed))))) throw new Error('No shared world ' + JSON.stringify(seed) + ' here.');
    return world(seed);
  }
  /** Run a call on a world's host (after any reload in progress). */
  async function use<T>(L: Loaded, f: (h: Host) => Promise<T> | T): Promise<T> {
    while (L.paused) await L.paused;
    L.running++;
    try { return await f(L.host); } finally { if (--L.running === 0 && L.idle) L.idle(); }
  }
  function flush(L: Loaded) { if (L.timer) { clearTimeout(L.timer); L.timer = null; } L.store.save(L.host.save()); }
  function dirty(L: Loaded) { if (!L.timer) { L.timer = setTimeout(() => flush(L), 2000); L.timer.unref?.(); } }

  function result(L: Loaded, r: HostTurn, extra: Partial<TurnResult> & { wait?: number } = {}): TurnResult & { wait?: number; online: number } {
    const messages = r.messages.slice();
    if (r.meta.some((m) => m.s === 'seed' || m.s === 'reset')) messages.push({ kind: 'text', style: 'dim', text: 'This world is shared with others: it can\'t be swapped or forgotten from inside it.' } as Message);
    return { messages, queries: r.queries, status: r.status, online: L.host.online(), ...(r.wait ? { wait: r.wait } : {}), ...extra };
  }

  async function play(token: unknown, id: unknown, seed: unknown) {
    const f = characterOf(token, id);
    if (!f) return { error: 'no such character' };
    const L = await world(seed);
    L.human = o.clock.now();
    return use(L, async (h) => {
      const r = await h.join(f.c.id, f.c.name);
      dirty(L);
      if (r.back) r.messages.unshift({ kind: 'text', style: 'dim', text: 'You remember where you were.' } as Message);
      return result(L, r);
    });
  }

  async function act(token: unknown, id: unknown, seed: unknown, inputs: string[], allow: () => boolean) {
    const f = characterOf(token, id);
    if (!f) return { error: 'no such character' };
    const L = await world(seed);
    L.human = o.clock.now();
    return use(L, async (h) => {
      const all: HostTurn = { messages: [], meta: [], queries: [], status: undefined as unknown as Status };
      let done = 0, wait: number | undefined;
      for (const input of inputs.slice(0, MAX_BATCH)) {
        if (done > 0 && !allow()) break;
        const r = await h.command(f.c.id, input.slice(0, 500).trim() || 'look', f.c.name);
        all.messages.push(...r.messages); all.meta.push(...r.meta); all.queries.push(...r.queries); all.status = r.status;
        if (r.wait) { wait = r.wait; break; }
        done++;
      }
      dirty(L);
      return result(L, all, { done, ...(wait ? { wait } : {}) } as Partial<TurnResult>);
    });
  }

  async function poll(token: unknown, id: unknown, seed: unknown) {
    const f = characterOf(token, id);
    if (!f) return { error: 'no such character' };
    const L = await world(seed);
    L.human = o.clock.now();
    return use(L, async (h) => (h.playing(f.c.id) ? { messages: await h.poll(f.c.id), online: h.online() } : { messages: [] }));
  }

  async function leave(token: unknown, id: unknown, seed: unknown) {
    const f = characterOf(token, id);
    if (!f) return { error: 'no such character' };
    const L = await world(seed);
    await use(L, async (h) => { await h.leave(f.c.id); dirty(L); });
    return { left: true };
  }

  /**
   * One round of the adventurers in every loaded world (server/main.ts calls this every ALLQUERY_ADVENTURER_MS). They
   * play while a person has been in the world or watched it within AWAKE_MS, and leave like a player when not.
   */
  async function adventure(): Promise<number> {
    let n = 0;
    for (const L of worlds.values()) {
      if (L.adventuring || L.paused) continue;
      L.adventuring = true;
      try {
        const acted = await use(L, (h) => adv.round(L.seed, h, o.clock.now() - L.human < AWAKE_MS));
        if (acted) dirty(L);
        n += acted;
      } finally { L.adventuring = false; }
    }
    return n;
  }
  /** The adventurers of a world, for someone who wants to watch it evolve. Watching keeps them playing. */
  async function watching(seed: unknown) {
    const L = await world(seed);
    L.human = o.clock.now();
    return use(L, (h) => ({ seed: L.seed, adventurers: adv.list(L.seed, h) }));
  }
  /** What one adventurer has done since turn `since` (each turn: what it typed and what the world answered). */
  async function watch(seed: unknown, who: unknown, since: number) {
    const L = await world(seed);
    L.human = o.clock.now();
    return use(L, (h) => (typeof who === 'string' && adv.turns(L.seed, h, who, since)) || { error: 'Nobody by that name is adventuring in this world.' });
  }

  function tick() { for (const L of worlds.values()) { if (!L.paused && L.host.tick() > 0) dirty(L); } }
  function flushAll() { for (const L of worlds.values()) flush(L); }

  /**
   * New packs, without disconnecting anyone (a MUD's copyover): each loaded world waits for the calls running on
   * it, keeps everyone's state and unread news, is rebuilt from its log with the new registry, and takes everyone
   * back where they stood. Packs only add, so nothing anyone has seen changes (server/reload.ts checks first).
   */
  async function reload(registry: Registry, packs: { source: string; file: PackFile }[]) {
    o.registry = registry; o.packs = packs;
    await Promise.all([...worlds.values()].map((L) => rebuild(L, () => undefined)));
  }
  /**
   * Stop a world between calls, keep everyone's state and unread news, let `f` change the save (an operator's
   * deltas, a player moved), then rebuild the world from its log and take everyone back where they stand.
   */
  async function rebuild<T>(L: Loaded, f: (s: { save: WorldSave; hosted: Hosted[] }) => T): Promise<T> {
    let open!: () => void;
    while (L.paused) await L.paused;
    L.paused = new Promise<void>((r) => { open = r; });
    try {
      if (L.running > 0) await new Promise<void>((r) => { L.idle = r; });
      L.idle = null;
      const snap = await L.host.snapshot();
      const out = f(snap);
      L.store.save(snap.save);
      await L.host.close();
      L.host = await createHost(snap.save, hostOptions(L.seed));
      for (const h of snap.hosted) await L.host.adopt(h);
      return out;
    } finally { L.paused = null; open(); }
  }
  async function closeAll() { flushAll(); await Promise.all([...worlds.values()].map((L) => L.host.close())); }

  return {
    newAccount, recovery, recover, newCharacter, rename, erase, play, act, poll, leave, tick, adventure, watching, watch, flushAll, reload, closeAll,
    characters: (token: unknown) => account(token)?.a.characters.map((c) => ({ id: c.id, name: c.name })) ?? null,
    /** The public log since `since`; with `near` (x, y) only what happened within `radius` rooms and news of the whole world. */
    sync: async (seed: unknown, since: number, near?: { x: number; y: number; radius: number }) => {
      const r = (await world(seed)).host.since(since);
      return near ? { next: r.next, deltas: nearby(r.deltas, near.x, near.y, near.radius) } : r;
    },
    world: async (seed: unknown) => (await world(seed)).host,
    /** The operator console (server/console.ts). Seeds come from operators, so only worlds already made open. */
    console: {
      list: async () => {
        const seeds = new Set([...worlds.keys(), ...worldsIn(WORLDS).map((w) => w.seed)]);
        return [...seeds].sort().map((seed) => ({ seed, loaded: worlds.has(seed), online: worlds.get(seed)?.host.online() ?? 0 }));
      },
      peek: async (seed: string) => { const L = await made(seed); return use(L, async (h) => ({ ...(await h.snapshot()), nameOf: (id: string) => h.world.nameOf(id) })); },
      operate: async <T>(seed: string, f: (s: { save: WorldSave; hosted: Hosted[] }) => T): Promise<T> => {
        const L = await made(seed);
        const r = await rebuild(L, f);
        return r;
      },
      sharedOptions: (seed: string) => hostOptions(seed).shared,
    },
  };
}
export type Worlds = ReturnType<typeof createWorlds>;
