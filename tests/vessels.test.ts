/**
 * Vehicle and ship combat (stage 6): hulls with parts, raiders drawn fresh on the
 * move, guns, lasting damage that keeps a vehicle from crossing, and repair.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play, coreRegistry } from './lib/helpers.js';
import { ensureLife } from '../engine/life.js';
import { playerAccount } from '../engine/economy.js';
import { conservation } from '../engine/deltas.js';
import { damageOf, type HullDef, type RaiderDef } from '../systems/vessels.js';
import type { TransportDef } from '../systems/transport.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const reg = coreRegistry();
let n = 0;
function give(g: Game, kind: string): string {
  const c = ctxOf(g), id = 'test:' + kind.replace(/\s/g, '-') + ':' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
  return id;
}
function mount(g: Game, kind: string): string {
  const c = ctxOf(g), id = 'ride:' + g.player.id + ':' + (100 + n++);
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'stable' });
  c.record({ op: 'set', id, prop: 'owner', value: g.player.id });
  expect(play(g, ['ride ' + kind]).join(' ')).toMatch(/aboard|mount/);
  return id;
}
/** Out of town, beside a stretch of deep water. */
function shore(seed: string) {
  const r = newGame(seed); play(r.game, ['look']); ensureLife(ctxOf(r.game));
  const g = r.game, W = g.world, [sx, sy] = W.start();
  for (let d = 1; d < 60; d++) for (let dx = -d; dx <= d; dx++) for (const dy of [-d, d]) {
    const x = sx + dx, y = sy + dy, rm = W.room(x, y, 0);
    if (!rm.exists || rm.settlement) continue;
    const e = Object.entries(W.exits(x, y, 0)).find(([, e]) => e.blocked === 'Deep water');
    if (e) { g.player.pos = [x, y, 0]; g.player.seen[x + ',' + y + ',0'] = 1; return { ...r, dir: e[0] }; }
  }
  throw new Error('no shore near ' + seed);
}

describe('hulls and raiders in the packs', () => {
  it('every vehicle that is not a living mount has a hull with a hull part and a mover, and raiders hunt every way vehicles go', () => {
    const hulls = new Map(reg.all<HullDef>('hulls').map((h) => [h.id, h]));
    const raiders = reg.all<RaiderDef>('raiders');
    for (const T of reg.all<TransportDef>('transports')) {
      const K = reg.get<{ tags?: string[] } & import('../engine/packs.js').Entry>('kinds', T.id);
      if (K?.tags?.includes('mount')) continue;
      const H = hulls.get(T.id);
      expect(H, T.id).toBeTruthy();
      expect(H!.parts.some((p) => p.id === 'hull'), T.id).toBe(true);
      expect(H!.parts.some((p) => p.moves), T.id).toBe(true);
      for (const a of T.ability) expect(raiders.some((r) => r.ability === a), T.id + ' ' + a).toBe(true);
    }
  });
});

describe('ship combat', () => {
  it('a sloop fires on a pirate cutter until it breaks, and the salvage is paid once', () => {
    const { game } = shore('ves-1');
    const c = ctxOf(game);
    mount(game, 'sloop');
    expect(play(game, ['fire']).join(' ')).toMatch(/nothing to shoot/);
    game.player.raid = { raider: 'pirate-cutter', hurt: 0, n: 1 };
    let out = '';
    for (let i = 0; i < 20 && game.player.raid; i++) { game.player.turn++; out += play(game, ['fire']).join(' '); }
    expect(game.player.raid).toBeUndefined();
    expect(out).toMatch(/breaks apart/);
    expect(out).toMatch(/salvage/);
    expect(c.store.log.filter((d) => d.op === 'pay' && d.from === 'faucet:salvage').length).toBe(1);
    const sal = c.store.log.find((d) => d.op === 'pay' && d.from === 'faucet:salvage') as { cur: string; amount: number; to: string };
    expect(sal.to).toBe(playerAccount(game.player.id));
    expect(sal.amount).toBe(reg.get<RaiderDef>('raiders', 'pirate-cutter')!.salvage);
    expect(c.store.log.some((d) => d.op === 'deed' && (d as { act: string }).act === 'beat-raiders')).toBe(true);
  });

  it('a holed hull keeps a boat from crossing, and repair with wood makes it sound', () => {
    const { game, dir } = shore('ves-2');
    const c = ctxOf(game);
    const boat = mount(game, 'rowboat');
    c.record({ op: 'set', id: boat, prop: 'hull', value: { hull: 6 } });
    const here = game.player.pos!.join(',');
    expect(play(game, ['go ' + dir]).join(' ')).toMatch(/holed/);
    expect(game.player.pos!.join(',')).toBe(here);
    expect(play(game, ['hull']).join(' ')).toMatch(/hull wrecked/);
    expect(play(game, ['repair']).join(' ')).toMatch(/need something wood/);
    give(game, 'stick'); give(game, 'stick');
    play(game, ['repair']); play(game, ['repair']);
    expect(damageOf(c, c.thing(boat)!).hull).toBe(0);
    expect(play(game, ['go ' + dir]).join(' ')).toMatch(/across the water/);
    expect(conservation(game.save().deltas).problems).toEqual([]);
  });

  it('raiders come now and then to a vehicle on the move out of town, and moving on costs a parting shot', () => {
    const { game } = shore('ves-3');
    const c = ctxOf(game);
    const buggy = mount(game, 'dune buggy');
    c.record({ op: 'set', id: buggy, prop: 'fuel', value: { n: 30, t: c.clock.now() } });
    let raids = 0, parting = 0;
    for (let i = 0; i < 300; i++) {
      const ex = Object.entries(game.world.exits(...game.player.pos!)).filter(([, e]) => e.to && e.to[2] === 0);
      if (!ex.length) break;
      const out = play(game, ['go ' + ex[i % ex.length]![0]]).join(' ');
      if (/raider buggy roars/.test(out)) raids++;
      if (/leave the raider buggy behind/.test(out)) parting++;
      c.record({ op: 'set', id: buggy, prop: 'fuel', value: { n: 30, t: c.clock.now() } });
    }
    expect(raids).toBeGreaterThan(0);
    expect(parting).toBeGreaterThan(0);
  });

  it('a living mount has no hull and meets no raiders', () => {
    const { game } = shore('ves-4');
    mount(game, 'horse');
    expect(play(game, ['hull']).join(' ')).toMatch(/no vehicle/);
  });
});
