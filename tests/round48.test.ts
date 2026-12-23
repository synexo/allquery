/**
 * Version 48 (#283): a tight round is broken. After #269 a player who only taps went 750 turns among three rooms, each
 * pointing on to the next; the way out ran through a room every line dropped as deadly.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { intoRound, TIGHT_V } from '../engine/next.js';
import { DETOUR_V } from '../engine/route.js';

type Game = ReturnType<typeof newGame>['game'];
const ctxOf = (g: Game) => (g as unknown as { ctx: GameContext }).ctx;

describe('version 48: rounds broken', () => {
  it('gates at 48', () => { expect(TIGHT_V).toBe(48); expect(DETOUR_V).toBe(48); });

  it('a step between two rooms of a round is not offered, a step out of it is', () => {
    const { game } = newGame('round-48', { startInTown: false });
    play(game, ['look', 'hints off']);
    const c = ctxOf(game), ex = c.world.exits(...c.pos());
    const ways = (['n', 'e', 's', 'w'] as const).filter((d) => ex[d]?.to && !ex[d]!.blocked);
    expect(ways.length).toBeGreaterThan(1);
    const name = { n: 'north', e: 'east', s: 'south', w: 'west' } as const;
    const inside = ways[0]!, outside = ways[1]!;
    c.player.round = [[c.key(), ex[inside]!.to!.join(',')], c.player.turn];
    expect(intoRound(c, 'go ' + name[inside])).toBe(true);
    expect(intoRound(c, 'go ' + name[outside])).toBe(false);
    // and not for long
    c.player.round = [[c.key(), ex[inside]!.to!.join(',')], c.player.turn - 31];
    expect(intoRound(c, 'go ' + name[inside])).toBe(false);
  });

  it('older games are as they were', () => {
    const { game } = newGame('round-48', { startInTown: false, fixedVersion: TIGHT_V - 1 });
    play(game, ['look']);
    const c = ctxOf(game), ex = c.world.exits(...c.pos());
    const d = (['n', 'e', 's', 'w'] as const).find((k) => ex[k]?.to && !ex[k]!.blocked)!;
    c.player.round = [[c.key(), ex[d]!.to!.join(',')], c.player.turn];
    expect(intoRound(c, 'go ' + ({ n: 'north', e: 'east', s: 'south', w: 'west' } as const)[d])).toBe(false);
  });
});
