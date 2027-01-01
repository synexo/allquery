/**
 * The content and travel round, step 1 (generator v51): a traveller on the road within ROAD_MEET rooms is met on a trip
 * (within two rooms, a 5,000-turn run met about ten travellers to sixty-two beasts), and after a beast the next stop is a
 * traveller when one comes, so the two take turns. Step 2: expeditions go first to a town of a genre not yet met.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { meetTraveller, ROAD_MEET, ROAD_MEET_V } from '../systems/scenes.js';
import { TAKE_TURNS_V } from '../systems/transport.js';
import { circuitOf, NEW_GENRE_V } from '../systems/circuit.js';
import { expeditionOf, WIDE_V } from '../systems/expedition.js';
import { DAY_START } from '../systems/day.js';

const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;
function withTraveller(seed: string, off: number) {
  const { game } = newGame(seed, { startInTown: true });
  play(game, ['look', 'hints off']);
  const c = ctxOf(game), [x, y] = c.pos();
  const fake = { t: { id: 'trav:test', name: 'Orin', def: { word: 'pedlar' } }, w: { phase: 'out', at: (x + off) + ',' + y + ',0', journey: { epoch: 1 } } };
  const real = c.travellers;
  (c as { travellers: unknown }).travellers = { ...real, near: () => [fake] };
  return { c, restore: () => { (c as { travellers: unknown }).travellers = real; } };
}

describe('content round, step 1: travellers on the road', () => {
  it('gates at the open version', () => { for (const v of [ROAD_MEET_V, TAKE_TURNS_V]) expect(v).toBe(51); });

  it('a traveller a few rooms off on the road is met, one too far off is not', () => {
    const near = withTraveller('road-meet-1', ROAD_MEET - 2);
    expect(meetTraveller(near.c, 'travel to home', 'home').length).toBeGreaterThan(0);
    near.restore();
    const far = withTraveller('road-meet-2', ROAD_MEET + 4);
    expect(meetTraveller(far.c, 'travel to home', 'home')).toEqual([]);
    far.restore();
  });
});

describe('content round, step 2: travel that reaches new genres', () => {
  it('gates at the open version', () => { for (const v of [NEW_GENRE_V, WIDE_V]) expect(v).toBe(51); });

  it('an expedition goes to a town of a genre not yet met, when one is in reach', () => {
    let checked = 0;
    for (const seed of ['exp-1', 'exp-2', 'exp-3', 'exp-4', 'exp-5', 'exp-6']) {
      const { game } = newGame(seed);
      for (const w of ['look', 'hints off', 'wait']) game.command(w);
      const c = ctxOf(game), C = circuitOf(c);
      if (!C || !C.towns.length) continue;
      const a = C.towns[0]!;
      c.player.turn = DAY_START;
      game.player.pos = [a.x, a.y, 0]; game.player.seen[a.x + ',' + a.y + ',0'] = 1;
      game.command('wait');
      const E = expeditionOf(c);
      if (!E) continue;
      const [tx, ty] = E.to.at.split(',').map(Number) as [number, number];
      const g = c.world.places.settlementAt(tx, ty)?.s.genre;
      const met = (c.player as { genresMet?: string[] }).genresMet ?? [];
      expect(met.length).toBeGreaterThan(0);
      expect(met).not.toContain(g);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });
});
