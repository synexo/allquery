/**
 * Version 44 (round 17 playtest issue #100): the purse is said after any turn that changed it and in status, as one
 * sum in the coin of where you stand.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { pay, playerAccount, PURSE_V } from '../engine/economy.js';
import { shopOf } from '../systems/town.js';
import { whereabouts } from '../engine/schedule.js';
import type { GameContext } from '../engine/game.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;

function atKeeper(seed: string, fixedVersion?: number) {
  const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(game, ['look']);
  const c = ctx(game), [sx, sy] = c.pos();
  for (let r = 0; r <= 12; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const a = c.world.room(sx + dx, sy + dy, 0).actor;
    if (!a || !shopOf(c, a) || whereabouts(c.registry, a.person, c.phase()) !== 'work') continue;
    c.player.pos = [sx + dx, sy + dy, 0];
    c.player.seen[c.key()] = 1;
    return { game, c };
  }
  return null;
}
/** Buys the first thing the wares offer as a tap; the lines of the buy, or null if nothing could be bought. */
function buyOne(game: ReturnType<typeof newGame>['game']): string | null {
  const w = game.command('wares').lines.flatMap((l) => l.opts ?? []).find((o) => o.startsWith('buy '));
  return w ? play(game, [w]).join('\n') : null;
}

describe('version 44: the purse is said', () => {
  it('gates at 44 and has its lines', () => {
    expect(PURSE_V).toBe(44);
    const { game } = newGame('purse-1');
    play(game, ['look']);
    for (const id of ['purse.told', 'purse.status']) expect(ctx(game).world.phrases(id)[0]).toBeTruthy();
  });

  it('a buy says what the purse comes to, a look does not, and status sums it', () => {
    let tried = 0;
    for (const seed of ['purse-2', 'purse-3', 'purse-4', 'purse-5']) {
      const k = atKeeper(seed);
      if (!k) continue;
      expect(play(k.game, ['look']).join('\n')).not.toContain('Your purse comes to');
      const said = buyOne(k.game);
      if (!said || !/You buy/.test(said)) continue;
      tried++;
      expect(said).toMatch(/Your purse comes to \d+ .+ all told\./);
      // one kind of coin is said as it is; more than one, as one sum
      expect(play(k.game, ['status']).join('\n')).not.toContain('all told');
      pay(k.c, 'faucet:test', playerAccount(k.c.player.id), 7, 'test pennies', 'test');
      expect(play(k.game, ['status']).join('\n')).toMatch(/Purse: \d+ .+ all told, .*7 test pennies/);
    }
    expect(tried).toBeGreaterThan(0);
  });

  it('before version 44 a buy says nothing of the purse', () => {
    for (const seed of ['purse-2', 'purse-3', 'purse-4', 'purse-5']) {
      const k = atKeeper(seed, PURSE_V - 1);
      if (!k) continue;
      const said = buyOne(k.game);
      if (!said) continue;
      expect(said).not.toContain('all told');
      return;
    }
  });
});
