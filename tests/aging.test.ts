/**
 * Aging and generations (stage 6): households age in closed form and a child
 * takes the house; players age, tire when old, and pass their life down.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { ensureLife, limits } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import { YEAR_DAYS } from '../engine/chronicle.js';
import { lineageOf, personNow, ages, ELDER } from '../engine/generations.js';
import { ageOf, spanOf } from '../systems/aging.js';
import { playerAccount } from '../engine/economy.js';
import { conservation } from '../engine/deltas.js';
import type { Actor } from '../engine/world.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const YEAR = realMsFor(YEAR_DAYS * 24 * 60);

function start(seed: string) {
  const r = newGame(seed); play(r.game, ['look']); ensureLife(ctxOf(r.game));
  return r;
}
/** A person in a version 6 region near the start. */
function someone(g: Game): Actor {
  const W = g.world, [sx, sy] = W.start();
  for (let d = 0; d < 30; d++) for (let dx = -d; dx <= d; dx++) for (const dy of [-d, d]) {
    const rm = W.room(sx + dx, sy + dy, 0);
    if (rm.actor?.person && rm.actor.culture && W.regionOf(rm.x, rm.y).v >= 6) return rm.actor;
  }
  throw new Error('nobody');
}

describe('households', () => {
  it('a household ages in closed form: the same answer whenever asked, and a child takes the house when a life runs out', () => {
    const { game } = start('age-a'), c = ctxOf(game), a = someone(game);
    expect(ages(c, a)).toBe(true);
    const now = lineageOf(c, a, 0);
    expect(lineageOf(c, a, 0)).toEqual(now);
    expect(now.gen).toBe(0);
    expect(now.name).toBe(a.name);
    const later = lineageOf(c, a, now.dies);
    expect(later.gen).toBeGreaterThan(0);
    expect(later.age).toBeLessThan(now.dies - now.born);
    let prev = 0;
    for (let y = 0; y < 400; y += 7) { const L = lineageOf(c, a, y); expect(L.gen).toBeGreaterThanOrEqual(prev); expect(L.age).toBeGreaterThanOrEqual(0); prev = L.gen; }
  });
  it('the household keeps its id, so its home and its opinions pass down; elders know a region further', () => {
    const { game, clock } = start('age-b'), c = ctxOf(game), a = someone(game);
    const L = lineageOf(c, a, 0);
    clock.advance((L.dies + 1) * YEAR);
    const heir = personNow(c, a);
    expect(heir.id).toBe(a.id);
    expect(heir.gen).toBeGreaterThan(0);
    for (let k = 0; k < 50; k++) {
      const P = personNow(c, a);
      if (P.age! >= ELDER) { expect(P.knows).toBe((a.knows ?? 0) + 1); break; }
      clock.advance(5 * YEAR);
    }
  });
  it('people do not age before version 6', () => {
    const { game } = newGame('age-c', { fixedVersion: 5 }); play(game, ['look']);
    const c = ctxOf(game), W = game.world, rm = W.room(...W.start(), 0);
    if (rm.actor) expect(personNow(c, rm.actor)).toBe(rm.actor);
    expect(play(game, ['age']).join('\n')).not.toMatch(/years old/);
  });
});

describe('players', () => {
  it('a character starts young, tires when old, and at the end of their years their child takes up their life', () => {
    const { game, clock } = start('age-d'), c = ctxOf(game);
    expect(play(game, ['age']).join('\n')).toMatch(/You are (1[7-9]|2[0-4]) years old\./);
    const purse = c.store.balance(playerAccount(game.player.id), 'coin');
    game.player.skills = { ...(game.player.skills ?? {}), climbing: 6 };
    const span = spanOf(c), a0 = ageOf(c);
    clock.advance((ELDER - a0) * YEAR + 1000);
    play(game, ['wait']);
    expect(ageOf(c)).toBeGreaterThanOrEqual(ELDER);
    expect(game.player.gen ?? 0).toBe(0);
    expect(game.player.body!.stamina).toBeLessThanOrEqual(Math.floor(limits(c).stamina * 3 / 4));
    clock.advance((span - ELDER + 1) * YEAR);
    const out = play(game, ['wait']).join('\n');
    expect(out).toMatch(/die in your sleep, of old age/);
    expect(game.player.gen).toBe(1);
    expect(ageOf(c)).toBeLessThan(21);
    expect(game.player.skills!.climbing).toBe(3);
    expect(c.store.spawn('grave:' + game.player.id + ':old:0')).toBeTruthy();
    expect(c.store.balance(playerAccount(game.player.id), 'coin')).toBeLessThanOrEqual(purse);
    expect(play(game, ['age']).join('\n')).toMatch(/second of your line/);
    expect(conservation(game.save().deltas).problems).toEqual([]);
  });
});
