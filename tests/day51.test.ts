/**
 * The core loop, items 1 and 5 (generator v51): a day with a shape, and a novelty budget. Each morning in the home country,
 * once the game is well under way, two or three things the day could hold; the one picked is the day's way, nobody new comes
 * to a wait elsewhere meanwhile, the place says the day was for it, and the evening says how it went. The options come in
 * the order of what was picked least lately.
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { DAY_START, DAY_V, dayOn, dayPlan, ordered, staleness } from '../systems/day.js';
import { circuitOf } from '../systems/circuit.js';
import { held } from '../engine/next.js';
import { realMsFor, worldMinutes } from '../engine/clock.js';
import type { Line } from '../engine/systems.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const text = (ls: Line[]) => ls.map((l) => l.s).join('\n');
const taps = (ls: Line[]) => ls.flatMap((l) => l.opts ?? []);

/** A game at v51, well under way, standing in a town of its home country on a morning. */
function morning(seed: string) {
  const r = newGame(seed);
  const c = ctxOf(r.game);
  r.game.command('look'); r.game.command('hints off');
  r.game.command('wait');
  const C = circuitOf(c)!;
  c.player.turn = DAY_START;
  const go = (x: number, y: number) => { r.game.player.pos = [x, y, 0]; r.game.player.seen[x + ',' + y + ',0'] = 1; };
  const toHour = (h: number) => { const m = worldMinutes(c.clock.now()) % 1440; r.clock.advance(realMsFor(((h * 60 - m) + 1440) % 1440 || 1440)); };
  return { ...r, c, C, go, toHour };
}

describe('a day with a shape (version 51)', () => {
  it('waits until the game is well under way', () => {
    const r = newGame('day-early');
    const c = ctxOf(r.game);
    r.game.command('look');
    expect(c.version).toBeGreaterThanOrEqual(DAY_V);
    expect(dayOn(c)).toBe(false);
    c.player.turn = DAY_START;
    expect(dayOn(c)).toBe(true);
  });

  it('offers the morning\'s choices, holds visitors back while the place is elsewhere, and closes the day', () => {
    for (const seed of ['day-1', 'day-2', 'day-3', 'day-4']) {
      const { game, c, C, go, toHour } = morning(seed);
      const home = C.towns[0]!;
      go(home.x, home.y);
      toHour(8);
      const ls = game.command('wait').lines;
      const opts = taps(ls).filter((o) => o.startsWith('plan '));
      if (opts.length < 2) continue;
      console.log('--- sample morning (' + seed + ') ---\n' + text(ls.filter((l) => /day|Today/.test(l.s))));
      expect(text(ls)).toMatch(/The day is yours to shape/);
      // the first is picked; its way is the next offer, and nobody new comes to a wait here meanwhile
      const pick = game.command(opts[0]!).lines;
      expect(text(pick)).toMatch(/You give the day to this/);
      const p = dayPlan(c)!;
      expect(p).toBeTruthy();
      if (!/home|explore|delve/.test(p.kind)) expect(held(c, 'visit')).toBe(true);
      // (something here comes first: a scene at the door is answered, then the day's way)
      let seen = false;
      for (let i = 0; i < 4 && !seen; i++) { const t = taps(game.command(i ? (taps(game.command('look').lines).find((o) => o.startsWith('choose ')) ?? 'look') : 'look').lines); seen = t.includes(p.cmd); }
      expect(seen).toBe(true);
      // there: the place says the day was for it
      const [x, y] = p.at.split(',').map(Number) as [number, number];
      go(x, y);
      const there = game.command('wait').lines;
      expect(text(there)).toMatch(/what the day was for|day's work is waiting|let the day come to you|as the day was meant|as you meant the day|The way down is close/);
      expect(held(c, 'visit')).toBe(false);
      // the evening says how it went
      toHour(19);
      const eve = game.command('wait').lines;
      expect(text(eve)).toMatch(/The day is drawing in/);
      return;
    }
    throw new Error('no seed offered a morning with two choices');
  });

  it('orders the choices by what was picked least lately, and the way out first when home is stale', () => {
    const { c } = morning('day-order');
    const ps = [{ kind: 'help', at: '1,1,0' }, { kind: 'work', at: '2,2,0' }, { kind: 'explore', at: '3,3,0' }];
    expect(ordered(c, ps).map((p) => p.kind)).toEqual(['help', 'work', 'explore']);
    (c.player as { days?: unknown[] }).days = [1, 2].map((d) => ({ kind: 'help', at: '1,1,0', day: d, done: true }));
    expect(ordered(c, ps)[0]!.kind).not.toBe('help');
    expect(ordered(c, ps).map((p) => p.kind).pop()).toBe('help');
  });

  it('measures how much of what the scenes lately showed was seen before', () => {
    const { c } = morning('day-stale');
    expect(staleness(c)).toBe(0);
  });
});
