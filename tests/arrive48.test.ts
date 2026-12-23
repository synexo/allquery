/**
 * Version 48 (#144): badly hurt, a creature that turns on you as you come into its room strikes from the next turn, so
 * there is a turn to get away or stand.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { ARRIVE_V } from '../systems/combat.js';
import { limits } from '../engine/life.js';
import type { GameContext } from '../engine/game.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;
const D: Record<string, [number, number]> = { n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0] };

describe('version 48: no blow on the turn a badly hurt player comes in', () => {
  it('gates at 48', () => expect(ARRIVE_V).toBe(48));

  it('stepping in at a third of health, the predator there turns on you but does not strike yet', () => {
    let tried = 0;
    for (const seed of ['arrive-1', 'arrive-2', 'arrive-3', 'arrive-4', 'arrive-5', 'arrive-6']) {
      const { game } = newGame(seed, { startInTown: false, fixedVersion: ARRIVE_V });
      play(game, ['look', 'hints off']);
      const c = ctx(game), [sx, sy] = c.pos();
      for (let r = 2; r <= 30 && tried < 3; r++) for (let dx = -r; dx <= r && tried < 3; dx++) for (let dy = -r; dy <= r && tried < 3; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = sx + dx, y = sy + dy;
        if (c.world.lawAt(x, y) === 'sanctuary' || c.calendar.hazardAt(x, y, 0)) continue;
        const ks = c.creatures.creaturesAt(x, y, 0, c.clock.now());
        if (!ks.some((k) => k.def.behaviour === 'predator') || ks.some((k) => k.def.behaviour === 'territorial')) continue;
        // a neighbour from which a step leads in
        const from = Object.entries(D).map(([d, [ox, oy]]) => ({ d, at: [x - ox, y - oy] as [number, number] }))
          .find((f) => c.world.exits(f.at[0], f.at[1], 0)[f.d]?.to?.join(',') === x + ',' + y + ',0' && !c.world.exits(f.at[0], f.at[1], 0)[f.d]!.blocked && !c.creatures.creaturesAt(f.at[0], f.at[1], 0, c.clock.now()).length);
        if (!from) continue;
        game.player.pos = [from.at[0], from.at[1], 0];
        const max = limits(c).hp;
        c.player.body!.hp = Math.max(2, Math.floor(max / 4));
        const before = c.player.body!.hp;
        const said = play(game, ['go ' + ({ n: 'north', s: 'south', e: 'east', w: 'west' } as Record<string, string>)[from.d]]).join(' / ');
        if (c.key() !== x + ',' + y + ',0') continue;
        tried++;
        expect(c.player.body!.hp, seed + ': ' + said).toBeGreaterThanOrEqual(before);
        c.player.body!.hp = Math.max(c.player.body!.hp, before);
      }
      if (tried >= 3) break;
    }
    expect(tried).toBeGreaterThan(0);
  });
});
