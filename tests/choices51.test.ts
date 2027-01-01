/**
 * Toward a 10 over 5,000 turns, the second plan (version 51): ways to help with a want, a ruler's troubles, the purse
 * and size-ups said less, an heir who works, and the year's own scenes.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { DECKS } from '../systems/decks.js';
import { troubleOf, RULED_DAYS } from '../systems/realm.js';
import { purseWorthSaying, playerAccount, localCurrency } from '../engine/economy.js';
import { worldDay } from '../engine/calendar.js';
import { realMsFor } from '../engine/clock.js';

type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: ReturnType<typeof newGame>['game']) => (g as unknown as { ctx: Ctx }).ctx;

describe('second plan: choices, rule, repeats, family, the year', () => {
  it('a want at its door offers an hour, paying, the whole day or keeping your strength, each changing something', () => {
    const D = DECKS.find((d) => d.id === 'beat.any.want')!;
    expect(D.beats.a!.map((o) => o.w)).toEqual(['help', 'pay', 'day', 'later']);
    for (const o of D.beats.a!) expect(Object.keys(o.eff).length).toBeGreaterThan(0);
    const pay = D.beats.a!.find((o) => o.w === 'pay')!, day = D.beats.a!.find((o) => o.w === 'day')!;
    expect(pay.eff.coin).toBeLessThan(0);
    // (the core loop, item 2: the whole day moves the want on a stage, as any answer does, and makes its ending likelier)
    expect(day.eff.want).toBe(1);
    expect(day.eff.arc).toBeGreaterThan(0);
  });

  it('the year brings scenes of its own, each in its season', () => {
    const year = DECKS.filter((d) => d.season);
    expect(year.map((d) => d.season![0]).sort()).toEqual(['autumn', 'spring', 'summer', 'winter']);
  });

  it('a realm you rule meets troubles in spans of its own, most of them', () => {
    const { game } = newGame('choices-rule', { startInTown: true });
    play(game, ['look']);
    const c = ctxOf(game), R = c.world.society.regionSociety(...c.world.regionCoords(c.pos()[0], c.pos()[1])).realm;
    let held = 0, ruled = 0;
    for (let k = 0; k < 40; k++) if (troubleOf(c, R.id, k)) held++;
    c.player.rules = R.id;
    for (let k = 0; k < 40; k++) if (troubleOf(c, R.id, k)) ruled++;
    expect(ruled).toBeGreaterThan(held);
    expect(RULED_DAYS).toBeLessThan(6);
  });

  it('the purse is said again only once it has moved a tenth, or a while has passed', () => {
    const { game } = newGame('choices-purse');
    play(game, ['look']);
    const c = ctxOf(game);
    c.record({ op: 'pay', from: 'faucet:test', to: playerAccount(c.player.id), amount: 200, cur: localCurrency(c), why: 'test' });
    expect(purseWorthSaying(c)).toBe(true);
    c.record({ op: 'pay', from: playerAccount(c.player.id), to: 'sink:test', amount: 2, cur: localCurrency(c), why: 'test' });
    expect(purseWorthSaying(c)).toBe(false);
    c.record({ op: 'pay', from: playerAccount(c.player.id), to: 'sink:test', amount: 40, cur: localCurrency(c), why: 'test' });
    expect(purseWorthSaying(c)).toBe(true);
  });

  it('a grown heir tells what they did when you are home, and older children want other things', () => {
    const { game, clock } = newGame('choices-heir', { startInTown: true });
    const c = ctxOf(game);
    const S = c.world.places.settlementAt(c.pos()[0], c.pos()[1])!.s, cell = S.cells[S.cells.length - 1]!.split(',').map(Number) as [number, number];
    c.player.pos = [cell[0], cell[1], 0];
    const d = Math.floor(worldDay(c.clock.now()));
    (c.player as { household?: unknown }).household = { spouse: { actor: 'person:test', name: 'Ren Holt', gen: 0, day: d - 20, at: c.key() }, children: [{ name: 'Ida Holt', born: d - 20, grown: true, met: true }], heir: 'Ida Holt', home: d };
    let said = '';
    for (let i = 0; i < 6 && !said; i++) { const o = play(game, ['wait']).join('\n'); if (/Ida/.test(o)) said = o; clock.advance(realMsFor(60 * 12)); }
    expect(said).toMatch(/Ida (tells you|shows you|sold|has taken)/);
  });
});
