/**
 * Actor tiers: background, detailed and near-player people. Memory and promotion
 * stay off unless the switch is on (ALLQUERY_ACTOR_MEMORY=on on the server),
 * until a patent lawyer has compared them with the Nemesis patent.
 */
import { describe, expect, it } from 'vitest';
import { tierOf, remember, recall, like, FADE_DAYS, realMsFor, type Actor } from '../engine/index.js';
import { newGame } from './lib/helpers.js';

function personNearStart(game: ReturnType<typeof newGame>['game']): Actor {
  const W = game.world, [sx, sy] = W.start();
  for (let r = 0; r < 120; r++) for (let x = sx - r; x <= sx + r; x++) for (const y of [sy - r, sy + r]) {
    const a = W.room(x, y, 0).actor;
    if (a?.person) return a;
  }
  throw new Error('nobody near the start');
}

describe('actor tiers', () => {
  it('with the switch off (the default), nobody remembers and nobody is promoted', () => {
    const { game } = newGame('allquery-1');
    const a = personNearStart(game);
    expect(game.ctx.actorMemory).toBe(false);
    expect(tierOf(game.ctx, a)).toBe('background');
    remember(game.ctx, a, 'brought back my goat', 2);
    remember(game.ctx, a, 'carried my letter', 2);
    expect(game.ctx.store.prop(a.id, 'memory')).toBeUndefined();
    expect(game.ctx.store.prop(a.id, 'tier')).toBeUndefined();
    expect(recall(game.ctx, a)).toBeNull();
    // an opinion is a plain fact about them, so they become detailed, never near-player
    like(game.ctx, a.id, 10);
    expect(tierOf(game.ctx, a)).toBe('detailed');
  });

  it('with the switch on, what players do promotes a person, who then remembers, and fades back', () => {
    const { game, clock } = newGame('allquery-1', { actorMemory: true });
    const a = personNearStart(game);
    remember(game.ctx, a, 'brought back my goat', 2);
    expect(tierOf(game.ctx, a)).toBe('detailed');
    remember(game.ctx, a, 'carried my letter', 2);
    expect(tierOf(game.ctx, a)).toBe('near-pc');
    expect(recall(game.ctx, a)).toContain('carried my letter');
    clock.advance(realMsFor((FADE_DAYS + 1) * 1440));
    expect(tierOf(game.ctx, a)).toBe('detailed');
    expect(recall(game.ctx, a)).toBeNull();
  });

  it('a wrong is remembered as a wrong', () => {
    const { game } = newGame('allquery-1', { actorMemory: true });
    const a = personNearStart(game);
    remember(game.ctx, a, 'struck me', -3);
    expect(recall(game.ctx, a)).toMatch(/goes cold.*struck me/);
  });
});
