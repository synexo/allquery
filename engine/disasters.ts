/**
 * Disasters (stage 5): rare events scheduled from the seed. Each realm drawn
 * at version 5 or later may suffer one disaster a season, drawn on its own
 * stream ('disaster'): an eruption, a meteor fall, a flood, a fleet arriving,
 * picked to suit the realm's genre (packs/disasters). It strikes one region of
 * the realm and reaches `radius` regions around it for `days` world days.
 *
 * Like the chronicle, a disaster is a closed-form function of the seed and the
 * day, so nobody has to be watching for it to happen, and the same day gives
 * the same disaster to everyone. What it leaves at the place it struck is
 * saved when someone first finds it (spawns from 'faucet:disaster'). Older
 * realms (drawn at version 4) never have disasters, so places already seen keep
 * their past.
 */
import type { World } from './world.js';
import type { Registry, Entry, Resolved } from './packs.js';
import type { Realm } from './society.js';
import { SEASON_DAYS } from './calendar.js';
import { REALM_SIZE } from './society.js';
import { draw, int, pickWeighted, stream } from './streams.js';

export interface DisasterDef extends Entry {
  word: string; radius: number; days: number;
  /** What a traveller within reach notices ({dir} is the way to where it struck). */
  line: string;
  /** What the place it struck looks like. */
  impact: string;
  /** Kinds left at the place it struck. */
  aftermath: string[];
  /** The overlay part drawn on scenes within reach while it lasts. */
  mark: string;
  priceMult?: number;
  genres?: string[];
  /** What it does to crops within reach while it lasts: ruin them, or water them. */
  crops?: 'ruin' | 'water';
}

export interface Disaster {
  /** Stable id: realm and season ('3,-1:s12'). */
  id: string;
  def: Resolved<DisasterDef>;
  realm: Realm;
  /** The region it struck, and the room (a settlement's square, else the region's middle). */
  origin: [number, number];
  impact: [number, number, number];
  start: number; until: number;
}

/** The chance a realm has a disaster in a season. */
export const DISASTER_CHANCE = 0.3;

export function createDisasters(W: World, reg: Registry) {
  const N = 16;
  const memo = new Map<string, Disaster | null>();

  /** The disaster a realm suffers in a season, if any. */
  function ofSeason(R: Realm, n: number): Disaster | null {
    const key = R.id + ':s' + n;
    if (memo.has(key)) return memo.get(key)!;
    let out: Disaster | null = null;
    if (R.v >= 5 && draw(W.S, 'disaster', R.id, 'season:' + n) < DISASTER_CHANCE) {
      const defs = reg.at<DisasterDef>('disasters', R.v).filter((d) => !d.genres || d.genres.includes(R.genre));
      if (defs.length) {
        const r = stream(W.S, 'disaster', key, 'which');
        const def = pickWeighted(r, defs.map((d) => ({ d, weight: 1 }))).d;
        const ox = R.bx * REALM_SIZE + int(r, 0, REALM_SIZE - 1), oy = R.by * REALM_SIZE + int(r, 0, REALM_SIZE - 1);
        const start = n * SEASON_DAYS + int(r, 0, Math.max(0, SEASON_DAYS - def.days));
        out = { id: key, def, realm: R, origin: [ox, oy], impact: impactOf(ox, oy), start, until: start + def.days };
      }
    }
    memo.set(key, out);
    if (memo.size > 4096) memo.delete(memo.keys().next().value!);
    return out;
  }

  /** Where a disaster lands in a region: the settlement's square, else the first room on a spiral from the middle. */
  function impactOf(rx: number, ry: number): [number, number, number] {
    const s = W.places.settlement(rx, ry);
    if (s) return [s.x, s.y, 0];
    const cx = rx * N + 8, cy = ry * N + 8;
    for (let rad = 0; rad < 8; rad++) for (let dx = -rad; dx <= rad; dx++) for (let dy = -rad; dy <= rad; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
      if (W.room(cx + dx, cy + dy, 0).exists) return [cx + dx, cy + dy, 0];
    }
    return [cx, cy, 0];
  }

  /** Disasters that reach a region on a world day (under way), nearest first. */
  function at(rx: number, ry: number, day: number): Disaster[] {
    const n = Math.floor(day / SEASON_DAYS), out: Disaster[] = [];
    const realms = new Map<string, Realm>();
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) { const R = W.society.realmOf(rx + dx, ry + dy); realms.set(R.id, R); }
    for (const R of [...realms.values()].sort((a, b) => (a.id < b.id ? -1 : 1))) {
      for (const k of [n, n - 1]) {
        const d = ofSeason(R, k);
        if (!d || day < d.start || day >= d.until) continue;
        if (Math.max(Math.abs(rx - d.origin[0]), Math.abs(ry - d.origin[1])) > d.def.radius) continue;
        out.push(d);
      }
    }
    return out.sort((a, b) => Math.max(Math.abs(rx - a.origin[0]), Math.abs(ry - a.origin[1])) - Math.max(Math.abs(rx - b.origin[0]), Math.abs(ry - b.origin[1])));
  }

  /** Disasters that struck a room on or before a day (their aftermath lies there). */
  function struck(x: number, y: number, day: number, back = 40): Disaster[] {
    const [rx, ry] = W.regionCoords(x, y), R = W.society.realmOf(rx, ry), n = Math.floor(day / SEASON_DAYS), out: Disaster[] = [];
    for (let k = n; k >= Math.max(0, n - back); k--) {
      const d = ofSeason(R, k);
      if (d && d.start <= day && d.impact[0] === x && d.impact[1] === y) out.push(d);
    }
    return out;
  }

  return { at, struck, ofSeason };
}

export type Disasters = ReturnType<typeof createDisasters>;
