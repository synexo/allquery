/**
 * Golden hashes: fixed addresses whose observations must hash identically in
 * Node, Chrome, Firefox and Safari, at every generator version they were
 * recorded for. Includes the four corners of the world (integer bounds).
 * Engine-only, so tests/golden/browser-entry.ts can run it in a browser.
 */
import { COORD_LIMIT, hashValue, type Registry, type System } from '../engine/index.js';
import { observe, observationHash } from './observe.js';

export const GOLDEN_SEEDS = ['allquery-1', 'lantern', 'Ünïcode seed ✦', '0'];
export const GOLDEN_KEYS = [
  '0,0,0', '1,0,0', '-7,3,0', '15,15,0', '16,16,0', '-16,-17,0', '100,-250,0', '0,0,-1', '3,-4,-1', '0,0,1',
  // the edges of the address range
  `${COORD_LIMIT},${COORD_LIMIT},0`, `${-COORD_LIMIT},${-COORD_LIMIT},0`, `${COORD_LIMIT},${-COORD_LIMIT},0`, `${-COORD_LIMIT},${COORD_LIMIT},0`,
  `${COORD_LIMIT - 1},5,-1`,
];

export function computeGolden(registry: Registry, systems: System[], v: number) {
  const entries: Record<string, string> = {};
  for (const seed of GOLDEN_SEEDS) for (const key of GOLDEN_KEYS) entries[seed + ' @ ' + key] = observationHash(observe(registry, systems, seed, key, v));
  return { v, all: hashValue(entries), entries };
}
