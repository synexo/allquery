/**
 * Region shards (stage 8): several shards run one world's players, the world checks and orders what they write,
 * and every copy ends up the same.
 */
import { describe, it, expect } from 'vitest';
import {
  createCluster, createShard, localTransport, newWorldSave, manualClock, createSecrets, conservation, clashes, writeKeys,
  shardOf, REGION_SIZE, regionBudget, placeOf, nearby, reloadProblems, registryFrom, currentVersion, LOAD_LIMIT, BUDGET_MIN, BUDGET_MAX,
  type ShardTransport, type Delta, type CmdReply,
} from '../engine/index.js';
import { readPackDir } from '../tools/packs.js';
import { fileURLToPath } from 'node:url';
import { coreRegistry, coreSystems, TEST_KEY } from './lib/helpers.js';

const reg = coreRegistry();
const DIRS = ['north', 'south', 'east', 'west'];
const text = (r: { messages: readonly object[] }) => r.messages.map((m) => { const o = m as { text?: string; alt?: string }; return o.text ?? o.alt ?? ''; }).join('\n');

function cluster(seed: string, n: number, wrap: (t: ShardTransport, i: number) => ShardTransport = (t) => t) {
  const clock = manualClock();
  const opts = { registry: reg, systems: coreSystems, clock, secrets: createSecrets(TEST_KEY, seed), slowUnderLoad: false };
  const save = newWorldSave(seed);
  const shards = Array.from({ length: n }, (_, i) => createShard({ save: structuredClone(save), shard: i, shards: n, keys: {} }, opts));
  const c = createCluster(save, opts, shards.map((s, i) => wrap(localTransport(s), i)), { block: 1 });
  return { c, shards, clock };
}
/** Every shard's copy holds exactly the world's log. */
function sameEverywhere(c: ReturnType<typeof cluster>['c'], shards: ReturnType<typeof cluster>['shards']) {
  const want = c.store.log.map((d) => d.did).sort();
  for (const s of shards) expect(s.world().store.log.map((d) => d.did).sort()).toEqual(want);
}

