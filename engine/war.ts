/**
 * Wars and diplomacy (stage 6, realms drawn at version 6 on both sides).
 *
 * The chronicle already says who is at war each year (relations fall to -3).
 * This adds what happens at the front, all in closed form:
 *
 * - The **front** is the edge of each realm's block of regions that faces the
 *   enemy. Every BATTLE_DAYS a coarse battle is fought there; who wins is a draw
 *   on the war's own stream, leaning to the realm in better fortune and to the
 *   side more players fought for that battle (`help:<battle>:<player>` set on
 *   the war's record, one a player per battle).
 * - When a war ends (the next year is not at war), a **treaty** settles it: the
 *   side that won more battles that year takes one region of the loser's front.
 *   A region answers to the realm that took it in the latest treaty that touched
 *   it; until then, to the realm whose block it lies in.
 *
 * Everything here is a function of the seed, the day and the help deltas, so a
 * world nobody watched has fought the same wars as one somebody did. The first
 * time a player reads a treaty it is also written down (`treaty:<pair>:<year>`),
 * so the record of borders survives any later change to how wars are fought.
 */
import type { GameContext } from './game.js';
import type { Realm } from './society.js';
import { REALM_SIZE } from './society.js';
import { YEAR_DAYS } from './chronicle.js';
import { draw } from './streams.js';

export const WAR_V = 6;
/** Days between battles at a front. */
export const BATTLE_DAYS = 4;
/** How many years back treaties are read when working out who holds a region. */
export const TREATY_YEARS = 12;

const yearOf = (day: number) => Math.floor(day / YEAR_DAYS);
export const pairOf = (a: Realm, b: Realm) => (a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id);
export const warId = (a: Realm, b: Realm) => 'war:' + pairOf(a, b);
const both6 = (a: Realm, b: Realm) => a.v >= WAR_V && b.v >= WAR_V;

/** Whether two realms are at war in a year. */
export function atWar(c: GameContext, a: Realm, b: Realm, year: number): boolean {
  return both6(a, b) && c.chronicle.relation(a.faction, b.faction, year) <= -3 && Math.abs(a.bx - b.bx) + Math.abs(a.by - b.by) === 1;
}
/** Realms at war with this one today (version 6 realms only). */
export function warsNow(c: GameContext, R: Realm, day: number): Realm[] {
  if (R.v < WAR_V) return [];
  return c.chronicle.warsOf(R, day).filter((o) => o.v >= WAR_V);
}

/** The regions of R's block on the side that faces O, in order along the edge. */
export function frontOf(R: Realm, O: Realm): [number, number][] {
  const dx = O.bx - R.bx, dy = O.by - R.by, x0 = R.bx * REALM_SIZE, y0 = R.by * REALM_SIZE, out: [number, number][] = [];
  for (let i = 0; i < REALM_SIZE; i++) {
    if (dx) out.push([dx > 0 ? x0 + REALM_SIZE - 1 : x0, y0 + i]);
    else out.push([x0 + i, dy > 0 ? y0 + REALM_SIZE - 1 : y0]);
  }
  return out;
}

/** How many players fought for each side in one battle. */
export function helpIn(c: GameContext, a: Realm, b: Realm, battle: number): Record<string, number> {
  const out: Record<string, number> = {}, pre = 'help:' + battle + ':';
  for (const [k, v] of c.store.propsOf(warId(a, b))) if (k.startsWith(pre) && typeof v === 'string') out[v] = (out[v] ?? 0) + 1;
  return out;
}

/**
 * What later systems add to the first realm's chance in a battle (armies, v12). Each hook must be a pure function of
 * the seed, the realms and the battle, so every reader gets the same winner.
 */
export const battleHooks: ((c: GameContext, A: Realm, B: Realm, battle: number) => number)[] = [];

/** Who won one battle between two realms (the battle numbered from day 0). */
export function battleWinner(c: GameContext, a: Realm, b: Realm, battle: number): Realm {
  const [A, B] = a.id < b.id ? [a, b] : [b, a];
  const day = battle * BATTLE_DAYS, h = helpIn(c, A, B, battle);
  const p = Math.max(0.1, Math.min(0.9, 0.5 + 0.5 * (c.chronicle.fortune(A, day) - c.chronicle.fortune(B, day)) + 0.1 * ((h[A.id] ?? 0) - (h[B.id] ?? 0)) + battleHooks.reduce((n, f) => n + f(c, A, B, battle), 0)));
  return draw(c.world.S, 'war', pairOf(A, B), 'battle:' + battle) < p ? A : B;
}

/** The battles of a war in one year up to a day, and how many each side won. */
export function tally(c: GameContext, a: Realm, b: Realm, year: number, upTo = (year + 1) * YEAR_DAYS): { battles: number; won: Record<string, number> } {
  const first = Math.ceil(year * YEAR_DAYS / BATTLE_DAYS), last = Math.floor((Math.min(upTo, (year + 1) * YEAR_DAYS) - 1) / BATTLE_DAYS);
  const won: Record<string, number> = { [a.id]: 0, [b.id]: 0 };
  let battles = 0;
  for (let n = first; n <= last; n++) { won[battleWinner(c, a, b, n).id]!++; battles++; }
  return { battles, won };
}

export interface Treaty { year: number; winner: string; loser: string; ceded: [number, number] | null }

/** The treaty that ended a war in `year`, if the war ended then (the next year is peace). Draws, nobody gains. */
export function treatyOf(c: GameContext, a: Realm, b: Realm, year: number): Treaty | null {
  if (!atWar(c, a, b, year) || atWar(c, a, b, year + 1)) return null;
  const t = tally(c, a, b, year);
  const wa = t.won[a.id]!, wb = t.won[b.id]!;
  if (wa === wb) return { year, winner: a.id, loser: b.id, ceded: null };
  const [W, L] = wa > wb ? [a, b] : [b, a];
  const front = frontOf(L, W);
  const i = Math.floor(draw(c.world.S, 'war', pairOf(a, b), 'ceded:' + year) * front.length);
  return { year, winner: W.id, loser: L.id, ceded: front[i]! };
}

/** The realm a region answers to on a day: its own, unless a treaty gave it away. */
export function holderOf(c: GameContext, rx: number, ry: number, day: number): Realm {
  const R = c.world.society.realmOf(rx, ry);
  if (R.v < WAR_V || c.version < WAR_V) return R;
  const lx = rx - R.bx * REALM_SIZE, ly = ry - R.by * REALM_SIZE;
  const sides: [number, number][] = [];
  if (lx === 0) sides.push([-1, 0]);
  if (lx === REALM_SIZE - 1) sides.push([1, 0]);
  if (ly === 0) sides.push([0, -1]);
  if (ly === REALM_SIZE - 1) sides.push([0, 1]);
  if (!sides.length) return R;
  const now = yearOf(day);
  for (let y = now - 1; y >= Math.max(0, now - TREATY_YEARS); y--) {
    for (const [dx, dy] of sides) {
      const O = c.world.society.realmAt(R.bx + dx, R.by + dy);
      const T = treatyOf(c, R, O, y);
      if (!T || !T.ceded || T.ceded[0] !== rx || T.ceded[1] !== ry) continue;
      return T.winner === O.id ? O : R;
    }
  }
  return R;
}
