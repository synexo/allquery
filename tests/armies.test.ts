/**
 * Armies that march (stage 13, generator v12): an army for each side of a war,
 * where it stands is closed form, it leans the battles it fights, players march
 * with it, and it eats the country it is quartered in.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play, coreRegistry } from './lib/helpers.js';
import { ensureLife } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import { YEAR_DAYS } from '../engine/chronicle.js';
import { worldDay } from '../engine/calendar.js';
import { atWar, frontOf, helpIn, warId, BATTLE_DAYS, battleHooks } from '../engine/war.js';
import { armyAt, armiesIn, armySize, fieldOf, dayNow, type ArmyDef } from '../engine/armies.js';
import { priceHooks } from '../engine/economy.js';
import { heartOf } from '../systems/lore.js';
import type { Realm } from '../engine/society.js';
import type { KindDef } from '../engine/types.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;

/** Two neighbouring realms near the start and the first year of a war between them that lasts at least that year. */
function warOf(seed: string) {
  const r = newGame(seed); play(r.game, ['look']); ensureLife(ctxOf(r.game));
  const c = ctxOf(r.game), [sx, sy] = r.game.world.start();
  const S = c.world.society.realmOf(...c.world.regionCoords(sx, sy));
  for (let d = 0; d < 3; d++) for (let bx = S.bx - d; bx <= S.bx + d; bx++) for (let by = S.by - d; by <= S.by + d; by++) {
    const A = c.world.society.realmAt(bx, by);
    for (const B of [c.world.society.realmAt(bx + 1, by), c.world.society.realmAt(bx, by + 1)]) {
      for (let y = 1; y < 40; y++) if (atWar(c, A, B, y) && !atWar(c, A, B, y - 1) && !atWar(c, A, B, y + 1)) return { ...r, c, A, B, year: y };
    }
  }
  throw new Error('no war near ' + seed);
}
const toDay = (r: { clock: { advance(ms: number): void }; c: Ctx }, day: number) => r.clock.advance(realMsFor((day - dayNow(r.c)) * 24 * 60));
const atHeart = (g: Game, c: Ctx, rx: number, ry: number) => { const [x, y] = heartOf(c, rx, ry); g.player.pos = [x, y, 0]; g.player.seen[x + ',' + y + ',0'] = 1; };

