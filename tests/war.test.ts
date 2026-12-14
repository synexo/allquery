/**
 * Wars and diplomacy (stage 6): coarse battles at the front in closed form,
 * players weighing in on a side, treaties that move a border, and the record of
 * treaties written down when read.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { ensureLife } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import { YEAR_DAYS } from '../engine/chronicle.js';
import { worldDay } from '../engine/calendar.js';
import { REALM_SIZE, type Realm } from '../engine/society.js';
import { atWar, battleWinner, frontOf, holderOf, tally, treatyOf, warId, warsNow, BATTLE_DAYS } from '../engine/war.js';
import { frontHere } from '../systems/war.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;

/** A pair of neighbouring realms near the start and a year they end a war in with land changing hands. */
function warPair(seed: string) {
  const r = newGame(seed); play(r.game, ['look']); ensureLife(ctxOf(r.game));
  const c = ctxOf(r.game), [sx, sy] = r.game.world.start();
  const S = c.world.society.realmOf(...c.world.regionCoords(sx, sy));
  for (let d = 0; d < 4; d++) for (let bx = S.bx - d; bx <= S.bx + d; bx++) for (let by = S.by - d; by <= S.by + d; by++) {
    const A = c.world.society.realmAt(bx, by);
    for (const B of [c.world.society.realmAt(bx + 1, by), c.world.society.realmAt(bx, by + 1)]) {
      for (let y = 0; y < 40; y++) {
        const T = treatyOf(c, A, B, y);
        if (T?.ceded) return { ...r, c, A, B, year: y, T };
      }
    }
  }
  throw new Error('no war near ' + seed);
}
const toDay = (r: { clock: { advance(ms: number): void }; c: Ctx }, day: number) => r.clock.advance(realMsFor((day - worldDay(r.c.clock.now())) * 24 * 60 + 30));
const stand = (g: Game, rx: number, ry: number, c: Ctx) => {
  for (let i = 0; i < c.regionSize * c.regionSize; i++) {
    const x = rx * c.regionSize + (i % c.regionSize), y = ry * c.regionSize + Math.floor(i / c.regionSize);
    if (g.world.room(x, y, 0).exists) { g.player.pos = [x, y, 0]; g.player.seen[x + ',' + y + ',0'] = 1; return; }
  }
  throw new Error('no room in region');
};

describe('wars at the front', () => {
  it('a front is the edge of a realm facing its enemy, and the war\'s battles are a pure function', () => {
    const { c, A, B, year } = warPair('war-1');
    expect(atWar(c, A, B, year)).toBe(true);
    const f = frontOf(A, B);
    expect(f.length).toBe(REALM_SIZE);
    for (const [rx, ry] of f) {
      expect(c.world.society.realmOf(rx, ry).id).toBe(A.id);
      const dx = B.bx - A.bx, dy = B.by - A.by;
      expect(c.world.society.realmOf(rx + dx, ry + dy).id).toBe(B.id);
    }
    const t = tally(c, A, B, year);
    expect(t.won[A.id]! + t.won[B.id]!).toBe(t.battles);
    expect(t.battles).toBeGreaterThanOrEqual(Math.floor(YEAR_DAYS / BATTLE_DAYS) - 1);
    const n = Math.ceil(year * YEAR_DAYS / BATTLE_DAYS);
    expect(battleWinner(c, A, B, n).id).toBe(battleWinner(c, B, A, n).id);
  });

  it('the treaty that ends a war gives the winner a region of the loser\'s front, from then on', () => {
    const r = warPair('war-2');
    const { c, A, B, year, T } = r;
    const loser = T.loser === A.id ? A : B, winner = T.winner === A.id ? A : B;
    const [rx, ry] = T.ceded!;
    expect(frontOf(loser, winner).some(([x, y]) => x === rx && y === ry)).toBe(true);
    toDay(r, (year + 1) * YEAR_DAYS + 1);
    expect(holderOf(c, rx, ry, worldDay(c.clock.now())).id).toBe(winner.id);
    // the region says so, and reading the wars writes the treaty down once
    stand(r.game, rx, ry, c);
    expect(play(r.game, ['look']).join(' ')).toMatch(new RegExp('answers to ' + winner.name));
    play(r.game, ['war']); play(r.game, ['war']);
    const pair = warId(A, B).slice(4);
    const written = c.store.log.filter((d) => d.op === 'set' && (d as { id: string }).id === 'treaty:' + pair + ':' + year);
    expect(written.length).toBe(1);
  });

  it('players may give their name to the next battle once, and it weighs that battle', () => {
    const r = warPair('war-3');
    const { c, A, B, year } = r;
    toDay(r, year * YEAR_DAYS + 2);
    expect(warsNow(c, A, worldDay(c.clock.now())).some((o) => o.id === B.id)).toBe(true);
    const [rx, ry] = frontOf(A, B)[1]!;
    stand(r.game, rx, ry, c);
    expect(frontHere(c)?.O.id).toBe(B.id);
    expect(play(r.game, ['look']).join(' ')).toMatch(/front between/);
    expect(play(r.game, ['enlist']).join(' ')).toMatch(/next battle against/);
    expect(play(r.game, ['enlist']).join(' ')).toMatch(/already sworn/);
    const next = Math.floor(worldDay(c.clock.now()) / BATTLE_DAYS) + 1;
    expect(c.store.prop(warId(A, B), 'help:' + next + ':' + r.game.player.id)).toBe(A.id);
    expect(c.store.log.some((d) => d.op === 'deed' && (d as { act: string }).act === 'fight-war')).toBe(true);
  });

  it('away from the front there is nothing to join, and realms before version 6 fight no battles', () => {
    const r = warPair('war-4');
    expect(play(r.game, ['enlist']).join(' ')).toMatch(/no battle|no war/);
    const old = newGame('war-4', { fixedVersion: 5 }); play(old.game, ['look']);
    const c5 = ctxOf(old.game), R: Realm = c5.world.society.realmOf(...c5.world.regionCoords(old.game.world.start()[0], old.game.world.start()[1]));
    expect(warsNow(c5, R, 0)).toEqual([]);
  });
});
