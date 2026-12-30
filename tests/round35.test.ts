/**
 * Version 35 (destinies made possible): coin of every currency pays a price; one lesson a day from each teacher;
 * choosings every season and a royal wedding that crowns the heir at once (realms drawn at v35); death costs a fifth
 * of every purse and a tenth of practice; households (woo, marry, children, foundlings, an heir); made things and works
 * of art come out rough, plain, fine or a masterwork, and a masterwork on show has a name. Older games are unchanged.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { realMsFor } from '../engine/clock.js';
import { COIN_V, playerAccount, worthIn, EXCHANGE } from '../engine/economy.js';
import { CROWN_V } from '../engine/chronicle.js';
import { SEASON_DAYS } from '../engine/calendar.js';
import { DEATH_TOLL, die } from '../engine/life.js';
import { CHILD_DAYS, GROW_DAYS, HOUSEHOLD_V, WOO_DAYS } from '../systems/household.js';
import { MASTER_AT, MASTER_SKILL, QUALITY_V, qualityOf } from '../engine/quality.js';
import type { GameContext } from '../engine/game.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;
const DAY = realMsFor(1440);

/** A game standing with a person, in town. */
function withPerson(seed = 'allquery-1', fixedVersion?: number) {
  const { game, clock } = newGame(seed, { startInTown: true, ...(fixedVersion ? { fixedVersion } : {}) });
  const C = ctx(game);
  for (let i = 0; i < 200 && !C.actorHere()?.person; i++) {
    const r = game.command('look');
    const o = r.lines.filter((l) => (l as { opts?: string[] }).opts?.length) as { opts: string[] }[];
    game.command(o.length ? o[o.length - 1]!.opts[0]! : 'go north');
  }
  expect(C.actorHere()?.person).toBeTruthy();
  return { game, clock, C };
}

