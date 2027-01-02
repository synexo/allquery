/**
 * Creatures and danger by place (generator version 3).
 *
 * A creature lives in a lair: a room chosen on the creature's own stream
 * ('creature:<id>'), only where its biome, depth, genre and the place's danger
 * allow. Creatures nobody is watching are not simulated step by step: where an
 * individual is now is a function of the seed, its id and the world hour,
 * within its range of the lair. Only what players do to them is saved (a `set`
 * of hp, dead, gen), so a server's work follows the players.
 *
 * A lair whose creatures were all killed stays empty for `recovers` world
 * days, then a new generation lives there (ids carry the generation, so the
 * dead stay dead and the new ones are new).
 *
 * Danger is set by place, not by the player: distance from the start, depth,
 * hazards and the genre's harshness. The sanctuary around the start is always
 * danger 0, and no hostile creature lairs or roams there.
 */
import type { World } from './world.js';
import type { Registry, Resolved } from './packs.js';
import type { DeltaStore } from './deltas.js';
import type { Calendar } from './calendar.js';
import type { CreatureDef } from './types.js';
import { draw, int, stream } from './streams.js';
import { worldMinutes, realMsFor } from './clock.js';

export const ROAM_MAX = 3;
export const HOSTILE = new Set(['predator', 'territorial']);

export interface Creature {
  /** The individual's id: lair id, generation, index (e.g. 'cr@3,4,0:wolf~0.1'). */
  id: string;
  lair: string;
  def: Resolved<CreatureDef>;
  hp: number;
  /** Where it is now. */
  at: string;
}

/** From version 27, regions draw more gentle game (wary and curious creatures) on the `commons` stream. */
export const COMMONS_V = 27;
/** How many times a gentle creature's own chance the commons draw adds. */
export const COMMONS = 1.5;
/** From version 39 (round 14, Joseph: "increase encounters so there are more fights"), regions draw more creatures that
 * fight (predators and territorial ones) on the `wilds` stream, so a fight is a common part of a day out; the lairs
 * drawn above stay as they were. */
export const WILDS_V = 39;
/** The content round, step 7 (generator v51): creatures come in cousins. A creature with `like` is never drawn by its own
 *  chance; in a place drawn at v51 a lair of its like is, one time in as many cousins as fit the room and the like, one
 *  of them instead (the `kin:<like>` stream), so as many creatures live as before, of the same strength. */
export const KIN_V = 51;
/** How many times a fighting creature's own chance the wilds draw adds. */
export const WILDS = 6;

