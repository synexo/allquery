/**
 * Version 14 paces: hunger, thirst and fatigue still rise with effort, but never faster than packs/paces allow
 * in world time, so a quick player (or a bot) isn't starved by the clock. Older games keep the old rates.
 */
import { describe, it, expect } from 'vitest';
import { newGame } from './lib/helpers.js';
import { ensureLife } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import { PACE_V } from '../systems/survival.js';

/** Act `turns` times, `msEach` apart, and report how far each need rose. */
function rise(fixedVersion: number | undefined, turns: number, msEach: number) {
  const { game, clock } = newGame('paces', fixedVersion === undefined ? {} : { fixedVersion });
  game.command('look');
  const b = ensureLife(game.ctx);
  const start = { hunger: b.hunger, thirst: b.thirst, fatigue: b.fatigue };
  for (let i = 0; i < turns; i++) { clock.advance(msEach); game.command('wait'); }
  const e = ensureLife(game.ctx);
  return { hunger: e.hunger - start.hunger, thirst: e.thirst - start.thirst, fatigue: e.fatigue - start.fatigue, version: game.ctx.version };
}

describe('paces of the body (version 14)', () => {
  it('a quick player grows no hungrier in a world day than the pace allows', () => {
    // 1200 actions in one world day (two real hours): fast play
    const r = rise(undefined, 1200, realMsFor(24 * 60) / 1200);
    expect(r.version).toBeGreaterThanOrEqual(PACE_V);
    expect(r.hunger).toBeLessThanOrEqual(Math.ceil((24 * 60) / 18) + 1);
    expect(r.thirst).toBeLessThanOrEqual(Math.ceil((24 * 60) / 12) + 1);
    expect(r.hunger).toBeGreaterThan(40);
  });
  it('a slow player still gets hungry by effort, as before', () => {
    // 160 actions spread over a world day: the pace never holds them back
    const slow = rise(undefined, 160, realMsFor(24 * 60) / 160);
    expect(slow.hunger).toBe(20);
    expect(slow.thirst).toBe(32);
  });
  it('a game before version 14 keeps the old rates', () => {
    // 400 quick actions in a third of a world day: a point every 8 actions, whatever the clock says
    const r = rise(PACE_V - 1, 400, realMsFor(8 * 60) / 400);
    expect(r.hunger).toBe(50);
    const paced = rise(undefined, 400, realMsFor(8 * 60) / 400);
    expect(paced.hunger).toBeLessThanOrEqual(Math.ceil((8 * 60) / 18) + 1);
  });
});
