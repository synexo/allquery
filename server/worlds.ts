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
 * A shared world is one seed with one log, kept in <data>/worlds/<seed>/world.json
 * and written atomically a moment after it changes and on every world tick.
 *
 * Plain Node, paths built with node:path, so it runs on Windows and Linux.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createSharedWorld, createSecrets, checkPlayerText, cleanSeed, messagesFor, statusOf, newWorldSave, DEFAULT_SEED, WORLD_FORMAT, type Clock, type KeyRing, type Message, type Registry, type SecretKey, type SharedWorld, type System, type TurnResult, type WorldSave } from '../engine/index.js';

export const MAX_CHARACTERS = 8;
/** A character's name: a letter first, then letters, spaces, hyphens or apostrophes; 2 to 24 long. */
const NAME = /^[A-Za-z][A-Za-z' -]{1,23}$/;
/** Commands one request may carry (client automation), each still within the rate limit. */
export const MAX_BATCH = 10;

interface Character { id: string; name: string; key: string }
interface Account { created: number; characters: Character[] }

export interface WorldsOptions { data: string; registry: Registry; systems: System[]; clock: Clock; secretKey: SecretKey; disabled?: string[]; actorMemory?: boolean }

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
    for (const w of worlds.values()) if (w.w.game(f.c.id)) w.w.join(f.c.id, n);
    return { name: n };
  }

  /** Erase a character: their key goes, so what they wrote reads as erased in every world; they leave every world. */
  function erase(token: unknown, id: unknown): { erased: true } | { error: string } {
    const f = characterOf(token, id);
    if (!f) return { error: 'no such character' };
    f.acc.a.characters = f.acc.a.characters.filter((x) => x.id !== f.c.id);
    saveAccount(f.acc.h, f.acc.a);
    keys.delete(f.c.id); names.delete(f.c.name.toLowerCase()); owner.delete(f.c.id);
    for (const w of worlds.values()) { w.w.erase(f.c.id); dirty(w); }
    return { erased: true };
  }

  // ---- worlds ----
  interface Loaded { seed: string; w: SharedWorld; timer: ReturnType<typeof setTimeout> | null }
  const worlds = new Map<string, Loaded>();
  const worldPath = (seed: string) => join(WORLDS, seed, 'world.json');
  function world(seedIn: unknown): Loaded {
    const seed = (typeof seedIn === 'string' && cleanSeed(seedIn)) || DEFAULT_SEED;
    let L = worlds.get(seed);
    if (L) return L;
    mkdirSync(join(WORLDS, seed), { recursive: true });
    let save: WorldSave = newWorldSave(seed);
    try { const s = JSON.parse(readFileSync(worldPath(seed), 'utf8')) as WorldSave; if (s.format === WORLD_FORMAT && s.seed === seed) save = s; } catch { /* a new world */ }
    // characters erased while this world was not loaded
    for (const id of Object.keys(save.players)) if (!keys.has(id)) delete save.players[id];
    const w = createSharedWorld(save, { registry: o.registry, systems: o.systems, clock: o.clock, secrets: createSecrets(o.secretKey, seed), disabled: o.disabled, actorMemory: o.actorMemory, keys: ring });
    L = { seed, w, timer: null };
    worlds.set(seed, L);
    return L;
  }
  function flush(L: Loaded) { if (L.timer) { clearTimeout(L.timer); L.timer = null; } write(worldPath(L.seed), L.w.save()); }
  function dirty(L: Loaded) { if (!L.timer) { L.timer = setTimeout(() => flush(L), 2000); L.timer.unref?.(); } }

  function result(L: Loaded, id: string, lines: Parameters<typeof messagesFor>[1], queries: string[], extra: Partial<TurnResult> & { wait?: number } = {}): TurnResult & { wait?: number; online: number } {
    const g = L.w.game(id)!;
    const { messages, meta } = messagesFor(g, lines);
    if (meta.some((m) => m.s === 'seed' || m.s === 'reset')) messages.push({ kind: 'text', style: 'dim', text: 'This world is shared with others: it can\'t be swapped or forgotten from inside it.' } as Message);
    return { messages, queries, status: statusOf(g), online: L.w.online().length, ...extra };
  }

  function play(token: unknown, id: unknown, seed: unknown) {
    const f = characterOf(token, id);
    if (!f) return { error: 'no such character' };
    const L = world(seed);
    const g = L.w.join(f.c.id, f.c.name);
    const r = L.w.command(f.c.id, 'look');
    dirty(L);
    const lines = g.player.woke ? [{ t: 'dim' as const, s: 'You remember where you were.' }, ...r.lines] : r.lines;
    return result(L, f.c.id, lines, r.queries);
  }

  function act(token: unknown, id: unknown, seed: unknown, inputs: string[], allow: () => boolean) {
    const f = characterOf(token, id);
    if (!f) return { error: 'no such character' };
    const L = world(seed);
    if (!L.w.game(f.c.id)) L.w.join(f.c.id, f.c.name);
    const lines: Parameters<typeof messagesFor>[1] = [], queries: string[] = [];
    let done = 0, wait: number | undefined;
    for (const input of inputs.slice(0, MAX_BATCH)) {
      if (done > 0 && !allow()) break;
      const r = L.w.command(f.c.id, input.slice(0, 500).trim() || 'look');
      lines.push(...r.lines); queries.push(...r.queries);
      if (r.wait) { wait = r.wait; break; }
      done++;
    }
    dirty(L);
    return result(L, f.c.id, lines, queries, { done, ...(wait ? { wait } : {}) } as Partial<TurnResult>);
  }

  function poll(token: unknown, id: unknown, seed: unknown) {
    const f = characterOf(token, id);
    if (!f) return { error: 'no such character' };
    const L = world(seed);
    if (!L.w.game(f.c.id)) return { messages: [] };
    return { messages: messagesFor(L.w.game(f.c.id)!, L.w.poll(f.c.id)).messages, online: L.w.online().length };
  }

  function leave(token: unknown, id: unknown, seed: unknown) {
    const f = characterOf(token, id);
    if (!f) return { error: 'no such character' };
    const L = world(seed);
    L.w.leave(f.c.id);
    dirty(L);
    return { left: true };
  }

  function tick() { for (const L of worlds.values()) { if (L.w.tick() > 0) dirty(L); } }
  function flushAll() { for (const L of worlds.values()) flush(L); }

  return {
    newAccount, newCharacter, rename, erase, play, act, poll, leave, tick, flushAll,
    characters: (token: unknown) => account(token)?.a.characters.map((c) => ({ id: c.id, name: c.name })) ?? null,
    sync: (seed: unknown, since: number) => world(seed).w.since(since),
    world: (seed: unknown) => world(seed).w,
  };
}
export type Worlds = ReturnType<typeof createWorlds>;
