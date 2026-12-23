/**
 * Version 49 (#299): someone said to take on hands is someone who would take this player on now. Round 28 was sent
 * from one hirer who wouldn't take them (too tired) to the one next door, who wouldn't either, and back, eight times.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { HIRED_V, hireWay } from '../systems/society.js';
import { whereabouts } from '../engine/schedule.js';
import { ensureLife } from '../engine/life.js';
import { NEED_MAX } from '../engine/body.js';
import type { GameContext } from '../engine/game.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
type Job = { id: string; people: string[] };

/** A game in a town street with someone hiring and at work in another room of the town. */
function besideHirer(fixedVersion?: number): GameContext {
  for (const seed of ['earn-1', 'earn-2', 'moss', 'lantern', 'copper']) {
    const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
    play(game, ['look']);
    const c = ctx(game), [x0, y0] = c.pos(), jobs = c.registry.all<Job & import('../engine/packs.js').Entry>('jobs');
    for (let dx = -12; dx <= 12; dx++) for (let dy = -12; dy <= 12; dy++) {
      const a = c.world.room(x0 + dx, y0 + dy, 0).actor;
      if (!a?.person || !jobs.some((j) => j.people.includes(a.person!)) || whereabouts(c.registry, a.person, c.phase()) !== 'work') continue;
      for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const rm = c.world.room(x0 + dx + ex, y0 + dy + ey, 0);
        if (!rm.settlement) continue;
        c.player.pos = [x0 + dx + ex, y0 + dy + ey, 0];
        if (hireWay(c, c.actorHere() ?? null)) return c;
      }
    }
  }
  throw new Error('no hirer found beside a street');
}

describe('version 49: hirers who would hire', () => {
  it('gates at 49', () => expect(HIRED_V).toBe(49));

  it('a player too tired to work is not sent next door to a hirer', () => {
    const c = besideHirer(HIRED_V);
    expect(c.version).toBe(HIRED_V);
    ensureLife(c).fatigue = NEED_MAX;
    expect(hireWay(c, c.actorHere() ?? null)).toBeNull();
    ensureLife(c).fatigue = 0;
    expect(hireWay(c, c.actorHere() ?? null)?.opts?.[0]).toMatch(/^go /);
    // an older game still points the way
    const old = besideHirer(48);
    ensureLife(old).fatigue = NEED_MAX;
    expect(hireWay(old, old.actorHere() ?? null)?.opts?.[0]).toMatch(/^go /);
  });
});
