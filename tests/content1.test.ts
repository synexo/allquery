/**
 * The content and travel round, step 1 (generator v51): a traveller on the road within ROAD_MEET rooms is met on a trip
 * (within two rooms, a 5,000-turn run met about ten travellers to sixty-two beasts), and after a beast the next stop is a
 * traveller when one comes, so the two take turns.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { meetTraveller, ROAD_MEET, ROAD_MEET_V } from '../systems/scenes.js';
import { TAKE_TURNS_V } from '../systems/transport.js';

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