describe('region shards', () => {
  it('maps rooms to shards in blocks, the same everywhere', () => {
    expect(shardOf(null, 4)).toBe(0);
    expect(shardOf([0, 0, 0], 1)).toBe(0);
    const a = shardOf([3, 4, 0], 4), b = shardOf([REGION_SIZE - 1, REGION_SIZE - 1, 0], 4);
    expect(a).toBe(b);
    const seen = new Set<number>();
    for (let x = -40; x < 40; x++) seen.add(shardOf([x * REGION_SIZE * 8, 0, 0], 4));
    expect(seen.size).toBe(4);
  });

  it('sizes each region\'s budget to how fast this server runs commands and how many regions are busy', () => {
    expect(regionBudget(0, 3)).toBe(LOAD_LIMIT); // not measured yet
    expect(regionBudget(2, 1)).toBeGreaterThan(regionBudget(2, 10)); // more busy regions share the same server
    expect(regionBudget(2, 4)).toBeGreaterThan(regionBudget(20, 4)); // a slower server slows regions sooner
    expect(regionBudget(10_000, 50)).toBe(BUDGET_MIN);
    expect(regionBudget(0.01, 1)).toBe(BUDGET_MAX);
  });

  it('places deltas for interest management, and keeps news of the whole world', () => {
    const d = (o: Record<string, unknown>) => ({ did: 'x.' + Math.random(), by: 'x', t: 0, sv: 1, gv: 7, ...o }) as unknown as Delta;
    expect(placeOf(d({ op: 'move', id: 'a', from: 'inv:p', to: '3,4,0' }))).toEqual([3, 4]);
    expect(placeOf(d({ op: 'carve', at: '-7,2,0', text: 'hi' }))).toEqual([-7, 2]);
    expect(placeOf(d({ op: 'pin', region: '1,0', v: 7 }))).toEqual([REGION_SIZE + REGION_SIZE / 2, REGION_SIZE / 2]);
    expect(placeOf(d({ op: 'ident', player: 'p', name: 'P' }))).toBeNull();
    const ds = [d({ op: 'carve', at: '0,0,0', text: 'a' }), d({ op: 'carve', at: '500,0,0', text: 'b' }), d({ op: 'ident', player: 'p', name: 'P' })];
    expect(nearby(ds, 0, 0, 16).map((x) => x.op)).toEqual(['carve', 'ident']);
  });

  it('allows a reload that only adds content above the running version, and nothing else', () => {
    const core = registryFrom(readPackDir());
    const v = currentVersion(core);
    const trial = readPackDir(fileURLToPath(new URL('./fixtures/trial-pack/packs/kinds', import.meta.url)), 'trial');
    const added = registryFrom([...readPackDir(), ...trial.map((f) => ({ ...f, file: { ...f.file, since: v + 1 } }))]);
    expect(reloadProblems(core, added)).toEqual([]);
    const low = registryFrom([...readPackDir(), ...trial.map((f) => ({ ...f, file: { ...f.file, since: v } }))]);
    expect(reloadProblems(core, low).join()).toMatch(/needs since/);
    expect(reloadProblems(added, core).join()).toMatch(/would be removed/);
  });

  it('knows which writes clash', () => {
    const d = (o: Record<string, unknown>) => ({ did: 'x.1', by: 'x', t: 0, sv: 1, gv: 7, ...o }) as unknown as Delta;
    expect(writeKeys(d({ op: 'set', id: 'a', prop: 'b', value: 1 }))).toEqual(['p|a|b']);
    expect(clashes([d({ op: 'set', id: 'a', prop: 'b' })], [d({ op: 'set', id: 'a', prop: 'b' })])).toBe('p|a|b');
    expect(clashes([d({ op: 'set', id: 'a', prop: 'c' })], [d({ op: 'set', id: 'a', prop: 'b' })])).toBeNull();
    expect(clashes([d({ op: 'moderate', target: 'q', action: 'hide' })], [d({ op: 'move', id: 'a', from: 'x', to: 'y' })])).toBe('*');
    expect(clashes([], [d({ op: 'set', id: 'a', prop: 'b' })])).toBeNull();
  });

  it('runs many walkers over three shards: hand-offs, one log everywhere, conservation', async () => {
    const { c, shards, clock } = cluster('shard-walk', 3);
    const ids = Array.from({ length: 12 }, (_, i) => 'p' + i);
    for (const id of ids) await c.join(id, 'Walker' + id.slice(1));
    const home = new Map(ids.map((id) => [id, c.shardOfPlayer(id)]));
    const moved = new Set<string>();
    for (let turn = 0; turn < 60; turn++) {
      await Promise.all(ids.map(async (id, i) => {
        // each walks mostly one way, so they cross regions (and shards)
        const dir = (turn + i) % 5 === 0 ? DIRS[(turn + i) % 4]! : DIRS[i % 4]!;
        await c.command(id, dir);
        if (c.shardOfPlayer(id) !== home.get(id)) moved.add(id);
      }));
      if (turn % 10 === 9) { clock.advance(30 * 60_000); c.tick(); }
    }
    const stats = await c.stats();
    expect(moved.size).toBeGreaterThan(0);
    expect(stats.shards.filter((s) => s.hosted > 0).length).toBeGreaterThan(1);
    expect(stats.accepted).toBeGreaterThan(ids.length * 50);
    expect(conservation(c.store.log).problems).toEqual([]);
    sameEverywhere(c, shards);
    // every player's state is known to the world, and each is run by exactly one shard
    for (const id of ids) {
      expect(c.world.playerState(id)?.pos).toBeTruthy();
      expect(shards.filter((s) => s.world().hosted().includes(id)).length).toBe(1);
    }
    // ids never collide: unique across the whole log
    expect(new Set(c.store.log.map((d) => d.did)).size).toBe(c.store.log.length);
  });

  it('talk crosses shards: a tell reaches a player run by another shard, and a reply goes back', async () => {
    const { c } = cluster('shard-talk', 3);
    await c.join('ana', 'Ana'); await c.join('bo', 'Bo');
    // walk Bo away until another shard runs him
    let d = 2;
    for (let i = 0; i < 300 && c.shardOfPlayer('bo') === c.shardOfPlayer('ana'); i++) {
      if (/blocks the way|can't go/i.test(text(await c.command('bo', DIRS[d]!)))) d = (d + 1 + (i % 3)) % 4;
    }
    expect(c.shardOfPlayer('bo')).not.toBe(c.shardOfPlayer('ana'));
    expect(text(await c.command('ana', 'who'))).toMatch(/Bo/);
    await c.command('ana', 'tell Bo meet me at the start');
    await c.stats();
    expect(text({ messages: await c.poll('bo') })).toMatch(/Ana tells you: "meet me at the start"/);
    await c.command('bo', 'reply on my way');
    await c.stats();
    expect(text({ messages: await c.poll('ana') })).toMatch(/Bo tells you: "on my way"/);
  });

  it('refuses a batch that clashes with what was written meanwhile, and runs the command again', async () => {
    let inject: (() => void) | null = null;
    const { c, shards } = cluster('shard-clash', 2, (t) => ({
      post: (m) => t.post(m),
      request: async <T>(m: Parameters<ShardTransport['request']>[0]) => {
        const r = await t.request<T>(m);
        if (m.t === 'cmd' && inject && (r as unknown as CmdReply).deltas.length) { const f = inject; inject = null; f(); }
        return r;
      },
    }));
    await c.join('ana', 'Ana');
    await c.command('ana', 'look');
    // something an operator wrote while Ana's carving was on its way: it clashes with everything
    inject = () => {
      const n0 = c.store.log.length;
      c.store.record({ op: 'moderate', target: 'nobody.1', action: 'hide', reason: 'test' }, 'op:test', 0, c.version);
      const ds = c.store.log.slice(n0);
      for (let i = 0; i < shards.length; i++) shards[i]!.handle({ t: 'ingest', deltas: ds });
    };
    const before = (await c.stats()).refused;
    const r = await c.command('ana', 'carve hello friends');
    const after = await c.stats();
    expect(after.refused).toBe(before + 1);
    expect(text(r)).not.toMatch(/shifted/);
    expect(c.store.log.filter((d) => d.op === 'carve').length).toBe(1);
    expect(after.shards.reduce((a, s) => a + s.rebuilds, 0)).toBe(1);
    sameEverywhere(c, shards);
  });
});
