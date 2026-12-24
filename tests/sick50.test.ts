/**
 * Version 50 (#306): sick with no cure in reach, once a day it is said when the sickness should pass, with rest to ease
 * it (round 28 coughed for 570 turns and no offer ever named a cure or said it would pass).
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { realMsFor } from '../engine/clock.js';
import { SICK_PASS_V } from '../systems/earn.js';

const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;
type L = { s?: string; opts?: string[] };

function coughing(fixedVersion?: number) {
  const { game } = newGame('lantern', { startInTown: false, ...(fixedVersion ? { fixedVersion } : {}) });
  play(game, ['look', 'hints off']);
  const c = ctxOf(game), now = c.clock.now();
  c.player.sick = { disease: 'grey-cough', since: now, until: now + realMsFor(4 * 1440) };
  return { game, c };
}

describe('version 50: a sickness that passes on its own says so', () => {
  it('gates at 50', () => expect(SICK_PASS_V).toBe(50));
  it('says when it should pass, offers rest, and not again the next turn', () => {
    const { game } = coughing();
    const first = (game.command('look').lines as L[]).map((l) => l.s ?? '').join('\n');
    expect(first).toMatch(/should pass on its own in about 4 days/);
    const again = (game.command('look').lines as L[]).map((l) => l.s ?? '').join('\n');
    expect(again).not.toMatch(/should pass on its own/);
  });
  it('older games say nothing of it', () => {
    const { game } = coughing(SICK_PASS_V - 1);
    expect((game.command('look').lines as L[]).map((l) => l.s ?? '').join('\n')).not.toMatch(/pass on its own/);
  });
});
