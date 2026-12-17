/**
 * Banks, loans, tolls and black markets (stage 6): by each government's charter,
 * with money that only moves by pay deltas and debts that grow in closed form.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play, coreRegistry } from './lib/helpers.js';
import { ensureLife } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import { conservation } from '../engine/deltas.js';
import { playerAccount, worth } from '../engine/economy.js';
import { worldDay } from '../engine/calendar.js';
import { charterAt, contrabandOf, owedOn, loanOf, border, BANK_CAPITAL, LOAN_MAX, LOAN_WEEKS, FENCE_MULT, type CharterDef } from '../systems/finance.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const reg = coreRegistry();
let n = 0;
function give(g: Game, kind: string): string {
  const c = ctxOf(g), id = 'test:' + kind.replace(/\s/g, '-') + ':' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
  return id;
}
const purse = (g: Game, cur: string) => ctxOf(g).store.balance(playerAccount(g.player.id), cur);
const grant = (g: Game, amount: number, cur: string) => ctxOf(g).record({ op: 'pay', from: 'faucet:test', to: playerAccount(g.player.id), amount, cur, why: 'test' });

/** Stand in a town whose realm passes the test, searching outward from the start. */
function town(seed: string, ok: (C: CharterDef, c: Ctx, R: import('../engine/society.js').Realm) => boolean) {
  const r = newGame(seed); play(r.game, ['look']); ensureLife(ctxOf(r.game));
  const g = r.game, c = ctxOf(g), W = g.world, [sx, sy] = W.start();
  for (let d = 0; d < 400; d += 2) for (let dx = -d; dx <= d; dx += 2) for (const dy of [-d, d]) {
    const x = sx + dx, y = sy + dy;
    if (!W.places.settlementAt(x, y)) continue;
    const h = charterAt(c, x, y);
    if (!h || !ok(h.C, c, h.R)) continue;
    g.player.pos = [x, y, 0]; g.player.seen[x + ',' + y + ',0'] = 1;
    return { ...r, ...h, cur: h.R.currency };
  }
  throw new Error('no such town near ' + seed);
}

