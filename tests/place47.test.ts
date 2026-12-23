/**
 * Version 47 (issue #227): a line about the area is said on coming into it and on a look; while it goes on being true it
 * stays quiet, and it comes again only after a while away. Powers' words (a power that won't answer, a shrine's god) join
 * society's and ecology's.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { AWAY_TURNS, PLACE_V } from '../engine/game.js';
import type { GameContext } from '../engine/game.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
const NAME: Record<string, string> = { n: 'north', e: 'east', s: 'south', w: 'west' };
const BACK: Record<string, string> = { n: 'south', e: 'west', s: 'north', w: 'east' };

/** A room with a shrine and an open way out and back, and the game standing in it. */
function atShrine(fixedVersion?: number) {
  for (const seed of ['place-1', 'place-2', 'moss', 'lantern', 'copper', 'route-1', 'shut-1']) {
    const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
    play(game, ['look']);
    const c = ctx(game), [x0, y0] = c.pos();
    for (let dx = -40; dx <= 40; dx++) for (let dy = -40; dy <= 40; dy++) {
      const k = `${x0 + dx},${y0 + dy},0`;
      if (!c.roomThings(k).some((o) => o.tags.includes('shrine'))) continue;
      const ex = c.world.exits(x0 + dx, y0 + dy, 0);
      const d = Object.keys(NAME).find((w) => ex[w]?.to && !ex[w]!.blocked && ex[w]!.to![2] === 0 && !c.calendar.hazardAt(...ex[w]!.to!));
      if (!d) continue;
      c.player.pos = [x0 + dx, y0 + dy, 0];
      return { game, c, d };
    }
  }
  throw new Error('no shrine found');
}
const shrineLine = (lines: string[]) => lines.filter((s) => /^The shrine is to /.test(s)).length;

describe('version 47: lines about the area said once', () => {
  it('gates at 47', () => { expect(PLACE_V).toBe(47); expect(AWAY_TURNS).toBeGreaterThan(30); });

  it('a shrine\'s god is said on a look, not again on stepping back in, and again after a while away', () => {
    const { game, c, d } = atShrine();
    expect(shrineLine(play(game, ['look'])), 'look').toBe(1);
    expect(shrineLine(play(game, ['go ' + NAME[d], 'go ' + BACK[d]])), 'back').toBe(0);
    expect(shrineLine(play(game, ['look'])), 'a look says it again').toBe(1);
    play(game, ['go ' + NAME[d]]);
    c.player.turn += AWAY_TURNS + 1;
    expect(shrineLine(play(game, ['go ' + BACK[d]])), 'after a while away').toBe(1);
  });

  it('before version 47 the shrine\'s god was said on every step in', () => {
    const { game, d } = atShrine(PLACE_V - 1);
    play(game, ['look']);
    expect(shrineLine(play(game, ['go ' + NAME[d], 'go ' + BACK[d]]))).toBe(1);
  });
});