describe('version 35: destinies made possible', () => {
  it('gates every change at 35', () => {
    expect([COIN_V, CROWN_V, HOUSEHOLD_V, QUALITY_V]).toEqual([35, 35, 35, 35]);
  });

  it('counts every currency in a purse, foreign coin at the exchange rate', () => {
    const { game } = newGame('allquery-1');
    const C = ctx(game), acct = playerAccount(C.player.id);
    for (const [k, v] of Object.entries(C.store.purse(acct))) C.record({ op: 'pay', from: acct, to: 'sink:test', amount: v, cur: k });
    C.record({ op: 'pay', from: 'faucet:test', to: acct, amount: 30, cur: 'red' });
    C.record({ op: 'pay', from: 'faucet:test', to: acct, amount: 40, cur: 'blue' });
    expect(worthIn(C, acct, 'red')).toBe(30 + Math.floor(40 / EXCHANGE));
  });

  it('changes coin only when all of it can be made up, and never between players', async () => {
    const { pay } = await import('../engine/economy.js');
    const { game } = newGame('allquery-1');
    const C = ctx(game), acct = playerAccount(C.player.id);
    for (const [k, v] of Object.entries(C.store.purse(acct))) C.record({ op: 'pay', from: acct, to: 'sink:test', amount: v, cur: k });
    C.record({ op: 'pay', from: 'faucet:test', to: acct, amount: 20, cur: 'red' });
    C.record({ op: 'pay', from: 'faucet:test', to: acct, amount: 50, cur: 'blue' });
    expect(pay(C, acct, 'player:someone', 30, 'red')).toBe(false);
    expect(pay(C, acct, 'sink:test', 100, 'red')).toBe(false);
    expect(C.store.purse(acct)).toEqual({ red: 20, blue: 50 });
    expect(pay(C, acct, 'sink:test', 50, 'red')).toBe(true);
    // 30 red made up from blue: 38 blue (30 * 1.25, rounded up)
    expect(C.store.purse(acct)).toEqual({ blue: 12 });
  });

  it('a teacher gives one lesson a day', () => {
    const { game, clock, C } = withPerson('moss');
    const acct = playerAccount(C.player.id);
    C.record({ op: 'pay', from: 'faucet:test', to: acct, amount: 200, cur: 'coin' });
    const sk = /practice at ([a-z]+)/.exec(play(game, ['train']).join(' '))?.[1];
    expect(sk).toBeTruthy();
    expect(play(game, ['train ' + sk]).join(' ')).toMatch(/You practise/);
    expect(play(game, ['train ' + sk]).join(' ')).toMatch(/come back tomorrow/);
    clock.advance(DAY);
    expect(play(game, ['train ' + sk]).join(' ')).toMatch(/You practise/);
  });

  it('version 47 (#175): a lesson goes a third of the way to the next level, however high, and says how far', () => {
    const { game, clock, C } = withPerson('moss');
    expect(C.version).toBeGreaterThanOrEqual(47);
    C.record({ op: 'pay', from: 'faucet:test', to: playerAccount(C.player.id), amount: 500, cur: 'coin' });
    const sk = /practice at ([a-z]+)/.exec(play(game, ['train']).join(' '))?.[1];
    expect(sk).toBeTruthy();
    const id = C.registry.all<{ id: string; word: string }>('skills').find((k) => k.word.startsWith(sk!))!.id;
    (C.player.skills ??= {})[id] = 100;
    const first = play(game, ['train ' + sk]).join(' ');
    expect(first).toMatch(/more lessons? like this to|rises to/);
    let rose = /rises to/.test(first);
    for (let i = 0; i < 3 && !rose; i++) { clock.advance(DAY); rose = /rises to/.test(play(game, ['train ' + sk]).join(' ')); }
    expect(rose).toBe(true);
  });

  it('chosen rulers stand for a season in realms drawn at 35, and longer in older ones', () => {
    for (const fixedVersion of [34, 35]) {
      const { game } = newGame('allquery-1', { fixedVersion });
      const C = ctx(game);
      let seen = 0;
      for (let bx = -3; bx <= 3; bx++) for (let by = -3; by <= 3; by++) {
        const R = C.world.society.realmAt(bx, by);
        const a = C.chronicle.nextElection(R, 100);
        if (!a) continue;
        const b = C.chronicle.nextElection(R, a.day + 1)!;
        if (R.v >= 35) expect(b.day - a.day).toBe(SEASON_DAYS);
        else expect(b.day - a.day).toBeGreaterThanOrEqual(48);
        seen++;
      }
      expect(seen).toBeGreaterThan(0);
    }
  });

  it('a royal wedding crowns the heir that day, with the player beside them', () => {
    const { game } = newGame('allquery-1');
    const C = ctx(game);
    let done = false;
    for (let bx = -4; bx <= 4 && !done; bx++) for (let by = -4; by <= 4 && !done; by++) {
      const R = C.world.society.realmAt(bx, by);
      if (R.v < 35 || C.chronicle.nextElection(R, 0)) continue;
      const r0 = C.chronicle.rulerAt(R, 10);
      const day = Math.min(r0.to - 1, 11);
      if (day <= r0.from) continue;
      const store = { propsOf: (id: string): [string, unknown][] => id === 'throne:' + R.id ? [['wed:' + r0.n, { day, by: 'p1' }]] : [] };
      const before = C.chronicle.rulerAt(R, day - 1, store), after = C.chronicle.rulerAt(R, day, store);
      expect(before.n).toBe(r0.n);
      expect(after.n).toBe(r0.n + 1);
      expect(after.consort).toBe('p1');
      expect(after.from).toBe(day);
      done = true;
    }
    expect(done).toBe(true);
  });

  it('death takes a fifth of every purse and a tenth of practice, at 35 only', () => {
    for (const fixedVersion of [34, 35]) {
      const { game } = newGame('allquery-1', { fixedVersion });
      const C = ctx(game), acct = playerAccount(C.player.id);
      C.record({ op: 'pay', from: 'faucet:test', to: acct, amount: 100, cur: 'shells' });
      C.player.skills = { craft: 100 };
      die(C, 'of a test');
      expect(C.store.balance(acct, 'shells')).toBe(fixedVersion >= 35 ? 100 - Math.floor(100 * DEATH_TOLL) : 100);
      expect(C.player.skills.craft).toBe(fixedVersion >= 35 ? 90 : 100);
    }
  });

  it('woo for a few days, marry, have a child who comes of age, and name them heir; anyone meeting the spouse hears of it', () => {
    const { game, clock, C } = withPerson();
    const a = C.actorHere()!;
    expect(play(game, ['marry']).join(' ')).toMatch(/hardly know each other/);
    for (let d = 0; d < WOO_DAYS; d++) {
      expect(play(game, ['woo']).join(' ')).toMatch(new RegExp(a.name.split(' ')[0]!));
      expect(play(game, ['woo']).join(' ')).toMatch(/tomorrow/);
      clock.advance(DAY);
    }
    expect(play(game, ['marry']).join(' ')).toMatch(/says yes/);
    expect(C.store.prop(a.id, 'spouse')).toMatchObject({ pid: C.player.id });
    expect(play(game, ['marry']).join(' ')).toMatch(/married already/);
    let born = '';
    for (let d = 0; d <= CHILD_DAYS && !born; d++) { clock.advance(DAY); born = play(game, ['wait']).join(' '); if (!/have a child/.test(born)) born = ''; }
    expect(born).toMatch(/have a child/);
    expect(play(game, ['heir']).join(' ')).toMatch(/your heir/);
    expect(play(game, ['family']).join(' ')).toMatch(/Your heir is/);
    expect(play(game, ['look']).join(' ')).toMatch(/is married to you; (?:their|your) child/);
    let grown = '';
    for (let d = 0; d <= GROW_DAYS && !grown; d++) { clock.advance(DAY); const t = play(game, ['wait']).join(' '); if (/come of age/.test(t)) grown = t; }
    expect(grown).toMatch(/come of age/);
  });

  it('nobody can be wooed in an older game', () => {
    const { game } = withPerson('allquery-1', 34);
    expect(play(game, ['woo']).join(' ')).not.toMatch(/courted/);
  });

  it('quality is pure, needs skill for a masterwork, and grows with skill', () => {
    expect(qualityOf(7, 'x', 5)).toBe(qualityOf(7, 'x', 5));
    let masters = 0;
    for (let i = 0; i < 300; i++) { const q = qualityOf(7, 'k' + i, MASTER_SKILL - 1, 10); if (q === 3) masters++; }
    expect(masters).toBe(0);
    const share = (skill: number) => Array.from({ length: 600 }, (_, i) => qualityOf(9, 'w' + i, skill)).filter((q) => q === 3).length / 600;
    expect(share(5)).toBeGreaterThan(share(4));
    expect(share(6)).toBeGreaterThan(share(5));
    expect(MASTER_AT).toBe(9);
  });

  it('a masterwork made in a town square has a name, stays on show and is talked about', () => {
    // (at v50: from v51 a masterwork needs its plan, tests/masterwork51.test.ts)
    const { game, clock, C } = withPerson('allquery-1', 50);
    C.player.skills = { ...(C.player.skills ?? {}), craft: 4 * 49 };
    let got = '';
    for (let d = 0; d < 30 && !got; d++) {
      const t = play(game, ['compose a statue called The Long Road about the travellers']).join(' ');
      if (/masterwork/.test(t)) got = t;
      expect(play(game, ['compose a song about the rain']).join(' ')).toMatch(/today already|tomorrow/);
      clock.advance(DAY);
    }
    expect(got).toMatch(/they call it The Long Road/);
    expect(play(game, ['look']).join(' ')).toMatch(/masterwork stands here: a statue about the travellers, which people call The Long Road/);
    expect(C.store.toJSON().some((d) => d.op === 'deed' && (d as { act: string }).act === 'masterwork')).toBe(true);
  });
});
