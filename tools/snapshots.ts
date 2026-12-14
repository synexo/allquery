/**
 * Snapshot rooms: places reached by walking out from each seed's start, the
 * way a first player would. Their observations are recorded once per
 * generator version and must reproduce exactly forever after, with any new
 * pack loaded. Engine-only.
 */
import { createWorld, createGame, newSave, manualClock, WORLD_EPOCH_MS, type Registry, type ShopDef } from '../engine/index.js';

export const SNAPSHOT_SEEDS = ['allquery-1', 'lantern', 'moss', 'deep-winter', 'Ünïcode seed ✦'];
export const ROOMS_PER_SEED = 40;

/**
 * Breadth-first walk from the start through real exits (any z). From version 2
 * on, the rarer things each version brings are added too (a settlement square
 * and a street, a road, a force, a borderland, a wandering person), found
 * nearest the start, so every feature a version adds is pinned by a snapshot.
 */
export function snapshotKeys(registry: Registry, seed: string, n = ROOMS_PER_SEED, v = 1): string[] {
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
  if (v >= 2) out.push(...featureKeys(registry, seed, v).filter((k) => !out.includes(k)));
  return out;
}

/** The nearest room to the start with each version 2 feature. */
function featureKeys(registry: Registry, seed: string, v: number): string[] {
  const W = createWorld(seed, { registry, versionOf: () => v });
  const [sx, sy] = W.start();
  const want: Record<string, (r: ReturnType<typeof W.room>) => boolean> = {
    square: (r) => !!r.settlement?.square,
    street: (r) => !!r.settlement && !r.settlement.square,
    road: (r) => !!r.road && !r.settlement,
    force: (r) => !!r.force,
    border: (r) => !!r.border && !r.settlement,
    person: (r) => !!r.actor?.person && !r.settlement,
    air: (r) => !!r.air,
  };
  // version 3 adds set pieces, shopkeepers, lairs and hazards (only from v3, so the v2 list never changes)
  if (v >= 3) {
    const g = createGame(newSave(seed, 'observer'), { registry, systems: [], fixedVersion: v, clock: manualClock(WORLD_EPOCH_MS) });
    const KEEPERS = new Set(registry.all<ShopDef>('shops').flatMap((s) => s.roles));
    want.setpiece = (r) => !!r.setpiece;
    want.keeper = (r) => !!r.actor?.person && KEEPERS.has(r.actor.person);
    want.lair = (r) => g.ctx.creatures.lairsAt(r.x, r.y, 0).length > 0;
    want.hazard = (r) => !!g.ctx.calendar.hazardAt(r.x, r.y, 0);
  }
  const found = new Map<string, string>();
  for (let d = 0; d <= (v >= 3 ? 160 : 96) && found.size < Object.keys(want).length; d++) {
    for (let x = sx - d; x <= sx + d; x++) for (const y of d ? [sy - d, sy + d] : [sy]) ring(x, y);
    for (let y = sy - d + 1; y <= sy + d - 1; y++) for (const x of [sx - d, sx + d]) ring(x, y);
  }
  function ring(x: number, y: number) {
    const r = W.room(x, y, 0);
    if (!r.exists) return;
    for (const [k, f] of Object.entries(want)) if (!found.has(k) && f(r)) found.set(k, x + ',' + y + ',0');
  }
  return [...found.values()];
}