export function createCreatures(W: World, reg: Registry, store: DeltaStore, cal: Calendar) {
  const S = W.S;

  /** How dangerous a place is, 0 (safe) to 5 (deadly). */
  function dangerAt(x: number, y: number, z: number): number {
    const R = W.regionOf(x, y);
    if (R.v < 3 || W.lawAt(x, y) === 'sanctuary') return 0;
    const [sx, sy] = W.start();
    const [srx, sry] = W.regionCoords(sx, sy);
    const d = Math.max(Math.abs(R.rx - srx), Math.abs(R.ry - sry));
    let n = d <= 2 ? 1 : d <= 4 ? 2 : 3;
    if (z < 0) n += 1;
    const rm = W.room(x, y, z);
    if (rm.genre === 'post-apocalypse') n += 1;
    if (rm.settlement) n = Math.max(0, n - 2);
    else if (rm.road) n = Math.max(0, n - 1);
    const hz = cal.hazardAt(x, y, z);
    if (hz?.danger) n += hz.danger;
    return Math.min(5, n);
  }

  /**
   * Hungry predators (version 5 ecology): when people hunt out a predator's prey
   * near a settlement, the predator comes to the settlement's square for a while
   * (a `set` of 'eco:<predator>' on the region, written when the prey was killed).
   */
  function hungryAt(x: number, y: number, z: number): { id: string; def: Resolved<CreatureDef> }[] {
    if (z !== 0) return [];
    const R = W.regionOf(x, y);
    if (R.v < 5 || W.lawAt(x, y) === 'sanctuary') return [];
    const s = W.places.settlement(R.rx, R.ry);
    if (!s || s.x !== x || s.y !== y) return [];
    const out: { id: string; def: Resolved<CreatureDef> }[] = [];
    for (const [prop, until] of store.propsOf('region:' + R.rx + ',' + R.ry)) {
      if (!prop.startsWith('eco:') || typeof until !== 'number') continue;
      const def = reg.get<CreatureDef>('creatures', prop.slice(4));
      if (def) out.push({ id: 'cr@' + x + ',' + y + ',0:' + def.id + '!eco', def });
    }
    return out;
  }

  /** Lairs in one room (version 3 regions), each creature on its own stream. */
  // the lairs drawn in a room never change (they read only the seed, the room and its region's version),
  // so they are kept per room; hungry predators read the store and are looked at every time
  const drawn = new Map<string, { id: string; def: Resolved<CreatureDef> }[]>();
  function lairsAt(x: number, y: number, z: number): { id: string; def: Resolved<CreatureDef> }[] {
    const R = W.regionOf(x, y);
    if (R.v < 3) return [];
    if (R.v >= 5) { const h = hungryAt(x, y, z); if (h.length) return h; }
    const k = x + ',' + y + ',' + z + '@' + R.v;
    let got = drawn.get(k);
    if (!got) { got = drawnAt(x, y, z, R.v); if (drawn.size > 200000) drawn.clear(); drawn.set(k, got); }
    return got;
  }

  function drawnAt(x: number, y: number, z: number, v: number): { id: string; def: Resolved<CreatureDef> }[] {
    const got = drawnAt50(x, y, z, v);
    if (v < KIN_V || !got.length) return got;
    const rm = W.room(x, y, z), C = got[0]!.def, K = kinOf(C, rm.biome, rm.genre, rm.key, v);
    return K === C ? got : [{ id: 'cr@' + rm.key + ':' + K.id, def: K }];
  }
  /** Version 51: the creature that lives in a lair drawn for `C`: C itself, or one of its cousins that fits the room. */
  function kinOf(C: Resolved<CreatureDef>, biome: string, genre: string | undefined, key: string, v: number): Resolved<CreatureDef> {
    if (C.like) return C;
    const kin = reg.at<CreatureDef>('creatures', v).filter((K) => K.like === C.id && K.biomes.includes(biome) && (!K.genres || (genre !== undefined && K.genres.includes(genre))));
    if (!kin.length) return C;
    const i = int(stream(S, 'kin:' + C.id, key, 'kin'), 0, kin.length);
    return i === 0 ? C : kin[i - 1]!;
  }

  function drawnAt50(x: number, y: number, z: number, v: number): { id: string; def: Resolved<CreatureDef> }[] {
    const R = { v };
    const rm = W.room(x, y, z);
    if (!rm.exists || rm.settlement || (z === 0 && rm.site)) return [];
    // version 8: a dungeon's rooms hold only the lairs its level was drawn with
    if (rm.dungeon) {
      const dg = W.dungeons.at(x, y, z), id = dg?.L.lairs.get(x + ',' + y), C = id ? reg.get<CreatureDef>('creatures', id) : undefined;
      return C ? [{ id: 'cr@' + rm.key + ':' + C.id, def: C }] : [];
    }
    const key = rm.key, danger = dangerAt(x, y, z), safe = W.lawAt(x, y) === 'sanctuary';
    for (const C of reg.at<CreatureDef>('creatures', R.v)) {
      if (C.like || (C.z ?? 0) !== z || !C.biomes.includes(rm.biome)) continue;
      if (C.genres && !(rm.genre && C.genres.includes(rm.genre))) continue;
      if (C.danger > danger) continue;
      if (safe && HOSTILE.has(C.behaviour)) continue;
      if (draw(S, 'creature:' + C.id, key, 'lair') < C.chance) return [{ id: 'cr@' + key + ':' + C.id, def: C }];
    }
    // version 39: more of what fights, on a stream of its own (never in a sanctuary)
    if (R.v >= WILDS_V && !safe) for (const C of reg.at<CreatureDef>('creatures', R.v)) {
      if (C.like || !HOSTILE.has(C.behaviour) || (C.z ?? 0) !== z || !C.biomes.includes(rm.biome) || C.danger > danger) continue;
      if (C.genres && !(rm.genre && C.genres.includes(rm.genre))) continue;
      if (draw(S, 'wilds:' + C.id, key, 'lair') < C.chance * WILDS) return [{ id: 'cr@' + key + ':' + C.id, def: C }];
    }
    // version 27: gentle game (things that run or watch, never fight) is commoner, so there is something to hunt
    // within a walk of any town; drawn on a stream of its own, so the lairs above are untouched
    if (R.v >= COMMONS_V) for (const C of reg.at<CreatureDef>('creatures', R.v)) {
      if (C.like || C.behaviour !== 'wary' && C.behaviour !== 'curious') continue;
      if ((C.z ?? 0) !== z || !C.biomes.includes(rm.biome) || C.danger > danger) continue;
      if (C.genres && !(rm.genre && C.genres.includes(rm.genre))) continue;
      if (draw(S, 'commons:' + C.id, key, 'lair') < C.chance * COMMONS) return [{ id: 'cr@' + key + ':' + C.id, def: C }];
    }
    return [];
  }

  /** The living individuals of a lair now (the current generation, if it has come back). */
  function individuals(lairId: string, C: Resolved<CreatureDef>, now: number): string[] {
    const gen = (store.prop(lairId, 'gen') as number | undefined) ?? 0;
    const cleared = store.prop(lairId, 'cleared') as number | undefined;
    if (cleared !== undefined && now - cleared < realMsFor(C.recovers * 1440)) return [];
    // a region whose people asked for a cull stays clear of that creature for a while
    const [lx, ly] = lairId.slice(3).split(':')[0]!.split(',').map(Number) as [number, number];
    const [rx, ry] = W.regionCoords(lx, ly);
    const culled = store.prop('region:' + rx + ',' + ry, 'culled:' + C.id) as number | undefined;
    if (culled !== undefined && now < culled) return [];
    // hungry predators stay only while the prey is scarce
    if (lairId.endsWith('!eco')) { const until = store.prop('region:' + rx + ',' + ry, 'eco:' + C.id) as number | undefined; if (until === undefined || now >= until) return []; }
    const [lo, hi] = C.group ?? [1, 1];
    const n = int(stream(S, 'creature:' + C.id, lairId + '~' + gen, 'group'), lo, hi);
    const out: string[] = [];
    // a creature someone tamed (version 5) travels with them, not with its lair
    for (let i = 0; i < n; i++) { const id = lairId + '~' + gen + '.' + i; if (!store.prop(id, 'dead') && !store.prop(id, 'tamed')) out.push(id); }
    return out;
  }

  /** Where an individual is this world hour: within its range of the lair, never off passable ground, never into sanctuary if hostile. */
  function positionOf(id: string, lairKey: string, C: Resolved<CreatureDef>, now: number): string {
    const held = store.prop(id, 'held') as { at: string; until: number } | undefined;
    if (held && now < held.until) return held.at;
    if (!C.range) return lairKey;
    // dungeon dwellers keep to their own room (doors and stairs would otherwise mean nothing)
    if (lairKey.includes(',-') && W.room(...(lairKey.split(',').map(Number) as [number, number, number])).dungeon) return lairKey;
    const [x, y, z] = lairKey.split(',').map(Number) as [number, number, number];
    const h = Math.floor(worldMinutes(now) / 60);
    const r = stream(S, 'roam', id, 'h:' + h);
    const nx = x + int(r, -C.range, C.range), ny = y + int(r, -C.range, C.range);
    const t = W.room(nx, ny, z);
    if (!t.exists || t.settlement) return lairKey;
    if (HOSTILE.has(C.behaviour) && W.lawAt(nx, ny) === 'sanctuary') return lairKey;
    return nx + ',' + ny + ',' + z;
  }

  /** Living creatures in a room now. */
  function creaturesAt(x: number, y: number, z: number, now: number): Creature[] {
    const out: Creature[] = [];
    const here = x + ',' + y + ',' + z;
    if (W.regionOf(x, y).v < 3) return out;
    for (let dx = -ROAM_MAX; dx <= ROAM_MAX; dx++) for (let dy = -ROAM_MAX; dy <= ROAM_MAX; dy++) {
      const lx = x + dx, ly = y + dy;
      if (W.regionOf(lx, ly).v < 3) continue;
      for (const L of lairsAt(lx, ly, z)) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) > L.def.range) continue;
        for (const id of individuals(L.id, L.def, now)) {
          const at = positionOf(id, lx + ',' + ly + ',' + z, L.def, now);
          if (at !== here) continue;
          out.push({ id, lair: L.id, def: L.def, hp: (store.prop(id, 'hp') as number | undefined) ?? L.def.hp, at });
        }
      }
    }
    return out.sort((a, b) => (a.id < b.id ? -1 : 1));
  }

  return { dangerAt, lairsAt, individuals, positionOf, creaturesAt };
}

export type Creatures = ReturnType<typeof createCreatures>;