describe('charters in the packs', () => {
  it('every government has a charter, and its outlawed goods are real tags', () => {
    const tags = new Set(reg.all('tags').map((t) => t.id));
    const C = reg.all<CharterDef>('charters');
    for (const G of reg.all('governments')) expect(C.some((h) => h.government === G.id), G.id).toBe(true);
    for (const h of C) {
      for (const t of h.contraband) expect(tags.has(t), h.id + ' ' + t).toBe(true);
      expect(h.search).toBeGreaterThanOrEqual(0); expect(h.search).toBeLessThanOrEqual(1);
      expect(h.toll).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('banks', () => {
  it('savings go in and come out again, and nothing is made or lost', () => {
    const { game, cur, R } = town('fin-1', (C) => C.bank);
    grant(game, 30, cur);
    const before = purse(game, cur);
    expect(play(game, ['deposit 20']).join(' ')).toMatch(/holds 20/);
    expect(purse(game, cur)).toBe(before - 20);
    expect(play(game, ['account']).join(' ')).toMatch(new RegExp('bank of ' + R.name + ' holds 20'));
    expect(play(game, ['deposit 999']).join(' ')).toMatch(/haven't got/);
    play(game, ['withdraw']);
    expect(purse(game, cur)).toBe(before);
    expect(conservation(game.save().deltas).problems).toEqual([]);
  });

  it('a loan grows by simple interest each week, in closed form, and can be paid off', () => {
    const { game, clock, cur, C, R } = town('fin-2', (C) => C.bank && C.rate > 0);
    const c = ctxOf(game);
    const before = purse(game, cur);
    expect(play(game, ['borrow ' + (LOAN_MAX + 1)]).join(' ')).toMatch(/no one more/);
    expect(play(game, ['borrow 40']).join(' ')).toMatch(/You sign for 40/);
    expect(purse(game, cur)).toBe(before + 40);
    expect(c.store.balance('bank:' + R.id, cur)).toBe(BANK_CAPITAL - 40);
    clock.advance(realMsFor(14 * 24 * 60 + 10));
    const L = loanOf(c, R)!;
    const owed = owedOn(L, worldDay(c.clock.now()), C.rate);
    expect(owed).toBe(40 + Math.ceil(40 * C.rate * 2 / 100));
    expect(play(game, ['account']).join(' ')).toMatch(new RegExp('owe it ' + owed));
    grant(game, owed, cur);
    expect(play(game, ['repay']).join(' ')).toMatch(/pay off your loan/);
    expect(loanOf(c, R)).toBeNull();
    expect(c.store.balance('bank:' + R.id, cur)).toBe(BANK_CAPITAL - 40 + owed);
    expect(conservation(game.save().deltas).problems).toEqual([]);
  });

  it('a loan unpaid past its day is a default: news, and no more credit until it is paid', () => {
    const { game, clock } = town('fin-3', (C) => C.bank);
    const c = ctxOf(game);
    play(game, ['borrow 10']);
    clock.advance(realMsFor((LOAN_WEEKS * 7 + 2) * 24 * 60));
    expect(play(game, ['borrow 5']).join(' ')).toMatch(/long past due/);
    expect(c.store.log.some((d) => d.op === 'deed' && (d as { act: string }).act === 'default')).toBe(true);
  });

  it('a realm without a bank says so, and a game before version 6 has none', () => {
    const { game } = town('fin-4', (C) => !C.bank);
    expect(play(game, ['account']).join(' ')).toMatch(/keeps no bank/);
    const r = newGame('fin-4', { fixedVersion: 5 }); play(r.game, ['look']);
    expect(play(r.game, ['account']).join(' ')).not.toMatch(/holds|keeps no bank/);
  });
});

describe('black markets and tolls', () => {
  it('shops refuse outlawed goods, and a fence pays well over the odds for them', () => {
    const { game, R, C, cur } = town('fin-5', (C, c, R) => contrabandOf(c, R, C) === 'weapon');
    const c = ctxOf(game);
    expect(contrabandOf(c, R, C)).toBe('weapon');
    const k = give(game, 'spear');
    const o = c.thing(k)!;
    const before = purse(game, cur);
    const out = play(game, ['fence spear']).join(' ');
    expect(out).toMatch(/back room/);
    expect(purse(game, cur)).toBe(before + worth(c.registry, c.world.kindDef(o.kind), o.tags) * FENCE_MULT);
    expect(c.store.locationOf(k)).toBe('fence:' + R.id);
    expect(c.store.log.some((d) => d.op === 'deed' && (d as { act: string }).act === 'smuggle')).toBe(true);
    give(game, 'spear');
    expect(play(game, ['fence']).join(' ')).toMatch(/weapons? (is|are) outlawed/);
  });

  it('crossing into a realm on its roads takes the toll once a day, and guards may seize outlawed goods', () => {
    const { game, R, C, cur } = town('fin-6', (C) => C.toll > 0);
    const c = ctxOf(game);
    grant(game, 50, cur);
    const at = game.player.pos!;
    // a cell well outside this realm, as if we had just walked in from there
    const from: [number, number, number] = [at[0] - 4 * 4 * c.regionSize, at[1], 0];
    expect(c.world.society.realmOf(...c.world.regionCoords(from[0], from[1])).id).not.toBe(R.id);
    const before = purse(game, cur);
    expect(border(c, from).map((l) => l.s).join(' ')).toMatch(/toll/);
    expect(purse(game, cur)).toBe(before - C.toll);
    border(c, from);
    expect(purse(game, cur)).toBe(before - C.toll);
    expect(c.store.balance('sink:toll', cur)).toBe(C.toll);
    expect(conservation(game.save().deltas).problems).toEqual([]);
  });

  it('guards at the border sometimes search, and seize what the realm outlaws', () => {
    const { game, R, C } = town('fin-7', (C, c, R) => C.search > 0 && contrabandOf(c, R, C) === 'weapon');
    const c = ctxOf(game), at = game.player.pos!;
    const from: [number, number, number] = [at[0] - 4 * 4 * c.regionSize, at[1], 0];
    const k = give(game, 'spear');
    let seized = false;
    for (let t = 0; t < 200 && !seized; t++) { game.player.turn++; seized = border(c, from).some((l) => /search your pack/.test(l.s)); }
    expect(seized).toBe(true);
    expect(c.store.locationOf(k)).toBe('seized:' + R.id);
    void C;
  });
});
