/**
 * Stage 4 gate (design doc, staged roadmap):
 * 1. News of a player's deed reaches the next town later.
 * 2. An unwatched actor's journey resolves the same way whoever arrives first.
 * 3. Every scene feature has a visual: tests/art.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { newSave, type Save } from '../engine/index.js';
import { HOP_MIN, LOCAL_MIN, rumoursAt } from '../engine/rumours.js';
import { realMsFor, WORLD_EPOCH_MS } from '../engine/clock.js';
import { EPOCH_MIN, type Traveller } from '../engine/travellers.js';
import { newGame } from './lib/helpers.js';

const SEEDS = ['allquery-1', 'moss', 'x7'];
type G = ReturnType<typeof newGame>;

/** Ms on the manual clock for a world minute (the clock opens at 06:00 of day 0). */
const at = (worldMin: number) => WORLD_EPOCH_MS + realMsFor(worldMin - 6 * 60);
const textOf = (g: G, cmd: string) => g.game.command(cmd).lines.map((l) => l.s).join('\n');
const put = (g: G, x: number, y: number) => { g.game.player.pos = [x, y, 0]; };

/** A lawful (not sanctuary) town with someone in its square, and a town in a neighbouring region. */
function findTowns(seed: string) {
  const g = newGame(seed);
  g.game.command('look');
  const W = g.game.world, [sx, sy] = g.game.player.pos!;
  const [r0x, r0y] = W.regionCoords(sx, sy);
  for (let d = 0; d <= 3; d++) for (let rx = r0x - d; rx <= r0x + d; rx++) for (let ry = r0y - d; ry <= r0y + d; ry++) {
    if (Math.max(Math.abs(rx - r0x), Math.abs(ry - r0y)) !== d) continue;
    const a = W.places.settlement(rx, ry);
    if (!a || W.lawAt(a.x, a.y) === 'sanctuary') continue;
    const b = ([[1, 0], [0, 1], [-1, 0], [0, -1]] as const).map(([dx, dy]) => W.places.settlement(rx + dx, ry + dy)).find((s) => s);
    if (!b) continue;
    if (!W.room(a.x, a.y, 0).actor) continue;
    return { a, b };
  }
  return null;
}

describe.each(SEEDS)('stage 4 gate, seed %s', (seed) => {
  it('news of a player\'s deed reaches the next town later', () => {
    const t = findTowns(seed);
    expect(t, 'a lawful town with a neighbour').not.toBeNull();
    const { a, b } = t!;
    const g = newGame(seed, { player: 'doer' });
    g.game.command('look');
    put(g, a.x, a.y);
    // wait for a waking hour when someone is in the square
    let who = g.game.ctx.actorHere();
    for (let i = 0; i < 12 && !who; i++) { g.clock.advance(realMsFor(120)); who = g.game.ctx.actorHere(); }
    expect(who, 'someone in the square').toBeTruthy();
    const word = who!.name.split(/\s+/)[0]!.toLowerCase();
    textOf(g, 'attack ' + word);
    const deeds = g.game.store.log.filter((d) => d.op === 'deed' && d.act === 'attack-person');
    expect(deeds.length, 'the attack was recorded as a deed').toBe(1);
    const c = g.game.ctx;
    const mine = (rx: number, ry: number) => rumoursAt(c, rx, ry).filter((r) => r.deed.who === g.game.player.id && r.deed.act === 'attack-person').length;
    expect(mine(a.rx, a.ry), 'not heard at once').toBe(0);
    g.clock.advance(realMsFor(LOCAL_MIN) + 1);
    expect(mine(a.rx, a.ry), 'heard where it happened').toBe(1);
    expect(mine(b.rx, b.ry), 'not yet heard in the next town').toBe(0);
    put(g, b.x, b.y);
    expect(textOf(g, 'news')).not.toMatch(/looks a lot like you/);
    g.clock.advance(realMsFor(HOP_MIN));
    expect(mine(b.rx, b.ry), 'heard in the next town later').toBe(1);
    expect(textOf(g, 'news')).toMatch(/looks a lot like you/);
  });

  it('an unwatched actor\'s journey resolves the same way whoever arrives first', () => {
    const probe = newGame(seed);
    probe.game.command('look');
    const [sx, sy] = probe.game.player.pos!;
    const E = 2, e0 = E * EPOCH_MIN;
    const P = probe.game.ctx.travellers;
    const list: Traveller[] = P.near(sx, sy, at(e0)).map((n) => n.t).filter((t) => P.journey(t, E).dest);
    expect(list.length, 'travellers with somewhere to go').toBeGreaterThan(0);
    let resolved = 0;
    for (const T of list) {
      const j = P.journey(T, E);
      // two moments after the outcome shows: the first sighting, and a later one
      const settle = j.outcome === 'robbed' ? j.robbedAt : j.path.length - 1;
      const m1 = e0 + j.depart + settle * 30 + 5, m2 = m1 + 60; // both while the outcome still shows
      const visit = (g: G, m: number) => {
        g.clock.set(at(m));
        const w = g.game.ctx.travellers.whereAt(T, g.clock.now());
        const [x, y] = w.at.split(',').map(Number) as [number, number];
        put(g, x, y);
        const seen = textOf(g, 'look').includes(T.name.split(' ')[0]!);
        const res = g.game.store.log.filter((d) => d.op === 'resolve' && d.actor === T.id).map((d) => { const r = d as unknown as { epoch: number; outcome: string; index: number }; return [r.epoch, r.outcome, r.index]; });
        return { phase: w.phase, seen, res };
      };
      // world one: the first player sees the traveller, then a second player comes later
      const w1 = newGame(seed, { player: 'first' });
      w1.game.command('look');
      const first = visit(w1, m1);
      const shared: Save = w1.game.save();
      shared.player = newSave(seed, 'second').player;
      const w1b = newGame(seed, { save: shared });
      const secondLate = visit(w1b, m2);
      // world two: the second player is the first to arrive
      const w2 = newGame(seed, { player: 'second' });
      w2.game.command('look');
      const secondFirst = visit(w2, m2);
      expect(secondFirst.phase, T.id + ' phase').toBe(secondLate.phase);
      expect(secondFirst.seen, T.id + ' seen').toBe(secondLate.seen);
      expect(secondFirst.res, T.id + ' resolved the same').toEqual(secondLate.res);
      expect(first.res, T.id + ' resolved once, by the first').toEqual(secondLate.res);
      const outcome = j.outcome === 'robbed' ? 'robbed' : 'sold';
      for (const r of secondLate.res) expect(r[1]).toBe(outcome);
      resolved += secondLate.res.length;
    }
    expect(resolved, 'at least one journey was resolved by sight').toBeGreaterThan(0);
  });

  it('a traveller stepped turn by turn is where the closed form says', () => {
    const g = newGame(seed);
    g.game.command('look');
    const c = g.game.ctx, [sx, sy] = g.game.player.pos!;
    let checked = 0;
    for (let e = 1; e <= 3; e++) for (const { t } of c.travellers.near(sx, sy, at(e * EPOCH_MIN))) for (let m = 0; m < EPOCH_MIN; m += 23) {
      const ms = at(e * EPOCH_MIN + m);
      const p = c.travellers.whereAt(t, ms), q = c.travellers.stepped(t, ms);
      expect([q.phase, q.at], t.id + ' at ' + e + ':' + m).toEqual([p.phase, p.at]);
      checked++;
    }
    expect(checked).toBeGreaterThan(300);
  });
});
