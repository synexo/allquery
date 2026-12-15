/**
 * Version 29: a trap shows its sign from the surface too (a trap just inside a cave mouth is no longer a surprise), the
 * way is named in words ("down below"), the way walked and shown goes round what blocks it, and a coin from the purse
 * can be offered at a shrine.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { trapAt, SIGN2_V } from '../systems/society.js';
import { COIN_OFFER_V } from '../systems/powers.js';
import { wayToward } from '../engine/game.js';

describe('a sign before a trap below (version 29)', () => {
  it('above a cave mouth with a trap just inside, the player is told to be careful down below', () => {
    let found = 0;
    for (let s = 0; s < 12 && !found; s++) {
      const { game } = newGame('signs-' + s);
      game.command('look');
      const [x, y] = game.player.pos!;
      for (let dx = -16; dx <= 16 && !found; dx++) for (let dy = -16; dy <= 16 && !found; dy++) {
        const ex = game.world.exits(x + dx, y + dy, 0);
        const down = ex.d?.to;
        if (!down || ex.d!.blocked || !trapAt(game.ctx, down.join(','))) continue;
        game.player.pos = [x + dx, y + dy, 0];
        expect(play(game, ['look']).join(' ')).toMatch(/Careful: .*down below/);
        found++;
      }
    }
    expect(found).toBe(1);
    expect(SIGN2_V).toBe(29);
  });

  it('a game at version 28 shows no sign on the surface', () => {
    const { game } = newGame('signs-0', { fixedVersion: 28 });
    game.command('look');
    const [x, y] = game.player.pos!;
    for (let dx = -16; dx <= 16; dx++) for (let dy = -16; dy <= 16; dy++) {
      const ex = game.world.exits(x + dx, y + dy, 0);
      const down = ex.d?.to;
      if (!down || !trapAt(game.ctx, down.join(','))) continue;
      game.player.pos = [x + dx, y + dy, 0];
      expect(play(game, ['look']).join(' ')).not.toMatch(/Careful:/);
      return;
    }
  });
});

describe('the way round (version 28)', () => {
  it('following the way gets closer and never paces back and forth', () => {
    let closer = 0;
    for (let s = 0; s < 6; s++) {
      const { game } = newGame('round-' + s);
      game.command('look');
      let [x, y] = game.player.pos!;
      const tx = x - 25, ty = y + 3, start = Math.abs(tx - x) + Math.abs(ty - y), been = new Map<string, number>();
      for (let n = 0; n < 30; n++) {
        const d = wayToward(game.world, x, y, 0, tx, ty);
        if (!d) break;
        const to = game.world.exits(x, y, 0)[d]!.to!;
        [x, y] = [to[0], to[1]];
        been.set(x + ',' + y, (been.get(x + ',' + y) ?? 0) + 1);
      }
      expect(Math.max(0, ...been.values())).toBeLessThanOrEqual(1);
      if (Math.abs(tx - x) + Math.abs(ty - y) < start) closer++;
    }
    expect(closer).toBeGreaterThan(3);
  });
});

describe('a coin for the gods (version 29)', () => {
  it('is only offered at a shrine', () => {
    expect(COIN_OFFER_V).toBe(29);
    const { game } = newGame('allquery-1');
    expect(play(game, ['look', 'offer coin']).join(' ')).not.toMatch(/You leave .* at the shrine/);
  });
});
