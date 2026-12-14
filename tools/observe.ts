/**
 * Observing a place exactly as a player first saw it: the base generation of
 * one room at a given generator version, with no deltas. Snapshot and golden
 * tests record this; engine-only, so it also runs in browsers.
 */
import { createGame, newSave, manualClock, hashValue, renderScene, artKit, WORLD_EPOCH_MS, type Registry, type System } from '../engine/index.js';

/** Noon on day 0, so lighting is the same in every observation. */
export const OBSERVE_CLOCK_MS = WORLD_EPOCH_MS + 30 * 60 * 1000;

export interface Observation {
  seed: string; key: string; v: number;
  region: string; biome: string; site: string | null; setpiece: string | null;
  lines: string[];
  objs: { id: string; kind: string; name: string }[];
  actor: string | null;
  exits: Record<string, string>;
  pixels: string;
}

export function observe(registry: Registry, systems: System[], seed: string, key: string, v: number): Observation {
  const [x, y, z] = key.split(',').map(Number) as [number, number, number];
  const save = newSave(seed, 'observer');
  save.player.pos = [x, y, z];
  save.player.woke = true;
  const g = createGame(save, { registry, systems, fixedVersion: v, clock: manualClock(OBSERVE_CLOCK_MS) });
  const rm = g.world.room(x, y, z);
  const lines = g.ctx.describe(true).map((l) => l.t + ': ' + l.s);
  const sc = g.scene();
  const buf = renderScene(sc, artKit(registry));
  let ph = 0x811c9dc5;
  for (let i = 0; i < buf.length; i++) ph = Math.imul(ph ^ (buf[i]! & 0xff), 0x01000193) >>> 0;
  const exits: Record<string, string> = {};
  for (const [d, e] of Object.entries(g.world.exits(x, y, z))) exits[d] = e.to ? e.to.join(',') : 'blocked: ' + e.blocked;
  return {
    seed, key, v,
    region: g.world.regionOf(x, y).name, biome: rm.biome, site: rm.site?.id ?? null, setpiece: rm.setpiece,
    lines,
    objs: g.ctx.roomThings(key).map((o) => ({ id: o.id, kind: o.kind, name: o.name })),
    actor: rm.actor ? rm.actor.name + ' (' + rm.actor.role + ', ' + rm.actor.trait + ')' : null,
    exits,
    pixels: ph.toString(16).padStart(8, '0'),
  };
}

/** One hash for an observation, for golden files. */
export function observationHash(o: Observation): string {
  return hashValue(o);
}
