/**
 * Version 50 (#160): a health line said during a turn (after a rest) gives the health as the turn ends, so the mend
 * offer under it never names one more.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { HEALTH_NOW_V } from '../engine/game.js';

const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;
type L = { t?: string; s?: string };

describe('version 50: the health line as the turn ends', () => {
  it('gates at 50', () => expect(HEALTH_NOW_V).toBe(50));
  it('every health line says the health the player ends the turn with', () => {
    let checked = 0;
    for (const seed of ['lantern', 'copper', 'moss']) {
      const { game } = newGame(seed, { startInTown: false });
      play(game, ['look', 'hints off']);
      const c = ctxOf(game);
      for (let i = 0; i < 20; i++) {
        c.player.body!.hp = 3; c.player.body!.hunger = 10; c.player.body!.thirst = 10; c.player.body!.fatigue = 60;
        const lines = game.command('sleep').lines as L[];
        for (const l of lines) {
          const m = /^Health (\d+) of/.exec(l.s ?? '');
          if (m) { checked++; expect(Number(m[1])).toBe(c.player.body!.hp); }
        }
      }
    }
    expect(checked).toBeGreaterThan(10);
  });
});
