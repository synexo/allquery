/**
 * Fun recovery (generator v51): the content round's runs never reached the power destiny after travel began to reach
 * new genres. The home realm's government frowned on generosity, and the town scenes' kind acts were news at its court,
 * so its view sank to -10 for good however many bounties the player brought in. From v51 what a faction holds against
 * one kind of deed goes only GRUDGE deep, and the court's word on standing is said once a world day.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { recordDeed, standingWith, GRUDGE, GRUDGE_V } from '../engine/rumours.js';
import { realMsFor } from '../engine/clock.js';

const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;
function kindAndBrave(fixedVersion?: number): number {
  const r = newGame('grudge-51', fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look']);
  const c = ctxOf(r.game), [x, y] = c.world.regionCoords(...(c.pos().slice(0, 2) as [number, number]));
  for (let i = 0; i < 12; i++) recordDeed(c, 'kindness', 'a neighbour ' + i);
  for (let i = 0; i < 2; i++) recordDeed(c, 'bounty', 'wolf ' + i);
  r.clock.advance(realMsFor(60 * 24 * 3));
  return standingWith(c, { lawfulness: 3, honesty: 1, generosity: -1 }, x, y);
}

describe('fun recovery: a grudge goes only so deep', () => {
  it('gates at the open version', () => { expect(GRUDGE_V).toBe(51); expect(GRUDGE).toBe(2); });
  it('a dozen kind acts in a realm that frowns on them no longer outweigh two bounties', () => {
    const now = kindAndBrave(), before = kindAndBrave(50);
    expect(before).toBeLessThan(0);
    expect(now).toBeGreaterThan(0);
  });
});
