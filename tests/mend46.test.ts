/**
 * Version 46 (round 21 playtest issue #178): one rest mends until whole (at most MEND_ROUNDS rests' worth), costs its
 * hunger and thirst, stops when either grows pressing, and says the health once.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { ensureLife, limits } from '../engine/life.js';
import { MEND_NEED, MEND_ROUNDS, MEND_V } from '../systems/survival.js';

type G = ReturnType<typeof newGame>['game'];
const ctxOf = (g: G) => (g as unknown as { ctx: GameContext }).ctx;
const said = (g: G, cmd: string) => g.command(cmd).lines.map((l) => l.s);

function start(version?: number) {
  const { game } = newGame('rest-1', { startInTown: true, ...(version ? { fixedVersion: version } : {}) });
  play(game, ['look', 'hints off']);
  const c = ctxOf(game), b = ensureLife(c);
  b.hunger = 0; b.thirst = 0; b.fatigue = 0;
  return { game, c, b };
}

describe('version 46: one rest mends', () => {
  it('a hurt rest mends until whole, or MEND_ROUNDS points, with the health said once', () => {
    const { game, c, b } = start();
    expect(c.version).toBeGreaterThanOrEqual(MEND_V);
    const max = limits(c).hp;
    b.hp = Math.max(1, max - 5);
    const out = said(game, 'rest');
    expect(b.hp).toBe(max);
    expect(out.filter((s) => /^Health /.test(s))).toEqual(['Health ' + max + ' of ' + max + ', whole again.']);
    b.hp = 1;
    said(game, 'rest');
    expect(b.hp).toBe(Math.min(max, 1 + MEND_ROUNDS));
    expect(b.hunger).toBeGreaterThan(0);
  });

  it('hunger or thirst stops a rest early, and says so', () => {
    const { game, b } = start();
    b.hp = 1; b.thirst = MEND_NEED - 1;
    const out = said(game, 'rest').join(' ');
    expect(b.hp).toBeLessThan(1 + MEND_ROUNDS);
    expect(out).toMatch(/Thirst gets you up/);
  });

  it('older games mend one point a rest', () => {
    const { game, b } = start(MEND_V - 1);
    b.hp = 2;
    said(game, 'rest');
    expect(b.hp).toBeLessThanOrEqual(4);
  });
});
