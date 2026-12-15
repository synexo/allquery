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
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createSecrets, checkPlayerText, nearby, cleanSeed, DEFAULT_SEED, type Clock, type KeyRing, type Message, type PackFile, type Registry, type SecretKey, type Status, type System, type TurnResult, type WorldSave } from '../engine/index.js';
import { createHost, type Host, type HostTurn } from './hosts.js';
import { createWorldStore, type WorldStore } from './worldstore.js';

export const MAX_CHARACTERS = 8;
/** A character's name: a letter first, then letters, spaces, hyphens or apostrophes; 2 to 24 long. */
const NAME = /^[A-Za-z][A-Za-z' -]{1,23}$/;
/** Commands one request may carry (client automation), each still within the rate limit. */
export const MAX_BATCH = 10;

interface Character { id: string; name: string; key: string }
interface Account { created: number; characters: Character[] }

export interface WorldsOptions {
  data: string; registry: Registry; systems: System[]; clock: Clock; secretKey: SecretKey; disabled?: string[]; actorMemory?: boolean;
  /** Stage 8: region shards per world (0: the world runs in the server's own thread), and how they run. */
  shards?: number; shardMode?: 'worker' | 'local'; block?: number;
  /** Fold a world's log into a new snapshot once it holds this many deltas (server/worldstore.ts). */
  compactAt?: number;
  /** The packs the registry was made from (shards in workers build their own registry from them). */
  packs?: { source: string; file: PackFile }[];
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
  for (const f of readdirSync(ACC).filter((f) => f.endsWith('.json'))) {
    const a = JSON.parse(readFileSync(join(ACC, f), 'utf8')) as Account;
    for (const c of a.characters) { keys.set(c.id, Buffer.from(c.key, 'hex')); names.set(c.name.toLowerCase(), c.id); owner.set(c.id, f.slice(0, -5)); }
  }
  const ring: KeyRing = { get: (id) => keys.get(id) };

  function account(token: unknown): { h: string; a: Account } | null {
    if (typeof token !== 'string' || !/^[0-9a-f-]{36}$/.test(token)) return null;
    const h = hashOf(token), p = join(ACC, h + '.json');
    if (!existsSync(p)) return null;
    return { h, a: JSON.parse(readFileSync(p, 'utf8')) as Account };
  }
  const saveAccount = (h: string, a: Account) => write(join(ACC, h + '.json'), a);

  function newAccount(): { token: string } {
    const token = randomUUID();
    saveAccount(hashOf(token), { created: o.clock.now(), characters: [] });
    return { token };
  }

  function checkName(name: unknown, self?: string): string | { error: string } {
    if (typeof name !== 'string') return { error: 'A name, please.' };
    const t = checkPlayerText(name, 'name', o.registry);
    if (!t.ok || !NAME.test(t.text)) return { error: 'That name won\'t do here. Use letters (and spaces, hyphens or apostrophes), 2 to 24 of them.' };
    const taken = names.get(t.text.toLowerCase());
    if (taken && taken !== self) return { error: 'Someone here is already called ' + t.text + '.' };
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
  interface Loaded { seed: string; store: WorldStore; host: Host; timer: ReturnType<typeof setTimeout> | null; running: number; paused: Promise<void> | null; idle: (() => void) | null }
  const worlds = new Map<string, Loaded>();
  const loading = new Map<string, Promise<Loaded>>();
  const hostOptions = (seed: string) => ({
    shared: { registry: o.registry, systems: o.systems, clock: o.clock, secrets: createSecrets(o.secretKey, seed), disabled: o.disabled, actorMemory: o.actorMemory, keys: ring },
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
        const store = createWorldStore(join(WORLDS, seed), seed, o.compactAt ? { compactAt: o.compactAt } : {});
        // a world that is there but can't be read stops here: starting it afresh would write over it
        const save: WorldSave = store.load();
        // characters erased while this world was not loaded
        for (const id of Object.keys(save.players)) if (!keys.has(id)) delete save.players[id];
        const host = await createHost(save, hostOptions(seed));
        const L: Loaded = { seed, store, host, timer: null, running: 0, paused: null, idle: null };
        worlds.set(seed, L);
        loading.delete(seed);
        return L;
      })();
      p.catch(() => loading.delete(seed));
      loading.set(seed, p);
    }
    return p;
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
    return use(L, async (h) => (h.playing(f.c.id) ? { messages: await h.poll(f.c.id), online: h.online() } : { messages: [] }));
  }

  async function leave(token: unknown, id: unknown, seed: unknown) {
    const f = characterOf(token, id);
    if (!f) return { error: 'no such character' };
    const L = await world(seed);
    await use(L, async (h) => { await h.leave(f.c.id); dirty(L); });
    return { left: true };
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
    await Promise.all([...worlds.values()].map(async (L) => {
      let open!: () => void;
      while (L.paused) await L.paused;
      L.paused = new Promise<void>((r) => { open = r; });
      try {
        if (L.running > 0) await new Promise<void>((r) => { L.idle = r; });
        L.idle = null;
        const snap = await L.host.snapshot();
        L.store.save(snap.save);
        await L.host.close();
        L.host = await createHost(snap.save, hostOptions(L.seed));
        for (const h of snap.hosted) await L.host.adopt(h);
      } finally { L.paused = null; open(); }
    }));
  }
  async function closeAll() { flushAll(); await Promise.all([...worlds.values()].map((L) => L.host.close())); }

  return {
    newAccount, newCharacter, rename, erase, play, act, poll, leave, tick, flushAll, reload, closeAll,
    characters: (token: unknown) => account(token)?.a.characters.map((c) => ({ id: c.id, name: c.name })) ?? null,
    /** The public log since `since`; with `near` (x, y) only what happened within `radius` rooms and news of the whole world. */
    sync: async (seed: unknown, since: number, near?: { x: number; y: number; radius: number }) => {
      const r = (await world(seed)).host.since(since);
      return near ? { next: r.next, deltas: nearby(r.deltas, near.x, near.y, near.radius) } : r;
    },
    world: async (seed: unknown) => (await world(seed)).host,
  };
}
export type Worlds = ReturnType<typeof createWorlds>;
