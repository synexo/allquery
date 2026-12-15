/**
 * Version 14 paces: hunger, thirst and fatigue still rise with effort, but never faster than packs/paces allow
 * in world time, so a quick player (or a bot) isn't starved by the clock. Older games keep the old rates.
 */
import { describe, it, expect } from 'vitest';
import { newGame } from './lib/helpers.js';
import { ensureLife } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import { PACE_V, CHILL_V, sheltered } from '../systems/survival.js';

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

/** Out in the cold (the weather made bitter wherever the player stands): act `turns` times, `msEach` apart. */
function chill(fixedVersion: number | undefined, turns: number, msEach: number) {
  const { game, clock } = newGame('paces-cold', fixedVersion === undefined ? {} : { fixedVersion });
  game.command('look');
  const cal = game.ctx.calendar, orig = cal.weather.bind(cal);
  cal.weather = (rx, ry, ms) => { const w = orig(rx, ry, ms); return w ? { ...w, exposure: ['cold'] } : w; };
  const lines: string[] = [];
  let peak = 0;
  for (let i = 0; i < turns; i++) {
    clock.advance(msEach);
    lines.push(...game.command('wait').lines.map((l) => l.s));
    peak = Math.max(peak, ensureLife(game.ctx).cold);
  }
  return { cold: ensureLife(game.ctx).cold, peak, lines, version: game.ctx.version, out: !sheltered(game.ctx) };
}

describe('the pace of the cold (version 15)', () => {
  it('a quick player cools no faster than the clock allows', () => {
    // 300 actions in one world hour, out in the snow
    const r = chill(undefined, 300, realMsFor(60) / 300);
    expect(r.version).toBeGreaterThanOrEqual(CHILL_V);
    expect(r.out).toBe(true);
    expect(r.cold).toBeGreaterThan(10);
    expect(r.cold).toBeLessThanOrEqual(Math.ceil(60 / 3) + 1);
  });
  it('warns twice before the cold can hurt, and says where warmth is', () => {
    const r = chill(undefined, 60, realMsFor(3));
    expect(r.peak).toBeGreaterThanOrEqual(50);
    const first = r.lines.findIndex((l) => /You are cold\. Shelter, a town or something warm would help/.test(l));
    const second = r.lines.findIndex((l) => /cold to the bone and soon it will hurt/.test(l));
    expect(first).toBeGreaterThanOrEqual(0);
    expect(second).toBeGreaterThan(first);
    expect(r.lines.some((l) => /of cold/.test(l))).toBe(false);
  });
  it('a game before version 15 cools by effort alone, as before', () => {
    const r = chill(CHILL_V - 1, 300, realMsFor(60) / 300);
    expect(r.peak).toBeGreaterThan(50);
  });
});
