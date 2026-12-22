/**
 * Version 45 (playtest issues #156, #159, #186, area destinies): the skill destiny keeps offering a next thing to do, the
 * household is seen between its steps, and a courtship is gone back to in time for a child.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { WORKED_V, keptTrade, offerFor } from '../systems/destiny.js';
import type { GameContext } from '../engine/game.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;
type P = { role?: string; trades?: Record<string, number>; workedOn?: number; known?: Record<string, boolean> };

describe('version 45: the skill destiny always has a next thing to do (#156)', () => {
  it('gates at 45', () => {
    expect(WORKED_V).toBe(45);
    const { game } = newGame('d45');
    play(game, ['look']);
    expect(ctx(game).version).toBeGreaterThanOrEqual(WORKED_V);
  });

  it('a hunter keeps to the trade most work is given in, not shooting; older games keep shooting', () => {
    for (const [v, want] of [[undefined, 'survival'], [44, 'ranged']] as const) {
      const { game } = newGame('d45-hunter', v === undefined ? {} : { fixedVersion: v });
      play(game, ['look', 'destiny skill']);
      const c = ctx(game);
      (c.player as P).role = 'hunter';
      expect(keptTrade(c)).toBe(want);
    }
  });

  it('out in the wild by day with no rank yet, the way to a known town where the trade is worked is offered', () => {
    const { game } = newGame('d45-wild');
    play(game, ['look', 'destiny skill']);
    const c = ctx(game), p = c.player as P;
    const [x, y, z] = c.pos();
    expect(z).toBe(0);
    expect(c.world.room(x, y, z).settlement).toBeFalsy();
    const town = c.world.places.near(x, y, 1).filter((e) => e.type === 'settlement' && e.d > 0 && e.d <= 24).sort((a, b) => a.d - b.d)[0]!;
    expect(town).toBeTruthy();
    (p.known ??= {})[town.id] = true;
    p.role = 'hunter'; p.workedOn = -1;
    const o = offerFor(c, 'skill');
    expect(o?.say ?? '').toMatch(/Work in survival is given in \w+\.|There is work and teaching in town\./);
    expect(o?.cmd).toMatch(/^(go|travel to) /);
  });
});
