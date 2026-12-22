/**
 * Version 46 (round 17 playtest issue #99): wares are offered only where trade can happen, a shopkeeper who won't deal
 * says why, and a merchant passing through is named as one.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { canTrade, shopOf, TRADE_V } from '../systems/town.js';
import { whereabouts } from '../engine/schedule.js';
import { nextHooks } from '../engine/next.js';
import type { GameContext } from '../engine/game.js';
import type { Actor } from '../engine/world.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;

/** A game with the player put beside a shopkeeper at work near the start. */
function atKeeper(seed: string, fixedVersion?: number): { game: ReturnType<typeof newGame>['game']; c: GameContext; a: Actor } | null {
  const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(game, ['look']);
  const c = ctx(game), [sx, sy] = c.pos();
  for (let r = 0; r <= 12; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const a = c.world.room(sx + dx, sy + dy, 0).actor;
    if (!a || !shopOf(c, a) || whereabouts(c.registry, a.person, c.phase()) !== 'work') continue;
    c.player.pos = [sx + dx, sy + dy, 0];
    c.player.seen[c.key()] = 1;
    return { game, c, a };
  }
  return null;
}
const first = (a: Actor) => a.name.split(/[ ,]/)[0]!.toLowerCase();

describe('version 46: wares only where trade can happen', () => {
  it('gates at 46 and has its lines', () => {
    expect(TRADE_V).toBe(46);
    const { game } = newGame('trade-1');
    play(game, ['look']);
    for (const id of ['trade.refused.own', 'trade.refused.word']) expect(ctx(game).world.phrases(id)[0]).toBeTruthy();
  });

  it('a keeper who will deal is offered, and one who won\'t is not, and says why', () => {
    let tried = 0;
    for (const seed of ['trade-2', 'trade-3', 'trade-4', 'trade-5']) {
      const k = atKeeper(seed);
      if (!k) continue;
      tried++;
      const { game, c, a } = k;
      expect(canTrade(c, a)).toBe(true);
      expect(nextHooks.map((h) => h(c, null)).some((o) => o?.cmd === 'wares')).toBe(true);
      c.record({ op: 'set', id: a.id, prop: 'opinion:' + c.player.id, value: -80 });
      expect(canTrade(c, a)).toBe(false);
      expect(nextHooks.map((h) => h(c, null)).some((o) => o?.cmd === 'wares')).toBe(false);
      const said = play(game, ['talk to ' + first(a)]).join('\n');
      expect(said).not.toMatch(/wares to see what they sell/);
      expect(play(game, ['wares']).join('\n')).toContain('after how you treated them');
    }
    expect(tried).toBeGreaterThan(0);
  });

  it('before version 46 the keeper\'s refusal gives no reason', () => {
    for (const seed of ['trade-2', 'trade-3', 'trade-4', 'trade-5']) {
      const k = atKeeper(seed, TRADE_V - 1);
      if (!k) continue;
      const { game, c, a } = k;
      c.record({ op: 'set', id: a.id, prop: 'opinion:' + c.player.id, value: -80 });
      expect(play(game, ['wares']).join('\n')).not.toContain('after how you treated them');
      return;
    }
  });
});
