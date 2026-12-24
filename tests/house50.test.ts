/**
 * Version 50 (purchases that change play): a house of yours is a place to sleep and mend. Its first visit is told, a
 * night there heals you whole, and tired within a journey of it, the way there is offered and walked.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { localCurrency, playerAccount } from '../engine/economy.js';
import { limits } from '../engine/life.js';
import { HOUSE_V } from '../systems/homes.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;
type L = { s?: string; opts?: string[] };

function bought(fixedVersion?: number) {
  for (let k = 0; k < 12; k++) {
    const { game } = newGame('keep44-' + k, { startInTown: true, ...(fixedVersion ? { fixedVersion } : {}) });
    play(game, ['look', 'hints off']);
    const C = ctx(game), [x, y] = C.pos();
    const S = C.world.places.settlementAt(x, y)?.s;
    for (const cell of S?.cells ?? []) {
      const [cx, cy] = cell.split(',').map(Number) as [number, number];
      if (!C.roomThings(cx + ',' + cy + ',0').some((o) => o.kind === 'empty house')) continue;
      C.player.pos = [cx, cy, 0];
      C.record({ op: 'pay', from: 'faucet:test', to: playerAccount(C.player.id), amount: 400, cur: localCurrency(C) } as never);
      const said = play(game, ['buy house']).join('\n');
      return { game, C, at: [cx, cy] as [number, number], said, S: S! };
    }
  }
  throw new Error('no house for sale');
}

describe('version 50: a house to sleep and mend in', () => {
  it('gates at 50', () => expect(HOUSE_V).toBe(50));

  it('the first time in it is told once', () => {
    const { game, said } = bought();
    expect(said).toMatch(/your house in .+ for the first time/);
    expect(play(game, ['wait']).join('\n')).not.toMatch(/for the first time/);
  });

  it('a night there heals you whole', () => {
    const { game, C } = bought();
    const b = C.player.body!;
    b.hp = 3; b.fatigue = 60;
    expect(play(game, ['sleep']).join('\n')).toMatch(/your own bed/);
    expect(b.hp).toBe(limits(C).hp);
  });

  it('tired a few rooms off, the way to it is offered and walked', () => {
    const { game, C, at, S } = bought();
    const rings = [[4, 0], [-4, 0], [0, 4], [0, -4], [3, 0], [-3, 0], [0, 3], [0, -3]].map(([dx, dy]) => [at[0] + dx!, at[1] + dy!] as [number, number]);
    const away = [...S.cells.map((cell) => cell.split(',').map(Number) as [number, number]).filter(([cx, cy]) => Math.abs(cx - at[0]) + Math.abs(cy - at[1]) >= 3), ...rings].find(([cx, cy]) => C.world.room(cx, cy, 0).exists)!;
    C.player.pos = [away[0], away[1], 0];
    C.player.body!.fatigue = 80;
    const lines = game.command('wait').lines as L[];
    const taps = lines.flatMap((l) => l.opts ?? []);
    expect(taps).toContain('travel to my house');
    play(game, ['travel to my house']);
    expect(C.key()).toBe(at[0] + ',' + at[1] + ',0');
  });

  it('older games say nothing of it', () => {
    const { said } = bought(HOUSE_V - 1);
    expect(said).not.toMatch(/for the first time/);
  });
});
