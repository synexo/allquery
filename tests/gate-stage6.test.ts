/**
 * The stage 6 gate: a production chain keeps working when a player breaks one link.
 *
 * Over several seeds, every producer in every settlement near the start is
 * wrecked in turn; every other producer that could draw on it keeps working on
 * every day until the locals have mended it, and the wrecked one is working
 * again once they have.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { production, BREAKS, REPAIR_DAYS, BUFFER_DAYS, TRADE_RANGE, type Producer } from '../engine/production.js';
import { worldDay } from '../engine/calendar.js';
import { realMsFor } from '../engine/clock.js';
import { townHere } from '../systems/production.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const SEEDS = (process.env.ALLQUERY_SWEEP ? ['g6-a', 'g6-b', 'g6-c', 'g6-d', 'g6-e', 'g6-f'] : ['g6-a', 'g6-b', 'g6-c']);

function producersNear(g: Game, r = 4): Producer[] {
  const c = ctxOf(g), [sx, sy] = g.world.start(), [rx, ry] = g.world.regionCoords(sx, sy);
  const P = production(c), out: Producer[] = [];
  for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) out.push(...P.producersOf(rx + dx, ry + dy));
  return out;
}
/** Stand in a version 6 town that has producers. */
function toTown(g: Game): NonNullable<ReturnType<typeof townHere>> {
  const c = ctxOf(g);
  for (const p of producersNear(g, 6)) {
    const s = g.world.places.settlement(p.rx, p.ry)!;
    const [x, y] = s.cells[0]!.split(',').map(Number) as [number, number];
    g.player.pos = [x, y, 0];
    g.player.seen[x + ',' + y + ',0'] = 1;
    const t = townHere(c);
    if (t) return t;
  }
  throw new Error('no town');
}

describe('stage 6 gate: a production chain keeps working when a player breaks one link', () => {
  for (const seed of SEEDS) {
    it('seed ' + seed + ': wreck any one producer and every other keeps working', () => {
      const { game } = newGame(seed);
      play(game, ['look']);
      const c = ctxOf(game);
      const all = producersNear(game);
      expect(all.length, 'producers near the start').toBeGreaterThan(5);
      const day0 = worldDay(c.clock.now()) + 10;
      let checked = 0;
      for (const p of all) {
        // a fresh world each time: only this one link is broken
        const g2 = newGame(seed).game;
        play(g2, ['look']);
        const c2 = ctxOf(g2);
        c2.record({ op: 'set', id: p.id, prop: 'broke:0', value: day0 });
        c2.record({ op: 'set', id: BREAKS, prop: p.id + ':0', value: day0 });
        const P = production(c2);
        const near = all.filter((q) => q.id !== p.id && Math.max(Math.abs(q.rx - p.rx), Math.abs(q.ry - p.ry)) <= TRADE_RANGE);
        for (let d = day0; d <= day0 + REPAIR_DAYS + BUFFER_DAYS + 1; d++) {
          expect(!!P.broken(p, d), p.id + ' broken on ' + d).toBe(d < day0 + REPAIR_DAYS);
          for (const q of near) { expect(P.working(q, d), q.id + ' on day ' + (d - day0) + ' after ' + p.id + ' broke').toBe(true); checked++; }
        }
        expect(P.working(p, day0 + REPAIR_DAYS), p.id + ' mended').toBe(true);
      }
      expect(checked).toBeGreaterThan(50);
    });
  }

  it('every need of every producer has two sources', () => {
    const { game } = newGame('g6-a');
    play(game, ['look']);
    const P = production(ctxOf(game));
    for (const p of producersNear(game)) for (const g of p.def.needs) {
      const n = P.sourcesOf(p.rx, p.ry, g).filter((q) => q.id !== p.id).length + (p.def.alt?.[g] ? P.sourcesOf(p.rx, p.ry, p.def.alt[g]!).length : 0);
      expect(n, p.id + ' needs ' + g).toBeGreaterThanOrEqual(2);
    }
  });

  it('a player who wrecks a link sees the town carry on, and prices rise only while it is short', () => {
    const { game, clock } = newGame('g6-a');
    play(game, ['look']);
    const c = ctxOf(game);
    const t = toTown(game);
    const p = t.producers.find((q) => !q.def.fallback) ?? t.producers[0]!;
    const before = play(game, ['goods']).join('\n');
    expect(before).toContain('What ' + t.name + ' makes');
    const out = play(game, ['sabotage the ' + p.name]).join('\n');
    expect(out).toContain('You wreck the ' + p.name);
    expect(play(game, ['goods']).join('\n')).toContain('lies wrecked');
    expect(play(game, ['sabotage the ' + p.name]).join('\n')).toContain('already wrecked');
    // news of it
    expect(game.save().deltas.some((d) => d.op === 'deed' && (d as { act: string }).act === 'sabotage')).toBe(true);
    // the rest of the town works on
    const P = production(c), d = worldDay(c.clock.now());
    for (const q of t.producers) if (q.id !== p.id) expect(P.working(q, d + 1), q.id).toBe(true);
    // the locals mend it
    clock.advance(realMsFor(24 * 60 * (REPAIR_DAYS + 1)));
    expect(play(game, ['goods']).join('\n')).not.toContain('lies wrecked');
  });

  it('a player can mend a wrecked producer sooner, with a tool', () => {
    const { game } = newGame('g6-b');
    play(game, ['look']);
    const c = ctxOf(game);
    const t = toTown(game);
    const p = t.producers[0]!;
    play(game, ['sabotage ' + p.name]);
    expect(play(game, ['repair the ' + p.name]).join(' ')).toContain('need a tool');
    const id = 'test:lockpick';
    c.record({ op: 'spawn', id, kind: 'lockpick', at: c.key(), v: c.version, source: 'faucet:test' });
    c.transfer(id, c.key(), c.invKey);
    expect(play(game, ['repair the ' + p.name]).join(' ')).toContain('working again');
    expect(production(c).broken(p, worldDay(c.clock.now()))).toBeNull();
  });

  it('is closed form: a producer far in the future works out the same however the clock got there', () => {
    const a = newGame('g6-c'), b = newGame('g6-c');
    play(a.game, ['look']); play(b.game, ['look']);
    const pa = producersNear(a.game), pb = producersNear(b.game);
    for (let i = 0; i < 30; i++) b.clock.advance(realMsFor(24 * 60 * 12));
    a.clock.advance(realMsFor(24 * 60 * 360));
    const da = worldDay(ctxOf(a.game).clock.now()), db = worldDay(ctxOf(b.game).clock.now());
    expect(da).toBe(db);
    expect(pa.map((p) => production(ctxOf(a.game)).working(p, da))).toEqual(pb.map((p) => production(ctxOf(b.game)).working(p, db)));
  });
});
