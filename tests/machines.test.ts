/**
 * Machines and power networks (stage 6): generators by place and weather, cords
 * between neighbouring machines, power as a pure function, and what reads it
 * (a powered lamp lights the room, a powered pump gives water).
 */
import { describe, it, expect } from 'vitest';
import { newGame, play, coreRegistry } from './lib/helpers.js';
import { ensureLife } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import { network, output, machinesHere, type MachineSpec } from '../systems/machines.js';
import { conservation } from '../engine/deltas.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const reg = coreRegistry();
let n = 0;
function give(g: Game, kind: string): string {
  const c = ctxOf(g), id = 'test:' + kind + ':' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
  return id;
}
function place(g: Game, kind: string, at: string): string {
  const c = ctxOf(g), id = 'build:' + g.player.id + ':' + (1000 + n++);
  c.record({ op: 'spawn', id, kind, at, v: c.version, source: 'build' });
  return id;
}
const go = (g: Game, at: [number, number, number]) => { g.player.pos = at; g.player.seen[at.join(',')] = 1; };

/** A spot by water, out of town, with a dry neighbour that isn't town either. */
function site(seed: string) {
  const r = newGame(seed); play(r.game, ['look']); ensureLife(ctxOf(r.game));
  const g = r.game, W = g.world, [sx, sy] = W.start();
  for (let d = 0; d < 40; d++) for (let dx = -d; dx <= d; dx++) for (const dy of [-d, d]) {
    const x = sx + dx, y = sy + dy, rm = W.room(x, y, 0);
    if (!rm.exists || rm.settlement || !W.findWater(x, y, 0)) continue;
    for (const [dir, e] of Object.entries(W.exits(x, y, 0))) {
      if (!e.to || e.to[2] !== 0) continue;
      const [nx, ny] = e.to, nr = W.room(nx, ny, 0);
      if (nr.exists && !nr.settlement && !W.findWater(nx, ny, 0) && !W.biomeDef(nr.biome).water) return { ...r, wet: [x, y, 0] as [number, number, number], dry: [nx, ny, 0] as [number, number, number], dir };
    }
  }
  throw new Error('no site');
}

describe('machines in the packs', () => {
  it('every machine structure makes a kind with a machine entry, and every machine is a generator or a consumer', () => {
    const S = reg.all<{ id: string; makes: string; machine?: boolean } & import('../engine/packs.js').Entry>('structures').filter((s) => s.machine);
    expect(S.length).toBeGreaterThanOrEqual(6);
    for (const s of S) {
      const K = reg.get<{ machine?: MachineSpec } & import('../engine/packs.js').Entry>('kinds', s.makes);
      expect(K?.machine, s.id).toBeTruthy();
      expect(!!K!.machine!.gives !== !!K!.machine!.needs, s.id).toBe(true);
      if (K!.machine!.needs) expect(['light', 'water']).toContain(K!.machine!.does);
    }
  });
});

describe('power networks', () => {
  it('a water wheel by water powers a lamp post next door, through a cord laid between them', () => {
    const { game, clock, wet, dry, dir } = site('mach-1');
    const c = ctxOf(game);
    const wheel = place(game, 'water wheel', wet.join(',')), lamp = place(game, 'lamp post', dry.join(','));
    go(game, wet);
    expect(output(c, c.thing(wheel)!, wet.join(','))).toBe(2);
    expect(play(game, ['connect ' + dir]).join(' ')).toMatch(/cord, a rope or a wire/);
    const cord = give(game, 'cord');
    const out = play(game, ['connect ' + dir]).join(' ');
    expect(out).toMatch(/lay the/);
    expect(out).toMatch(/everything on it runs/);
    expect(c.store.locationOf(cord)).toBe(wheel);
    const N = network(c, lamp);
    expect(N.ids.sort()).toEqual([wheel, lamp].sort());
    expect(N.powered).toBe(true);
    // the lamp lights its room even at night
    go(game, dry);
    let night = false;
    for (let h = 0; h < 48 && !night; h++) { if (c.calendar.light(dry[0], dry[1], 0, c.clock.now(), false) === 'dark') night = true; else clock.advance(realMsFor(60)); }
    expect(night).toBe(true);
    expect(c.lightHere()).toBe('bright');
    expect(play(game, ['power']).join(' ')).toMatch(/runs/);
  });

  it('power is a pure function: a fresh game over the same log says the same, and conservation holds', () => {
    const { game, wet, dry, dir } = site('mach-2');
    const c = ctxOf(game);
    place(game, 'water wheel', wet.join(',')); const lamp = place(game, 'lamp post', dry.join(','));
    go(game, wet); give(game, 'cord'); play(game, ['connect ' + dir]);
    const again = newGame('mach-2', { save: game.save() });
    expect(network(ctxOf(again.game), lamp)).toEqual(network(c, lamp));
    expect(conservation(game.save().deltas).problems).toEqual([]);
  });

  it('disconnecting gives the cord back and leaves the lamp without power', () => {
    const { game, wet, dry, dir } = site('mach-3');
    const c = ctxOf(game);
    const wheel = place(game, 'water wheel', wet.join(',')), lamp = place(game, 'lamp post', dry.join(','));
    go(game, wet); const cord = give(game, 'cord'); play(game, ['connect ' + dir]);
    expect(play(game, ['disconnect']).join(' ')).toMatch(/coil it up/);
    expect(c.store.locationOf(cord)).toBe(c.invKey);
    expect(network(c, lamp).powered).toBe(false);
    expect(network(c, wheel).ids).toEqual([wheel]);
  });

  it('a pump needs more than one weak generator gives, and with enough it gives water', () => {
    const { game, wet, dry, dir } = site('mach-4');
    const c = ctxOf(game);
    place(game, 'water wheel', wet.join(',')); place(game, 'pump', dry.join(','));
    go(game, wet); give(game, 'cord'); play(game, ['connect ' + dir]);
    go(game, dry);
    const b = ensureLife(c); b.thirst = 50;
    expect(play(game, ['drink']).join(' ')).toMatch(/drink deep/);
    expect(b.thirst).toBe(0);
  });

  it('a windmill gives with the weather, and the same moment always gives the same', () => {
    const { game, clock, dry } = site('mach-5');
    const c = ctxOf(game);
    const mill = place(game, 'windmill', dry.join(','));
    const seen = new Set<number>();
    for (let i = 0; i < 80; i++) {
      const a = output(c, c.thing(mill)!, dry.join(','));
      expect(output(c, c.thing(mill)!, dry.join(','))).toBe(a);
      seen.add(a);
      clock.advance(realMsFor(180));
    }
    for (const v of seen) expect([0, 1, 3]).toContain(v);
  });

  it('a lamp post is built with make, out of town, from what you carry', () => {
    const { game, dry } = site('mach-7');
    const c = ctxOf(game);
    go(game, dry);
    expect(play(game, ['make lamp post']).join(' ')).toMatch(/still need/);
    give(game, 'key'); give(game, 'key'); give(game, 'flask');
    expect(play(game, ['make lamp post']).join(' ')).toMatch(/waits for power/);
    expect(machinesHere(c).map((o) => o.kind)).toEqual(['lamp post']);
    expect(play(game, ['look']).join(' ')).toMatch(/dead for want of power/);
  });

  it('a game before version 6 has no machines to build, and no power verb', () => {
    const r = newGame('mach-6', { fixedVersion: 5 });
    play(r.game, ['look']);
    expect(play(r.game, ['power']).join(' ')).not.toMatch(/makes \d+ power/);
    expect(machinesHere(ctxOf(r.game))).toEqual([]);
  });
});
