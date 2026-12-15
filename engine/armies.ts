/**
 * Armies that march (stage 13, generator v12), in closed form like the wars
 * they serve (engine/war.ts).
 *
 * When two realms drawn at version 12 or later are at war, each raises one army
 * (packs/armies, one entry per government). Its size is drawn once a year on the
 * `army` stream. It musters at its realm's seat on the first day of the war and
 * marches, a few regions a day, to the field of the next battle: a region on its
 * own front, drawn per battle. After each battle it marches on to the next field;
 * when peace comes it marches home and is gone. Where an army stands at any moment
 * is a pure function of the seed, the war and the time, so nobody needs to have
 * watched, and every shard and reader sees it in the same place.
 *
 * An army is a group actor, never a creature: nobody fights it, it remembers no
 * one and nothing it does reaches any other actor (the Nemesis rules). Its size
 * leans the battles it fights (`battleHooks` in engine/war.ts); players who march
 * with it count as help, the same as enlisting.
 */
import type { GameContext } from './game.js';
import type { Realm } from './society.js';
import type { Entry } from './packs.js';
import { REALM_SIZE } from './society.js';
import { YEAR_DAYS } from './chronicle.js';
import { worldMinutes } from './clock.js';
import { draw } from './streams.js';
import { atWar, frontOf, pairOf, BATTLE_DAYS, battleHooks, TREATY_YEARS } from './war.js';

export const ARMY_V = 12;

export interface ArmyDef extends Entry {
  id: string; word: string; soldiers: string; min: number; max: number;
  /** Regions marched in a world day. */
  speed: number;
  /** What a player sees at the heart of the region the army is in. */
  sight: string;
  /** What food and drink cost while it is quartered in a region (a multiplier). */
  quarter: number;
  lines: { march: string; camp: string; home: string; join: string };
}

export interface Army {
  /** `army:<realm>><enemy>`: one army a side for each war. */
  id: string; R: Realm; O: Realm; def: ArmyDef;
  /** In hundreds. */
  size: number;
  rx: number; ry: number;
  phase: 'march' | 'camp' | 'home';
  /** Where it is heading, in regions (null in camp). */
  to: [number, number] | null;
  /** The next battle it will fight (numbered from day 0), or -1 on the way home. */
  battle: number;
}

/** The day, with its fraction, from the clock. */
export const dayNow = (c: GameContext) => worldMinutes(c.clock.now()) / 1440;

const on = (c: GameContext, R: Realm, O: Realm) => c.version >= ARMY_V && R.v >= ARMY_V && O.v >= ARMY_V;

export function armyDef(c: GameContext, R: Realm): ArmyDef | null {
  return c.registry.get<ArmyDef>('armies', R.government.id) ?? null;
}

/** How many hundreds the army of R against O has this year. */
export function armySize(c: GameContext, R: Realm, O: Realm, year: number): number {
  const D = armyDef(c, R);
  if (!D) return 0;
  return D.min + Math.floor(draw(c.world.S, 'army', R.id + '>' + O.id, 'size:' + year) * (D.max - D.min + 1));
}

/** The region of R's front where R's army stands for one battle. */
export function fieldOf(c: GameContext, R: Realm, O: Realm, battle: number): [number, number] {
  const i = Math.floor(draw(c.world.S, 'army', pairOf(R, O), 'field:' + battle) * REALM_SIZE);
  return frontOf(R, O)[Math.min(REALM_SIZE - 1, i)]!;
}

/** The first year of the war going on in `year` (walking back at most TREATY_YEARS). */
function warBegan(c: GameContext, R: Realm, O: Realm, year: number): number {
  let y = year;
  while (y > 0 && year - y < TREATY_YEARS && atWar(c, R, O, y - 1)) y--;
  return y;
}

/** A step along a straight march from a to b, `k` regions in (stops at b). */
function along(a: [number, number], b: [number, number], k: number): [number, number] {
  const d = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
  if (k >= d) return b;
  return [a[0] + Math.round((b[0] - a[0]) * k / d), a[1] + Math.round((b[1] - a[1]) * k / d)];
}
const dist = (a: [number, number], b: [number, number]) => Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));

/** Where the army of R against O is at day `t` (with its fraction), or null if it is not raised. */
export function armyAt(c: GameContext, R: Realm, O: Realm, t: number): Army | null {
  if (!on(c, R, O)) return null;
  const D = armyDef(c, R);
  if (!D) return null;
  const year = Math.floor(t / YEAR_DAYS), seat: [number, number] = [R.seat[0], R.seat[1]];
  const base = { id: 'army:' + R.id + '>' + O.id, R, O, def: D };
  if (atWar(c, R, O, year)) {
    const muster = warBegan(c, R, O, year) * YEAR_DAYS;
    const next = Math.floor(t / BATTLE_DAYS) + 1, prevDay = (next - 1) * BATTLE_DAYS;
    const from = prevDay <= muster ? seat : fieldOf(c, R, O, next - 1), t0 = Math.max(muster, prevDay);
    const to = fieldOf(c, R, O, next), k = Math.floor((t - t0) * D.speed);
    const [rx, ry] = along(from, to, k), there = k >= dist(from, to);
    return { ...base, size: armySize(c, R, O, year), rx, ry, phase: there ? 'camp' : 'march', to: there ? null : to, battle: next };
  }
  if (year > 0 && atWar(c, R, O, year - 1)) {
    const last = Math.floor((year * YEAR_DAYS - 1) / BATTLE_DAYS), from = fieldOf(c, R, O, last);
    const k = Math.floor((t - year * YEAR_DAYS) * D.speed);
    if (k >= dist(from, seat)) return null;
    const [rx, ry] = along(from, seat, k);
    return { ...base, size: armySize(c, R, O, year - 1), rx, ry, phase: 'home', to: seat, battle: -1 };
  }
  return null;
}

/** Every army of the realm R raised at day `t`, against each realm it is or was just at war with. */
export function armiesOf(c: GameContext, R: Realm, t: number): Army[] {
  if (c.version < ARMY_V || R.v < ARMY_V) return [];
  const out: Army[] = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const O = c.world.society.realmAt(R.bx + dx, R.by + dy);
    const a = armyAt(c, R, O, t);
    if (a) out.push(a);
  }
  return out;
}

/** The armies in one region now (only the realm's own march inside its block). */
export function armiesIn(c: GameContext, rx: number, ry: number, t = dayNow(c)): Army[] {
  if (c.version < ARMY_V) return [];
  const R = c.world.society.realmOf(rx, ry);
  return armiesOf(c, R, t).filter((a) => a.rx === rx && a.ry === ry);
}

// an army's size leans the battles it fights: a tenth either way at most
battleHooks.push((c, A, B, battle) => {
  if (!on(c, A, B)) return 0;
  const year = Math.floor(battle * BATTLE_DAYS / YEAR_DAYS);
  const a = armySize(c, A, B, year), b = armySize(c, B, A, year);
  return a + b ? 0.2 * (a - b) / (a + b) : 0;
});
