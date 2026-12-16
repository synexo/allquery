/**
 * Rarity tiers for places (stage 4).
 *
 * Most rooms are deliberately plain and a few per region are remarkable,
 * because contrast is what makes the remarkable ones register. A room's tier
 * comes from what is really there (a set piece, a lair, a site, a town square,
 * a force, a person), never from wording, so the map, the description and the
 * journal can all trust it. tests/rarity.test.ts holds the distribution to its
 * promise on several seeds.
 */
import type { World } from './world.js';
import type { Creatures } from './creatures.js';
import { WILDS_V } from './creatures.js';

export type Tier = 'plain' | 'notable' | 'remarkable' | 'wondrous';
export const TIERS: Tier[] = ['plain', 'notable', 'remarkable', 'wondrous'];

/** How remarkable one room is, from its facts. */
export function rarityScore(W: World, x: number, y: number, z: number, creatures?: Creatures): number {
  const rm = W.room(x, y, z);
  if (!rm.exists) return 0;
  let s = 0;
  if (rm.setpiece) s += 4;
  if (rm.site && z === 0) s += 2;
  if (rm.settlement?.square) s += 2;
  else if (rm.settlement) s += 0;
  if (rm.force) s += 2;
  if (rm.actor && !rm.settlement) s += 1;
  // version 39: creatures that fight are common in the wild, so an ordinary lair no longer sets a place apart
  const common = creatures && W.regionOf(x, y).v >= WILDS_V;
  if (creatures) for (const L of creatures.lairsAt(x, y, z)) s += L.def.boss ? 3 : common ? 0 : 1;
  return s;
}

export function tierOf(score: number): Tier {
  return score >= 4 ? 'wondrous' : score >= 2 ? 'remarkable' : score >= 1 ? 'notable' : 'plain';
}

export function rarityOf(W: World, x: number, y: number, z: number, creatures?: Creatures): Tier {
  return tierOf(rarityScore(W, x, y, z, creatures));
}

/** The line a v4 description adds for a remarkable or wondrous room. */
export function rarityLine(t: Tier): string | null {
  if (t === 'wondrous') return 'There is nowhere else like this for many miles.';
  if (t === 'remarkable') return 'This place stands out from the country around it.';
  return null;
}
