/**
 * Storage for big worlds (server/worldstore.ts): a shared world's log is appended, not rewritten; compaction folds
 * it into a snapshot; a crash at any point loads to the same world; a world saved the old way still loads; and a
 * world that can't be read is never started afresh over itself.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { manualClock, newWorldSave, WORLD_FORMAT, type Delta, type WorldSave } from '../engine/index.js';
import { createWorldStore, eachLine, readWorld, worldDir, worldsIn, writeWorld, LEGACY, LOG, SNAPSHOT, STATE, WorldUnreadable } from '../server/worldstore.js';
import { createWorlds } from '../server/worlds.js';
import { reconcile } from '../server/reconcile.js';
import { coreRegistry, coreSystems, TEST_KEY } from './lib/helpers.js';

const dirs: string[] = [];
const tmp = () => { const d = mkdtempSync(join(tmpdir(), 'aq-store-')); dirs.push(d); return d; };
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

const SEED = 'store-seed';
const delta = (n: number, text = 'x'): Delta => ({ op: 'set', did: 'world.' + n, by: 'world', t: n, sv: 1, gv: 1, key: 'k' + n, prop: 'note', value: text } as unknown as Delta);
const world = (n: number, players: WorldSave['players'] = {}): WorldSave => ({ ...newWorldSave(SEED), deltas: Array.from({ length: n }, (_, i) => delta(i + 1)), players });
const lines = (p: string) => { const out: string[] = []; eachLine(p, (l) => { out.push(l); }); return out; };

describe('a world store', () => {
  it('saves what is new by appending it, and loads back the same world', () => {
    const dir = tmp(), store = createWorldStore(dir, SEED);
    expect(store.load()).toEqual(newWorldSave(SEED));
    const w = world(5, { p1: { pos: [1, 2, 0] } as never });
    expect(store.save(w)).toEqual({ appended: 0, compacted: true }); // a new world starts with a snapshot
    const snapSize = statSync(join(dir, SNAPSHOT)).size;
    w.deltas.push(delta(6), delta(7));
    expect(store.save(w)).toEqual({ appended: 2, compacted: false });
    expect(lines(join(dir, LOG))).toHaveLength(2);
    expect(statSync(join(dir, SNAPSHOT)).size).toBe(snapSize); // the snapshot was not touched
    expect(store.save(w)).toEqual({ appended: 0, compacted: false }); // nothing new, nothing appended
    expect(lines(join(dir, LOG))).toHaveLength(2);
    expect(readWorld(dir, SEED)).toEqual(w);
    // a second store over the same files picks up where the first stopped
    const again = createWorldStore(dir, SEED);
    expect(again.load()).toEqual(w);
    w.deltas.push(delta(8));
    expect(again.save(w)).toEqual({ appended: 1, compacted: false });
    expect(readWorld(dir, SEED)!.deltas).toHaveLength(8);
  });

  it('folds the log into a new snapshot once it has grown, and empties the log', () => {
    const dir = tmp(), store = createWorldStore(dir, SEED, { compactAt: 10 });
    store.load();
    const w = world(4);
    store.save(w);
    for (let i = 5; i <= 12; i++) { w.deltas.push(delta(i)); store.save(w); }
    expect(lines(join(dir, LOG))).toHaveLength(8);
    w.deltas.push(delta(13), delta(14));
    expect(store.save(w)).toEqual({ appended: 0, compacted: true });
    expect(readFileSync(join(dir, LOG), 'utf8')).toBe('');
    expect(lines(join(dir, SNAPSHOT))).toHaveLength(1 + 14);
    expect(readWorld(dir, SEED)).toEqual(w);
  });

  it('writes the whole world again when the log on disk is not where this one starts', () => {
    const dir = tmp(), store = createWorldStore(dir, SEED);
    store.load(); store.save(world(6));
    const other = world(3);
    other.deltas.push(delta(99));
    expect(store.save(other).compacted).toBe(true);
    expect(readWorld(dir, SEED)).toEqual(other);
  });

  it('ignores a flush that a crash cut short, but refuses a log broken in the middle', () => {
    const dir = tmp(), store = createWorldStore(dir, SEED);
    store.load();
    const w = world(3);
    store.save(w); w.deltas.push(delta(4)); store.save(w);
    appendFileSync(join(dir, LOG), '{"op":"set","did":"world.5"'); // torn
    expect(readWorld(dir, SEED)).toEqual(w);
    const again = createWorldStore(dir, SEED);
    expect(again.load()).toEqual(w);
    appendFileSync(join(dir, LOG), '\n' + JSON.stringify(delta(6)) + '\n');
    expect(() => readWorld(dir, SEED)).toThrow(WorldUnreadable);
  });

  it('a store never appends after a torn line: it compacts first', () => {
    const dir = tmp(), store = createWorldStore(dir, SEED);
    store.load();
    const w = world(3);
    store.save(w); w.deltas.push(delta(4)); store.save(w);
    appendFileSync(join(dir, LOG), '{"op":"set","did":"world.5"'); // torn
    const again = createWorldStore(dir, SEED);
    again.load();
    w.deltas.push(delta(5));
    expect(again.save(w).compacted).toBe(true);
    expect(readWorld(dir, SEED)).toEqual(w);
  });

  it('a log that outlived its compaction (a crash before it was emptied) loads without repeats', () => {
    const dir = tmp(), store = createWorldStore(dir, SEED, { compactAt: 2 });
    store.load();
    const w = world(3);
    store.save(w);
    w.deltas.push(delta(4)); store.save(w);
    const log = readFileSync(join(dir, LOG), 'utf8');
    w.deltas.push(delta(5)); w.deltas.push(delta(6));
    expect(store.save(w).compacted).toBe(true);
    writeFileSync(join(dir, LOG), log); // as if the crash came between the snapshot and emptying the log
    expect(readWorld(dir, SEED)).toEqual(w);
  });

  it('loads a world saved the old way, and its first save moves it to the new files', () => {
    const dir = tmp();
    mkdirSync(dir, { recursive: true });
    const old = world(4, { p1: { pos: [0, 0, 0] } as never });
    writeFileSync(join(dir, LEGACY), JSON.stringify(old));
    const store = createWorldStore(dir, SEED);
    expect(store.load()).toEqual(old);
    old.deltas.push(delta(5));
    expect(store.save(old).compacted).toBe(true);
    expect(existsSync(join(dir, LEGACY))).toBe(false);
    expect(existsSync(join(dir, LEGACY + '.old'))).toBe(true);
    expect(readWorld(dir, SEED)).toEqual(old);
  });

  it('a world that is there but can\'t be read is an error, never a new world', () => {
    const a = tmp();
    writeFileSync(join(a, LEGACY), '{"format":"allquery-world/1","seed":"store-seed","del');
    expect(() => createWorldStore(a, SEED).load()).toThrow(WorldUnreadable);
    const b = tmp();
    writeWorld(b, world(2));
    expect(() => readWorld(b, 'another-seed')).toThrow(/not world another-seed/);
    writeFileSync(join(b, STATE), '{');
    expect(() => readWorld(b, SEED)).toThrow(WorldUnreadable);
    const c = tmp();
    writeWorld(c, world(3));
    const snap = readFileSync(join(c, SNAPSHOT), 'utf8').split('\n');
    writeFileSync(join(c, SNAPSHOT), snap.slice(0, 3).join('\n') + '\n'); // a snapshot missing deltas
    expect(() => readWorld(c, SEED)).toThrow(/holds 2 deltas but says 3/);
    expect(readWorld(tmp(), SEED)).toBeNull();
  });

  it('reads lines across chunk boundaries and characters split between chunks', () => {
    const dir = tmp();
    const text = 'ünïcödé ✦ 星 '.repeat(4000); // each line is well over 64 KiB; 20 lines pass 1 MiB
    const w = { ...newWorldSave(SEED), deltas: Array.from({ length: 40 }, (_, i) => delta(i + 1, text + i)) };
    writeWorld(dir, w);
    expect(statSync(join(dir, SNAPSHOT)).size).toBeGreaterThan(2 << 20);
    expect(readWorld(dir, SEED)).toEqual(w);
  });

  it('keeps every save small when the world is big: a flush costs what changed', () => {
    const dir = tmp(), store = createWorldStore(dir, SEED);
    store.load();
    const w = world(30000);
    store.save(w);
    const before = statSync(join(dir, SNAPSHOT)).size;
    for (let i = 30001; i <= 30010; i++) { w.deltas.push(delta(i)); expect(store.save(w).appended).toBe(1); }
    expect(statSync(join(dir, SNAPSHOT)).size).toBe(before);
    expect(statSync(join(dir, LOG)).size).toBeLessThan(2000);
    expect(readWorld(dir, SEED)!.deltas).toHaveLength(30010);
  });
});

describe('shared worlds on the server', () => {
  function server(data: string) {
    return createWorlds({ data, registry: coreRegistry(), systems: coreSystems, clock: manualClock(Date.UTC(2026, 0, 1)), secretKey: TEST_KEY, compactAt: 1000 });
  }

  it('keeps a played world across a restart, appending as it goes', async () => {
    const data = tmp();
    const s = server(data);
    const { token } = s.newAccount();
    const c = s.newCharacter(token, 'Wenna') as { id: string };
    await s.play(token, c.id, 'store-play');
    for (const input of ['take all', 'n', 'drop all', 'carve hello', 'look']) await s.act(token, c.id, 'store-play', [input], () => true);
    s.flushAll();
    const dir = join(data, 'worlds', 'store-play');
    const saved = readWorld(dir, 'store-play')!;
    expect(saved.deltas.length).toBeGreaterThan(0);
    expect(saved.players[c.id]).toBeDefined();
    await s.act(token, c.id, 'store-play', ['carve again', 's'], () => true);
    s.flushAll();
    expect(lines(join(dir, LOG)).length).toBeGreaterThan(0); // the step was appended, not a rewrite
    const live = (await s.world('store-play')).save();
    await s.closeAll();
    expect(readWorld(dir, 'store-play')).toEqual(live);
    // a restarted server takes the character back where they stood
    const s2 = server(data);
    const back = await s2.play(token, c.id, 'store-play');
    expect(JSON.stringify((back as { messages: unknown }).messages)).toMatch(/remember where you were/);
    const now = (await s2.world('store-play')).save();
    expect(now.deltas.slice(0, live.deltas.length)).toEqual(live.deltas);
    expect(now.players[c.id]!.pos).toEqual(live.players[c.id]!.pos);
    await s2.closeAll();
  });

  it('refuses to open a world it can\'t read, and leaves the file as it was', async () => {
    const data = tmp();
    const dir = join(data, 'worlds', 'store-broken');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, LEGACY), '{"format":"' + WORLD_FORMAT + '","seed":"store-broken","deltas":[');
    const s = server(data);
    const { token } = s.newAccount();
    const c = s.newCharacter(token, 'Tamsin') as { id: string };
    await expect(s.play(token, c.id, 'store-broken')).rejects.toThrow(WorldUnreadable);
    s.flushAll();
    expect(readFileSync(join(dir, LEGACY), 'utf8')).toMatch(/"deltas":\[$/);
    expect(existsSync(join(dir, SNAPSHOT))).toBe(false);
    await s.closeAll();
  });

  it('nightly reconciliation checks shared worlds too', async () => {
    const data = tmp();
    const s = server(data);
    const { token } = s.newAccount();
    const c = s.newCharacter(token, 'Ysolde') as { id: string };
    await s.play(token, c.id, 'store-rec');
    await s.act(token, c.id, 'store-rec', ['take all', 'n', 'drop all'], () => true);
    await s.closeAll();
    const r = reconcile(data);
    expect(r.worlds).toBe(1);
    expect(r.problems).toEqual([]);
    // a thing made twice in the shared world's log is found
    const dir = join(data, 'worlds', 'store-rec');
    const w = readWorld(dir, 'store-rec')!;
    const base = { by: 'p', t: 0, sv: 1, gv: 3 };
    w.deltas.push(...([
      { ...base, did: 'x.1', op: 'spawn', id: 'gem', kind: 'flint', at: '0,0,0', v: 3, source: 'craft' },
      { ...base, did: 'x.2', op: 'spawn', id: 'gem', kind: 'flint', at: '0,0,0', v: 3, source: 'craft' },
    ] as never[]));
    writeWorld(dir, w);
    expect(reconcile(data).problems.join('\n')).toMatch(/shared world store-rec: .*spawned twice: gem/);
  });
});

describe('world folders', () => {
  it('a seed never names a path: anything but a plain name is kept under a hash of it', () => {
    for (const s of ['moss', 'my-world', 'Lantern_2', 'stör', 'a b']) expect(worldDir(s)).toBe(s);
    for (const s of ['..', '../accounts', '..\\x', 'a/b', '.hidden', 'end.', 'CON', 'nul.txt', 'c:x', 'a\u0000b', ' pad', 'x'.repeat(65), 'seed-' + '0'.repeat(32)]) {
      const d = worldDir(s);
      expect(d, JSON.stringify(s)).toMatch(/^seed-[0-9a-f]{32}$/);
      expect(worldDir(d)).not.toBe(d); // a typed seed can't land in another seed's hashed folder
    }
    expect(worldDir('../a')).not.toBe(worldDir('../b'));
  });

  it('every world is found again with its seed, hashed folders included', () => {
    const root = tmp();
    for (const s of ['plain', '../odd']) writeWorld(join(root, worldDir(s)), { ...newWorldSave(s), deltas: [delta(1)] });
    expect(worldsIn(root).map((w) => w.seed).sort()).toEqual(['../odd', 'plain']);
    expect(readWorld(worldsIn(root).find((w) => w.seed === '../odd')!.dir, '../odd')!.deltas).toHaveLength(1);
  });
});

