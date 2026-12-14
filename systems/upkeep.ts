/**
 * Keeping a shared world tidy (stage 7, version 7): limits on how much one
 * player can change one region.
 *
 * A player may leave at most LITTER_LIMIT things lying on the ground in one
 * region. Things in a home, or put in a container, don't count. What lies
 * untouched decays after DECAY_DAYS (engine/shared.ts), so the limit frees up
 * by itself, and picking things up frees it at once.
 */
import type { System } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { DeltaStore, Delta } from '../engine/deltas.js';
import { dropHooks } from './core.js';

export const UPKEEP_V = 7;
/** Things one player may leave lying in one region. */
export const LITTER_LIMIT = 40;

const ROOM = /^(-?\d+),(-?\d+),(-?\d+)$/;
/** Per store: the last move of each thing, kept up to date as the log grows. */
const cache = new WeakMap<DeltaStore, { n: number; last: Map<string, Delta & { id: string; to: string }> }>();
function lastMoves(store: DeltaStore) {
  let c = cache.get(store);
  if (!c) cache.set(store, (c = { n: 0, last: new Map() }));
  for (; c.n < store.log.length; c.n++) { const d = store.log[c.n]!; if (d.op === 'move') c.last.set((d as Delta & { id: string }).id, d as Delta & { id: string; to: string }); }
  return c.last;
}

/** How many things this player has left lying on the ground in this region. */
export function litterHere(c: GameContext): number {
  const [rx, ry] = c.world.regionCoords(c.pos()[0], c.pos()[1]);
  let n = 0;
  for (const [id, d] of lastMoves(c.store)) {
    if (d.by !== c.player.id) continue;
    const m = ROOM.exec(d.to);
    if (!m || c.store.locationOf(id) !== d.to) continue;
    const [qx, qy] = c.world.regionCoords(Number(m[1]), Number(m[2]));
    if (qx === rx && qy === ry && !c.roomThings(d.to).some((o) => o.id.startsWith('build:') && c.store.prop(o.id, 'owner'))) n++;
  }
  return n;
}

dropHooks.push((c, o) => {
  if (c.version < UPKEEP_V || !c.peers) return null;
  if (c.roomThings(c.key()).some((t) => t.id.startsWith('build:') && c.store.prop(t.id, 'owner'))) return null;
  return litterHere(c) >= LITTER_LIMIT ? 'You have left enough lying around these parts. Keep the ' + o.name + ', or put it in a home or a box.' : null;
});

export const upkeepSystem: System = {
  id: 'upkeep',
  description: 'Limits on what one player can leave lying in one region of a shared world (stage 7).',
  actions: {},
};
