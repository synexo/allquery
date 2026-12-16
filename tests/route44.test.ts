/**
 * Version 44 (round 17 playtests, issues #61, #63, #65 and #66): a way to somewhere is searched once and kept, so a walk
 * or a run of steps follows one route instead of circling as the search window moves from region to region; a walk that
 * gets no nearer gives up and says so; a step offered never leads into ground that hurts or a fight likely lost; a way
 * out of a hazard goes on, not back; and a step that isn't the way a place lies says why.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { ROUTE_V, routeFar, routeStep, roundWhy } from '../engine/route.js';
import { unsafe } from '../engine/next.js';
import type { GameContext } from '../engine/game.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
const NAME: Record<string, string> = { n: 'north', e: 'east', s: 'south', w: 'west' };

/** A room some way off that a route reaches from here. */
function farRoom(c: GameContext): [number, number] | undefined {
  const [x, y, z] = c.pos();
  for (const [dx, dy] of [[18, 4], [-17, 6], [5, 19], [-6, -18], [14, -12], [-12, 13]] as const) {
    const r = routeFar(c.world, x, y, z, x + dx, y + dy);
    if (r && r[r.length - 1] === `${x + dx},${y + dy},${z}`) return [x + dx, y + dy];
  }
  return undefined;
}

describe('version 44: ways that hold', () => {
  it('gates at 44 and has its words', () => {
    expect(ROUTE_V).toBe(44);
    const { game } = newGame('route-1');
    play(game, ['look']);
    const c = ctx(game);
    for (const id of ['walk.stop.lost', 'route.round', 'route.why.hazard', 'route.why.land']) expect(c.world.phrases(id).length, id).toBeGreaterThan(0);
  });

  it('a route is a line of open steps to the place', () => {
    let ran = 0;
    for (const seed of ['route-1', 'route-2', 'moss']) {
      const { game } = newGame(seed);
      play(game, ['look']);
      const c = ctx(game), t = farRoom(c);
      if (!t) continue;
      const [x, y, z] = c.pos(), r = routeFar(c.world, x, y, z, t[0], t[1])!;
      expect(r[0]).toBe(c.key());
      for (let i = 1; i < r.length; i++) {
        const [a, b, cz] = r[i - 1]!.split(',').map(Number) as [number, number, number], ex = c.world.exits(a, b, cz);
        expect(Object.values(ex).some((e) => e?.to?.join(',') === r[i] && !e.blocked), r[i - 1] + ' to ' + r[i]).toBe(true);
      }
      ran++;
    }
    expect(ran).toBeGreaterThan(1);
  });

  it('steps toward a place follow one kept route across regions, never going round', () => {
    let ran = 0;
    for (const seed of ['route-1', 'route-2', 'moss']) {
      const { game } = newGame(seed);
      play(game, ['look']);
      const c = ctx(game), t = farRoom(c);
      if (!t) continue;
      const been = new Set<string>([c.key()]);
      for (let i = 0; i < 80 && !(c.pos()[0] === t[0] && c.pos()[1] === t[1]); i++) {
        const d = routeStep(c, t[0], t[1]);
        expect(d, seed + ' step ' + i).toBeDefined();
        const from = c.key();
        game.command('go ' + NAME[d!]);
        if (c.key() === from) break; // something stopped the step (a guard, a fight): not this test's business
        expect(been.has(c.key()), seed + ': back at ' + c.key()).toBe(false);
        been.add(c.key());
      }
      expect(c.player.routes?.length).toBeGreaterThan(0);
      ran++;
    }
    expect(ran).toBeGreaterThan(1);
  });

  it('older games search afresh each step and keep no route', () => {
    const { game } = newGame('route-1', { fixedVersion: ROUTE_V - 1 });
    play(game, ['look']);
    const c = ctx(game), t = farRoom(c);
    expect(t).toBeDefined();
    routeStep(c, t![0], t![1]);
    expect(c.player.routes).toBeUndefined();
  });

  it('a step the way a place lies needs no reason; one that turns aside says why', () => {
    const { game } = newGame('route-1');
    play(game, ['look']);
    const c = ctx(game), [x, y] = c.pos();
    expect(roundWhy(c, 'Somewhere', x + 10, y, 'e')).toBeNull();
    expect(roundWhy(c, 'Somewhere', x + 10, y + 10, 'n')).toBeNull();
    expect(roundWhy(c, 'Somewhere', x + 10, y, 'w')).toMatch(/^The way to Somewhere goes west from here, around .+\.$/);
  });

  it('ground that hurts is not safe to step into, unless you already stand in it', () => {
    let found = 0;
    for (const seed of ['route-1', 'route-2', 'moss', 'lantern', 'copper']) {
      const { game } = newGame(seed);
      play(game, ['look']);
      const c = ctx(game), [x, y, z] = c.pos();
      for (let dx = -48; dx <= 48 && !found; dx += 2) for (let dy = -48; dy <= 48 && !found; dy += 2) {
        if (!c.calendar.hazardAt(x + dx, y + dy, z) || c.calendar.hazardAt(x, y, z)) continue;
        expect(unsafe(c, [x + dx, y + dy, z])).toBe(true);
        found++;
      }
      if (found) break;
    }
    expect(found).toBe(1);
  });
});
