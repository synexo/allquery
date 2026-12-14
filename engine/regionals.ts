/**
 * Regional events (stage 5): rare big deeds change the world around them for a
 * while. A ruler slain throws the realm into uproar; a crowning brings bunting
 * and generous traders; a great beast's death opens the roads; a granted wish
 * leaves the air humming and people uneasy (packs/regionals).
 *
 * An event is a pure function of the deed log and the clock: it reaches each
 * region as the news of the deed does, and lasts its days from the deed. So it
 * changes places people have already seen through something that happened in
 * the world, never by redrawing them. Version 5 games only.
 */
import type { GameContext } from './game.js';
import type { Entry, Resolved } from './packs.js';
import { deedsOf, LOCAL_MIN, HOP_MIN, type DeedDelta } from './rumours.js';
import { realMsFor } from './clock.js';
import { REGION_SIZE } from './world.js';
import { worldDay } from './calendar.js';

export interface RegionalDef extends Entry {
  id: string;
  /** The deed that starts it, how far it reaches (regions) and how long it lasts (world days). */
  deed: string; radius: number; days: number;
  /** What a traveller notices. */
  line: string;
  /** Nobody keeps the law while it lasts: breaking it is not punished. */
  lawless?: boolean;
  /** Shop prices are multiplied by this while it lasts. */
  priceMult?: number;
  /** An overlay part drawn on scenes while it lasts. */
  mark?: string;
}

export interface Regional { def: Resolved<RegionalDef>; deed: DeedDelta; since: number; until: number }

const regionOfKey = (k: string): [number, number] => { const [x, y] = k.split(',').map(Number) as [number, number]; return [Math.floor(x / REGION_SIZE), Math.floor(y / REGION_SIZE)]; };

/** Regional events under way in a region now, oldest first. */
export function regionalsAt(c: GameContext, rx: number, ry: number, now = c.clock.now()): Regional[] {
  if (c.version < 5) return [];
  const defs = c.registry.all<RegionalDef>('regionals');
  if (!defs.length) return [];
  const out: Regional[] = [];
  for (const d of deedsOf(c)) {
    for (const def of defs) {
      if (def.deed !== d.act) continue;
      const [dx, dy] = regionOfKey(d.at);
      const hops = Math.max(Math.abs(rx - dx), Math.abs(ry - dy));
      if (hops > def.radius) continue;
      const since = d.t + realMsFor(LOCAL_MIN + hops * HOP_MIN), until = d.t + realMsFor(def.days * 24 * 60);
      if (now >= since && now < until) out.push({ def, deed: d, since, until });
    }
  }
  return out;
}

const hereRegion = (c: GameContext): [number, number] => { const [x, y] = c.pos(); return c.world.regionCoords(x, y); };
/** Whether the law goes unkept here now. */
export const lawlessHere = (c: GameContext): boolean => regionalsAt(c, ...hereRegion(c)).some((r) => r.def.lawless);
/** What regional events do to prices here now (1 when nothing is under way). */
export function priceMultHere(c: GameContext): number {
  let m = 1;
  for (const r of regionalsAt(c, ...hereRegion(c))) m *= r.def.priceMult ?? 1;
  // a disaster under way (engine/disasters.ts) makes everything dearer
  if (c.version >= 5 && c.pos()[2] === 0) for (const D of c.disasters.at(...hereRegion(c), worldDay(c.clock.now()))) m *= D.def.priceMult ?? 1;
  return m;
}
