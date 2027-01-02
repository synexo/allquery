/**
 * Version 45 (playtest issues #156, #159, #186, area destinies): the skill destiny keeps offering a next thing to do, the
 * household is seen between its steps, and a courtship is gone back to in time for a child.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { WORKED_V, keptTrade, offerFor } from '../systems/destiny.js';
import type { GameContext } from '../engine/game.js';
import { HEARTH_V, VISIT_DAYS, homeCall, regard, type Household } from '../systems/household.js';
import { worldDay } from '../engine/calendar.js';
import { like } from '../engine/opinion.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;
type P = { role?: string; trades?: Record<string, number>; workedOn?: number; known?: Record<string, boolean> };

describe('version 45: the skill destiny always has a next thing to do (#156)', () => {
  it('gates at 45', () => {
    expect(WORKED_V).toBe(45);
    const { game } = newGame('d45');
    play(game, ['look']);
    expect(ctx(game).version).toBeGreaterThanOrEqual(WORKED_V);
  });

  it('a hunter keeps to the trade most work is given in, not shooting; older games keep shooting', () => {
    for (const [v, want] of [[undefined, 'survival'], [44, 'ranged']] as const) {
      const { game } = newGame('d45-hunter', v === undefined ? {} : { fixedVersion: v });
      play(game, ['look', 'destiny skill']);
      const c = ctx(game);
      (c.player as P).role = 'hunter';
      expect(keptTrade(c)).toBe(want);
    }
  });

  it('out in the wild by day with no rank yet, the way to a known town where the trade is worked is offered', () => {
    const { game } = newGame('d45-wild');
    play(game, ['look', 'destiny skill']);
    const c = ctx(game), p = c.player as P;
    const [x, y, z] = c.pos();
    expect(z).toBe(0);
    expect(c.world.room(x, y, z).settlement).toBeFalsy();
    const town = c.world.places.near(x, y, 1).filter((e) => e.type === 'settlement' && e.d > 0 && e.d <= 24).sort((a, b) => a.d - b.d)[0]!;
    expect(town).toBeTruthy();
    (p.known ??= {})[town.id] = true;
    p.role = 'hunter'; p.workedOn = -1;
    const o = offerFor(c, 'skill');
    expect(o?.say ?? '').toMatch(/Work in survival is given in \w+\.|There is work and teaching in town\./);
    expect(o?.cmd).toMatch(/^(go|travel to) /);
  });
});

const day = (c: GameContext) => Math.floor(worldDay(c.clock.now()));
const hh = (c: GameContext) => ((c.player as { household?: Household }).household ??= {});

describe('version 45: the household between its steps (#159)', () => {
  it('word comes from home after days away, the way home is offered, and coming home is a scene', () => {
    expect(HEARTH_V).toBe(45);
    const { game } = newGame('d45-home');
    play(game, ['look', 'destiny lineage']);
    const c = ctx(game), h = hh(c), [x, y] = c.pos();
    const home = (x + 5) + ',' + y + ',0';
    h.spouse = { actor: 'actor@nobody', name: 'Ilse', gen: 0, day: day(c) - VISIT_DAYS, at: home };
    h.home = day(c) - VISIT_DAYS;
    const r = play(game, ['wait']).join('\n');
    expect(r).toMatch(/Ilse hopes you will be back soon|word from Ilse: the house is quiet|Ilse sends word: come home/);
    expect(h.call?.kind).toBe('visit');
    const o = homeCall(c);
    expect(o?.cmd).toMatch(/^(go \w+|travel to home)$/);
    expect(o?.say).toContain('Ilse has sent word, and would be glad to see you home.');
    // home: the scene, once
    h.spouse.at = c.key();
    const r2 = play(game, ['wait']).join('\n');
    expect(r2).toMatch(/Ilse (looks up from the hearth|has kept your place|takes your hands)/);
    expect(h.call).toBeUndefined();
    expect(h.home).toBe(day(c));
    expect(play(game, ['wait']).join('\n')).not.toMatch(/Ilse (looks up from the hearth|has kept your place|takes your hands)/);
  });

  it('older games hear no word from home between a child\'s steps', () => {
    const { game } = newGame('d45-home-old', { fixedVersion: 44 });
    play(game, ['look', 'destiny lineage']);
    const c = ctx(game), h = hh(c), [x, y] = c.pos();
    h.spouse = { actor: 'actor@nobody', name: 'Ilse', gen: 0, day: day(c) - VISIT_DAYS, at: (x + 5) + ',' + y + ',0' };
    expect(play(game, ['wait']).join('\n')).not.toContain('Ilse');
    expect(h.call).toBeUndefined();
  });
});

describe('version 45: a courtship gone back to in time (#186)', () => {
  it('the way back to the one courted is kept and taken before strangers, and a bad name abroad doesn\'t undo it', () => {
    const { game } = newGame('d45-court');
    play(game, ['look', 'destiny lineage']);
    const c = ctx(game), h = hh(c), [x, y] = c.pos();
    // someone grown in the nearest town, courted there once
    const town = c.world.places.near(x, y, 1).filter((e) => e.type === 'settlement' && e.d >= 3).sort((a, b) => a.d - b.d)[0]!;
    const st = c.world.places.settlementAt(town.x, town.y)!.s;
    const cell = st.cells.map((k) => k.split(',').map(Number) as [number, number]).find(([cx, cy]) => { const a = c.world.room(cx, cy, 0).actor; return a?.person && (a.age ?? 18) >= 18; })!;
    const a = c.world.room(cell[0], cell[1], 0).actor!;
    h.wooed = { [a.id]: { days: 1, last: day(c) - 1, at: cell[0] + ',' + cell[1] + ',0' } };
    const o = offerFor(c, 'lineage') as ({ keep?: boolean; court?: boolean; say?: string } | null);
    expect(o?.say).toContain('would be glad to see you again');
    expect(o?.keep).toBe(true);
    expect(o?.court).toBe(true);
    // regard: what they feel themselves, never less for what the realm thinks
    like(c, a.id, 15);
    expect(regard(c, a.id)).toBeGreaterThanOrEqual(15);
  });

  it('the wedding says when a child is due', () => {
    const { game } = newGame('d45-wed', { startInTown: true });
    play(game, ['look', 'destiny lineage']);
    const c = ctx(game), a = c.actorHere();
    expect(a?.person).toBeTruthy();
    hh(c).wooed = { [a!.id]: { days: 3, last: day(c) - 1, at: c.key() } };
    like(c, a!.id, 40);
    const r = play(game, ['marry']).join('\n');
    expect(r).toContain('If all goes well, a child will come in 6 days.');
  });
});

describe('version 46: the way back to the one courted, in legs (#198)', () => {
  it('from far off, the courted town is a journey to travel, even on a day already spent with them', async () => {
    const { LEGS_V, COURT_NEAR } = await import('../systems/destiny.js');
    const { walkHooks } = await import('../engine/game.js');
    expect(LEGS_V).toBe(46);
    const { game } = newGame('d46-legs');
    play(game, ['look', 'destiny lineage']);
    const c = ctx(game), h = hh(c), [x, y] = c.pos();
    expect(c.version).toBeGreaterThanOrEqual(LEGS_V);
    const town = c.world.places.near(x, y, 1).filter((e) => e.type === 'settlement' && e.d >= 3).sort((a, b) => a.d - b.d)[0]!;
    const st = c.world.places.settlementAt(town.x, town.y)!.s;
    const cell = st.cells.map((k) => k.split(',').map(Number) as [number, number]).find(([cx, cy]) => { const a = c.world.room(cx, cy, 0).actor; return a?.person && (a.age ?? 18) >= 18; })!;
    const a = c.world.room(cell[0], cell[1], 0).actor!;
    h.wooed = { [a.id]: { days: 1, last: day(c), at: cell[0] + ',' + cell[1] + ',0' } };
    // (with no home country of towns: from version 51, with one, the one courted comes to find you instead)
    delete (c.player as { circuit?: unknown }).circuit;
    expect(walkHooks.flatMap((w) => w(c)).some((w) => w.name === st.name)).toBe(true);
    c.player.pos = [cell[0] + COURT_NEAR + 6, cell[1], 0];
    const o = offerFor(c, 'lineage');
    expect(o?.cmd).toBe('travel to ' + st.name.toLowerCase());
    expect(o?.say).toMatch(/It is far off to the west\./);
    // close by, on a day already spent with them, nothing calls the player back
    c.player.pos = [cell[0] + 5, cell[1], 0];
    expect(offerFor(c, 'lineage')).toBeNull();
  });
});

describe('version 47: a destiny spoken of between its steps, and one marriage (#222)', () => {
  it('after a while with no step, the destiny comes up with its next step; and an heir\'s spouse courts nobody', async () => {
    const { BEATS_V, BEAT_TURNS } = await import('../systems/destiny.js');
    expect(BEATS_V).toBe(47);
    const { game } = newGame('d47-beat');
    play(game, ['look', 'hints off', 'destiny artistry']);
    const c = ctx(game);
    expect(c.version).toBeGreaterThanOrEqual(BEATS_V);
    let said = '';
    for (let i = 0; i < BEAT_TURNS + 5 && !said; i++) { const t = play(game, ['wait']).join('\n'); if (/(mean to|your aim)[^\n]*make a named masterwork[^\n]*Next/i.test(t)) said = t; }
    expect(said).toMatch(/Next( for you)?: /);
    // one marriage
    (c.player as { wed?: unknown }).wed = { realm: 'x', n: 1 };
    const { game: g2 } = newGame('d47-wed', { startInTown: true });
    play(g2, ['look']);
    const c2 = ctx(g2);
    (c2.player as { wed?: unknown }).wed = { realm: 'x', n: 1 };
    if (c2.actorHere()?.person) expect(play(g2, ['woo']).join('\n')).toContain('wed to an heir');
  });
});

describe('version 47: power leads back to the realm climbed (#204)', () => {
  it('the realm climbed is where the highest rank is held, and outside it the way back is offered', async () => {
    const { climbed, backToRealm, CLIMB_V } = await import('../systems/quests.js');
    expect(CLIMB_V).toBe(47);
    const { game } = newGame('d47-climb');
    play(game, ['look', 'hints off', 'destiny power']);
    const c = ctx(game), [x, y] = c.pos();
    const towns = c.world.places.near(x, y, 1).filter((e) => e.type === 'settlement' && e.d >= 3);
    const realmOf = (e: { x: number; y: number }) => c.world.society.realmOf(...c.world.regionCoords(e.x, e.y));
    const here = c.world.society.realmOf(...c.world.regionCoords(x, y));
    const away = towns.find((e) => realmOf(e).id !== here.id);
    if (!away) return;
    const R = realmOf(away);
    (c.player as { honours?: Record<string, number> }).honours = { [here.id]: 1, [R.id]: 3 };
    expect(climbed(c)).toBe(R.id);
    (c.player.known ??= {})[away.id] = 1;
    const o = backToRealm(c, R.id);
    expect(o?.say).toContain('Service to ' + R.name + ' counts only in ' + R.name);
  });
});

describe('version 47: rank changes what you can do: judging a quarrel (#225)', () => {
  it('someone of rank in a town of their realm is asked once a day to settle a quarrel, and judging is a need met', async () => {
    const { JUDGE_V } = await import('../systems/destiny.js');
    const { honourOf } = await import('../systems/honours.js');
    const { deedsOf } = await import('../engine/rumours.js');
    const { realMsFor } = await import('../engine/clock.js');
    expect(JUDGE_V).toBe(47);
    for (let s = 0; s < 12; s++) {
      const { game, clock } = newGame('d47-judge-' + s, { startInTown: true });
      play(game, ['look', 'hints off']);
      const c = ctx(game), [x, y] = c.pos(), R = c.world.society.realmOf(...c.world.regionCoords(x, y));
      if (R.v < 5 || !honourOf(c, R)) continue;
      if (c.phase() === 'night') clock.advance(realMsFor(10 * 60));
      (c.player as { honours?: Record<string, number> }).honours = { [R.id]: 1 };
      const r = play(game, ['judge']).join('\n');
      if (/Nobody here brings you a quarrel/.test(r)) continue;
      const side = /judge for ([a-z]+)/.exec(r)?.[1];
      expect(side).toBeTruthy();
      const done = play(game, ['judge for ' + side]).join('\n');
      // (from the content round's step 5 the verdict is the case's own, for either side)
      expect(done).toMatch(/\bYou\b/);
      expect(deedsOf(c).some((d) => d.act === 'finish-need' && (d as { form?: string }).form === 'judge')).toBe(true);
      expect(play(game, ['judge']).join('\n')).toMatch(/today already/);
      return;
    }
    throw new Error('no town with a quarrel found');
  });
});

describe('version 47 (#222): setbacks drawn from the world', () => {
  it('an outbreak where you stand raises food and cures, and is told once to whoever aims at wealth', async () => {
    const { SETBACK_V, SICK_PRICE, SETBACK_GAP } = await import('../systems/destiny.js');
    const { priceHooks } = await import('../engine/economy.js');
    const { realMsFor } = await import('../engine/clock.js');
    expect(SETBACK_V).toBe(47);
    const { game, clock } = newGame('d47-setback');
    play(game, ['look', 'hints off', 'destiny wealth']);
    const c = ctx(game);
    if (c.version < SETBACK_V) return;
    const [x, y] = c.pos(), [rx, ry] = c.world.regionCoords(x, y);
    let d = 0;
    for (; d < 400 && !c.chronicle.epidemicsAt(rx, ry, worldDay(c.clock.now())).length; d++) clock.advance(realMsFor(1440));
    expect(d).toBeLessThan(400);
    const food = c.registry.all<{ id: string; tags?: string[] }>('kinds').find((k) => (k.tags ?? []).includes('food'))!;
    expect(priceHooks.reduce((m, h) => m * h(c, food as never), 1)).toBeGreaterThanOrEqual(SICK_PRICE);
    c.player.turn = SETBACK_GAP * 2;
    let heard = '';
    for (let i = 0; i < 6 && !/has come to/.test(heard); i++) heard = play(game, ['wait']).join('\n');
    expect(heard).toMatch(/has come to .+ food and cures cost more/);
    const again = [0, 1, 2, 3, 4, 5].map(() => play(game, ['wait']).join('\n')).join('\n');
    expect(again).not.toMatch(/has come to/);
  });
});

describe('version 47 (#212): the price of a house is kept for it', () => {
  it('a wealth destiny with no home yet keeps a house\'s price from buy taps; others keep nothing', async () => {
    const { keepCoin, KEEP_COIN_V } = await import('../systems/town.js');
    expect(KEEP_COIN_V).toBe(47);
    const { game } = newGame('d47-keep');
    play(game, ['look', 'hints off']);
    const c = ctx(game);
    if (c.version < KEEP_COIN_V) return;
    expect(keepCoin(c)).toBe(0);
    play(game, ['destiny wealth']);
    expect(keepCoin(c)).toBe(120);
    play(game, ['destiny renown']);
    expect(keepCoin(c)).toBe(0);
  });
});
