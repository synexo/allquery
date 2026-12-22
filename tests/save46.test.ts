/**
 * Version 46 (round 17 playtest issue #101, saving for big purchases): a lasting thing in a shop that the player can't
 * yet pay for is remembered; status says how far off it is, and back at that shop with enough, buying it is offered.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { readyHooks } from '../engine/next.js';
import { playerAccount } from '../engine/economy.js';
import { whereabouts } from '../engine/schedule.js';
import { SAVE_MIN, SAVE_V, savingFor, shopOf, stock } from '../systems/town.js';
import type { GameContext } from '../engine/game.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;

function atDearShop() {
  for (const seed of ['save-1', 'save-2', 'save-3', 'save-4', 'save-5', 'save-6']) {
    const { game } = newGame(seed);
    play(game, ['look']);
    const c = ctx(game), [sx, sy] = c.pos();
    for (let r = 0; r <= 12; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const a = c.world.room(sx + dx, sy + dy, 0).actor, S = shopOf(c, a);
      if (!a || !S || whereabouts(c.registry, a.person, c.phase()) !== 'work') continue;
      c.player.pos = [sx + dx, sy + dy, 0]; c.player.seen[c.key()] = 1;
      if (!stock(c, a, S).some((o) => o.price >= SAVE_MIN && !o.tags.includes('food') && !o.tags.includes('drink'))) continue;
      return { game, c };
    }
  }
  return null;
}

describe('version 46: something worth saving for', () => {
  it('a dear lasting thing seen in a shop is remembered, said in status, and offered once there is enough', () => {
    const k = atDearShop();
    expect(k).not.toBeNull();
    const { game, c } = k!;
    expect(c.version).toBeGreaterThanOrEqual(SAVE_V);
    const purse = c.store.purse(playerAccount(c.player.id));
    for (const [cur, n] of Object.entries(purse)) if (n > 0) c.record({ op: 'pay', from: playerAccount(c.player.id), to: 'sink:test', amount: n, cur, why: 'test' });
    const said = play(game, ['wares']).join('\n');
    const s = savingFor(c);
    expect(s).not.toBeNull();
    expect(said).toContain('is worth saving for');
    expect(play(game, ['status']).join('\n')).toContain('Saving for the ' + s!.name);
    expect(readyHooks.map((h) => h(c)).some((o) => o?.cmd === 'buy ' + s!.name)).toBe(false);
    c.record({ op: 'pay', from: 'faucet:test', to: playerAccount(c.player.id), amount: s!.price + 5, cur: s!.cur, why: 'test' });
    expect(readyHooks.map((h) => h(c)).some((o) => o?.cmd === 'buy ' + s!.name)).toBe(true);
    play(game, ['buy ' + s!.name]);
    expect(c.player.saving).toBeUndefined();
  });
});
