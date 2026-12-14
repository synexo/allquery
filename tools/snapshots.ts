/**
 * Snapshot rooms: places reached by walking out from each seed's start, the
 * way a first player would. Their observations are recorded once per
 * generator version and must reproduce exactly forever after, with any new
 * pack loaded. Engine-only.
 */
import { createWorld, type Registry } from '../engine/index.js';

export const SNAPSHOT_SEEDS = ['allquery-1', 'lantern', 'moss', 'deep-winter', 'Ünïcode seed ✦'];
export const ROOMS_PER_SEED = 40;

/** Breadth-first walk from the start through real exits (any z). */
export function snapshotKeys(registry: Registry, seed: string, n = ROOMS_PER_SEED): string[] {
  const W = createWorld(seed, { registry, versionOf: () => 1 });
  const start = W.start().join(',');
  const seen = new Set([start]), queue = [start], out: string[] = [];
  while (queue.length && out.length < n) {
    const k = queue.shift()!;
    out.push(k);
    const [x, y, z] = k.split(',').map(Number) as [number, number, number];
    for (const e of Object.values(W.exits(x, y, z))) {
      if (!e.to) continue;
      const t = e.to.join(',');
      if (!seen.has(t)) { seen.add(t); queue.push(t); }
    }
  }
  return out;
}