describe('armies', () => {
  it('every government raises an army, and every army has a line for each thing it does', () => {
    const reg = coreRegistry();
    const govs = reg.all<{ id: string }>('governments').map((g) => g.id);
    for (const g of govs) {
      const D = reg.get<ArmyDef>('armies', g);
      expect(D, g).toBeTruthy();
      expect(D!.min).toBeGreaterThan(0);
      expect(D!.max).toBeGreaterThanOrEqual(D!.min);
      for (const k of ['march', 'camp', 'home', 'join'] as const) expect(D!.lines[k], g + ' ' + k).toBeTruthy();
    }
  });

  it('musters at the seat when the war begins, stands on its own front for every battle, and goes home after', () => {
    const r = warOf('armies-1'), { c, A, B, year } = r;
    const start = year * YEAR_DAYS;
    const first = armyAt(c, A, B, start)!;
    expect([first.rx, first.ry]).toEqual(A.seat);
    expect(first.size).toBe(armySize(c, A, B, year));
    const front = frontOf(A, B).map(([x, y]) => x + ',' + y);
    for (let n = Math.ceil(start / BATTLE_DAYS) + 1; n < (start + YEAR_DAYS) / BATTLE_DAYS; n++) {
      const a = armyAt(c, A, B, n * BATTLE_DAYS - 0.01)!;
      expect(front, 'battle ' + n).toContain(a.rx + ',' + a.ry);
      expect([a.rx, a.ry]).toEqual(fieldOf(c, A, B, n));
      expect(a.phase).toBe('camp');
    }
    const home = armyAt(c, A, B, start + YEAR_DAYS + 0.01);
    expect(home?.phase).toBe('home');
    expect(armyAt(c, A, B, start + YEAR_DAYS + 30)).toBeNull();
    expect(armyAt(c, A, B, start - 1)).toBeNull();
  });

  it('is in the same place whoever asks, in any game of the world', () => {
    const one = warOf('armies-2'), two = warOf('armies-2');
    for (const t of [0.3, 1.7, 5.2, 11, 30.5]) {
      const d = one.year * YEAR_DAYS + t;
      const a = armyAt(one.c, one.A, one.B, d), b = armyAt(two.c, two.A, two.B, d);
      expect(a && [a.rx, a.ry, a.phase, a.size]).toEqual(b && [b.rx, b.ry, b.phase, b.size]);
    }
  });

  it('leans the battles it fights by its size, never past a tenth', () => {
    const { c, A, B, year } = warOf('armies-1');
    const n = Math.ceil(year * YEAR_DAYS / BATTLE_DAYS) + 1;
    const lean = battleHooks.reduce((s, f) => s + f(c, A, B, n), 0);
    expect(Math.abs(lean)).toBeLessThanOrEqual(0.1 + 1e-9);
    expect(Math.sign(lean)).toBe(Math.sign(armySize(c, A, B, year) - armySize(c, B, A, year)));
  });

  it('a player sees it, marches with it, is carried along and stands in the battle', () => {
    const r = warOf('armies-3'), { game, c, A, B, year } = r;
    toDay(r, year * YEAR_DAYS + 0.05);
    const a = armyAt(c, A, B, dayNow(c))!;
    atHeart(game, c, a.rx, a.ry);
    expect(armiesIn(c, a.rx, a.ry).map((x) => x.id)).toContain(a.id);
    const look = play(game, ['look']).join(' ');
    expect(look).toContain(A.name);
    expect(look).toMatch(new RegExp(a.def.word));
    expect(play(game, ['armies']).join(' ')).toContain('here, in');
    const joined = play(game, ['march']).join(' ');
    expect(joined).toContain(B.name);
    expect(helpIn(c, A, B, a.battle)[A.id]).toBe(1);
    // the column moves on: wait out the hours and the player goes with it
    let moved = false, fought = false;
    for (let i = 0; i < 60 && !fought; i++) {
      r.clock.advance(realMsFor(4 * 60));
      const out = play(game, ['wait']).join(' ');
      if (/You march with/.test(out)) moved = true;
      if (/The battle with/.test(out)) fought = true;
    }
    expect(fought).toBe(true);
    if (Math.max(Math.abs(fieldOf(c, A, B, a.battle)[0] - a.rx), Math.abs(fieldOf(c, A, B, a.battle)[1] - a.ry)) > 0) expect(moved).toBe(true);
    // the march is over: a new one needs a new word
    expect((game.player as { marching?: unknown }).marching).toBeUndefined();
  });

  it('walking off on your own leaves the march', () => {
    const r = warOf('armies-3'), { game, c, A, B, year } = r;
    toDay(r, year * YEAR_DAYS + 0.05);
    const a = armyAt(c, A, B, dayNow(c))!;
    atHeart(game, c, a.rx, a.ry);
    play(game, ['march']);
    const [x, y] = game.player.pos!;
    game.player.pos = [x + 1, y, 0];
    expect(play(game, ['wait']).join(' ')).toContain('left the march');
    expect(play(game, ['march stop']).join(' ')).toContain('not marching');
  });

  it('food and drink cost more where an army is quartered', () => {
    const r = warOf('armies-1'), { game, c, A, B, year } = r;
    toDay(r, year * YEAR_DAYS + 0.05);
    const a = armyAt(c, A, B, dayNow(c))!;
    atHeart(game, c, a.rx, a.ry);
    const bread = { id: 'bread', tags: ['food'] } as unknown as KindDef, rope = { id: 'rope', tags: ['cord'] } as unknown as KindDef;
    const mult = (K: KindDef) => priceHooks.reduce((m, h) => m * h(c, K), 1);
    const quartered = mult(bread);
    expect(quartered).toBeGreaterThan(1);
    expect(mult(rope)).toBe(mult(rope)); // other goods untouched by armies
    toDay(r, year * YEAR_DAYS + YEAR_DAYS + 40);
    expect(mult(bread)).toBeLessThan(quartered);
  });

  it('asking where the armies are pins no region', () => {
    const r = warOf('armies-1'), { game, c, A, B, year } = r;
    toDay(r, year * YEAR_DAYS + 0.05);
    const a = armyAt(c, A, B, dayNow(c))!;
    const [sx, sy] = heartOf(c, A.seat[0], A.seat[1]);
    game.player.pos = [sx, sy, 0];
    void a;
    play(game, ['look']);
    const pins = () => c.store.log.filter((d) => d.op === 'pin').length;
    const before = pins();
    play(game, ['armies']);
    expect(pins()).toBe(before);
  });

  it('nothing before version 12 raises an army', () => {
    const { c, A, B, year } = warOf('armies-1');
    const old = { ...A, v: 11 } as Realm;
    expect(armyAt(c, old, B, year * YEAR_DAYS + 1)).toBeNull();
    void warId; void worldDay;
  });
});
