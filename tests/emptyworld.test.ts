/**
 * The world clock keeps running with no players (design doc, stage 4): years of
 * world ticks over a world nobody visits after the first look. History is
 * written once, the same however often the clock ticks, stays bounded, and the
 * world's numbers stay sane.
 */
import { describe, expect, it } from 'vitest';
import { realMsFor } from '../engine/clock.js';
import { YEAR_DAYS } from '../engine/chronicle.js';
import { worldDay } from '../engine/calendar.js';
import { newGame } from './lib/helpers.js';

const YEARS = Number(process.env.ALLQUERY_EMPTY_YEARS ?? 5);
const DAY = realMsFor(24 * 60);

function opened(seed: string) {
  const g = newGame(seed, { player: 'once' });
  g.game.command('look');
  return g;
}
const history = (g: ReturnType<typeof newGame>) => g.game.store.log.filter((d) => d.op === 'history').map((d) => { const h = d as unknown as { realm: string; key: string; day: number; text: string }; return h.realm + '|' + h.key + '|' + h.day + '|' + h.text; });

describe.each(['allquery-1', 'moss', 'x7'])('an empty world, seed %s', (seed) => {
  it(YEARS + ' years with no players: daily ticks write the same history as one tick at the end', () => {
    const daily = opened(seed), once = opened(seed);
    for (let d = 0; d < YEARS * YEAR_DAYS; d++) { daily.clock.advance(DAY); daily.game.worldTick(); }
    once.clock.advance(DAY * YEARS * YEAR_DAYS);
    once.game.worldTick();
    const a = history(daily), b = history(once);
    expect(a.length).toBeGreaterThan(0);
    expect(a.slice().sort()).toEqual(b.slice().sort());
    // ticking again changes nothing
    expect(once.game.worldTick(true)).toBe(0);
    // history is bounded: a few events per realm per year, never one per tick
    const realms = new Set(a.map((s) => s.split('|')[0]));
    expect(a.length).toBeLessThan(realms.size * (YEARS + 2) * 12);
    // every entry is unique per realm and key, and none is in the future
    const keys = a.map((s) => s.split('|').slice(0, 2).join('|'));
    expect(new Set(keys).size).toBe(keys.length);
    const today = worldDay(once.clock.now());
    for (const s of a) expect(Number(s.split('|')[2])).toBeLessThanOrEqual(today);
    for (const s of a) expect(s).not.toMatch(/undefined|NaN|\{|\}/);
  });

  it('the realm\'s fortune, wars and epidemics stay in range for years, and every epidemic ends', () => {
    const g = opened(seed);
    const C = g.game.ctx.chronicle, Soc = g.game.world.society;
    const [x, y] = g.game.player.pos!;
    const [rx, ry] = g.game.world.regionCoords(x, y);
    const R = Soc.realmOf(rx, ry);
    let sick = 0, longest = 0, run = 0;
    for (let d = 0; d < YEARS * YEAR_DAYS; d++) {
      const f = C.fortune(R, d);
      expect(Number.isFinite(f)).toBe(true);
      expect(f).toBeGreaterThanOrEqual(0.5); expect(f).toBeLessThanOrEqual(1.5);
      expect(C.warsOf(R, d).length).toBeLessThanOrEqual(4);
      const e = C.epidemicsAt(rx, ry, d);
      if (e.length) { sick++; run++; longest = Math.max(longest, run); } else run = 0;
      for (const x of e) expect(x.until).toBeGreaterThan(d);
    }
    // plague is a season's trouble, not a permanent state
    expect(sick).toBeLessThan(YEARS * YEAR_DAYS * 0.6);
    expect(longest).toBeLessThan(YEAR_DAYS * 1.5);
  });

  it('a player who comes back after years finds the same world, with its history told', () => {
    const g = opened(seed);
    g.clock.advance(DAY * YEARS * YEAR_DAYS);
    const before = g.game.store.log.filter((d) => d.op !== 'history' && !(d.op === 'pin' && String((d as { region?: string }).region).startsWith('realm:'))).length;
    const out = g.game.command('history').lines.map((l) => l.s).join('\n');
    expect(out).toMatch(/years ago|This year|Last year/);
    // the tick wrote history and nothing else (realms read for the first time are pinned to a version, like regions)
    expect(g.game.store.log.filter((d) => d.op !== 'history' && !(d.op === 'pin' && String((d as { region?: string }).region).startsWith('realm:'))).length).toBeLessThanOrEqual(before + 1);
  });
});
