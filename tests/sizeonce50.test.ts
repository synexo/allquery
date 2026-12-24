/**
 * Version 50 (round 29, #353): a size-up said earlier in the turn and said again as it stands now (#143) can come out the
 * same as the room's own size-up later in the turn; it is said once.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { offerNext, resizeHooks, SIZE_ONCE_V } from '../engine/next.js';
import type { GameContext } from '../engine/game.js';
import type { Line } from '../engine/systems.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
const LINE = 'The glow roach looks easy prey for you.';

function lines(fixedVersion?: number): string[] {
  const { game } = newGame('size-once', fixedVersion ? { fixedVersion } : {});
  play(game, ['look']);
  const hook = (_c: GameContext, l: string) => (l === 'The glow roach would be no match for you.' ? LINE : null);
  resizeHooks.unshift(hook);
  try {
    const out: Line[] = [{ t: 'text', s: 'The glow roach would be no match for you.' }, { t: 'title', s: 'Dry scrubland' }, { t: 'dim', s: LINE }];
    offerNext(ctx(game), null, out);
    return out.map((l) => String(l.s ?? ''));
  } finally { resizeHooks.splice(resizeHooks.indexOf(hook), 1); }
}

describe('version 50: a size-up said once a turn', () => {
  it('gates at 50', () => expect(SIZE_ONCE_V).toBe(50));
  it('said again as it stands now, it is not said a second time', () => expect(lines().filter((s) => s === LINE)).toHaveLength(1));
  it('before 50 it was', () => expect(lines(SIZE_ONCE_V - 1).filter((s) => s === LINE)).toHaveLength(2));
});
