/**
 * The world: pure generators over a seed. Every fact is
 *
 *     answer = generate(worldSeed, address, aspect)
 *
 * computed lazily, from the seed, the address and the parents' context only.
 * Nothing here is ever stored; results are memoised in a cache that can be
 * thrown away at any time. Player changes live in the delta store and are
 * applied on top by the game (see game.ts).
 *
 * Scales: world > region (16 x 16 rooms) > room (x, y, z) > object.
 *
 * Every random draw uses a named stream (streams.ts). The stream names below
 * are part of generator version 1 and are frozen: never add, remove or reorder
 * draws in an existing stream. New behaviour gets a new stream name and is
 * gated by version (`if (v >= N)`).
 */
import { mix } from './hash.js';
import { inBounds } from './coords.js';
import { fbm, clamp } from './noise.js';
import type { Registry, Resolved } from './packs.js';
import { stream, streamSeed, draw, pick, chance, int, pickWeighted, worldSeedOf } from './streams.js';
import type { Rng } from './hash.js';
import type { ActorDef, BiomeDef, KindDef, SetpieceDef, LatentDef, NameDef, PhraseDef, SiteDef, TraitDef } from './types.js';
import { cap, compass, distWord, fill } from './text.js';

export const REGION_SIZE = 16;
/** Regions around the start region that are always sanctuary. */
export const SANCTUARY_RADIUS = 1;

export interface WorldOptions {
  registry: Registry;
  /** Generator version for a region. The game pins a region the first time this is asked. */
  versionOf: (rx: number, ry: number) => number;
  /** Things the deltas created (by events or actions): their kind and the version they were made at. */
  spawned?: (id: string) => { kind: string; at: string; v: number } | undefined;
}

export interface Region {
  rx: number; ry: number; v: number;
  name: string; base: string;
  landmark: { x: number; y: number; def: Resolved<SiteDef> } | null;
}

export interface Actor {
  id: string; name: string; role: string; trait: string; cloak: number;
}

export interface Room {
  key: string; x: number; y: number; z: number; v: number;
  exists: boolean; biome: string; site: Resolved<SiteDef> | null;
  objs: { id: string; kind: string }[];
  actor: Actor | null;
  /** The set piece placed here, if any. */
  setpiece: string | null;
  line: string; more: string;
}

export interface Thing {
  id: string; kind: string; noun: string; adj: string; name: string; v: number;
  portable: boolean; container: boolean; alwaysOpen: boolean; readable: boolean;
  examine: string; tags: string[];
  contentKinds: string[]; contents: string[];
  text?: string;
}

export interface Exit { to?: [number, number, number]; blocked?: string }

/** Lost things that can lie in open country or caves (generator version 1). */
const V1_FINDS = ['note', 'coin', 'satchel', 'knife', 'lantern'];
const V1_CAVE_FINDS = ['note', 'lantern', 'key'];
const V1_START_BIOMES = ['meadow', 'woods', 'heath', 'hills'];

export type World = ReturnType<typeof createWorld>;

export function createWorld(seedText: string, opts: WorldOptions) {
  const S = worldSeedOf(seedText);
  const reg = opts.registry;
  const versionOf = opts.versionOf;
  const F = {
    elev: streamSeed(S, 'terrain', 'field', 'elevation'),
    elev2: streamSeed(S, 'terrain', 'field', 'elevation-detail'),
    moist: streamSeed(S, 'terrain', 'field', 'moisture'),
    temp: streamSeed(S, 'terrain', 'field', 'temperature'),
    cave: streamSeed(S, 'terrain', 'field', 'caves'),
  };

  const memo = new Map<string, unknown>();
  function cached<T>(k: string, fn: () => T): T {
    if (memo.has(k)) return memo.get(k) as T;
    const v = fn();
    if (memo.size > 50000) memo.clear();
    memo.set(k, v);
    return v;
  }

  const biomeDef = (id: string) => reg.require<BiomeDef>('biomes', id);
  const kindDef = (id: string) => reg.require<KindDef>('kinds', id);
  const phrases = (id: string) => reg.require<PhraseDef>('phrases', id).options;
  const regionCoords = (x: number, y: number): [number, number] => [Math.floor(x / REGION_SIZE), Math.floor(y / REGION_SIZE)];
  const versionAt = (x: number, y: number) => versionOf(...regionCoords(x, y));

  function nameFrom(grammar: string, r: Rng): string {
    const g = reg.require<NameDef>('names', grammar);
    let s = '';
    for (const part of g.parts) {
      if (Array.isArray(part)) s += pick(r, part);
      else if (chance(r, part.chance)) s += pick(r, part.options);
    }
    return cap(s);
  }

  // ---------- fields: continuous properties sampled at absolute coordinates ----------
  function fields(x: number, y: number) {
    return cached('f' + x + ',' + y, () => {
      const elev = fbm(F.elev, x / 22, y / 22) * 0.78 + fbm(F.elev2, x / 6, y / 6) * 0.22;
      const moist = fbm(F.moist, x / 18, y / 18);
      const temp = clamp(fbm(F.temp, x / 40, y / 40) - y * 0.003, 0, 1);
      return { elev, moist, temp };
    });
  }

  /** Terrain at a ground cell. Generator version 1 thresholds. */
  function biomeAt(x: number, y: number): string {
    return cached('b' + x + ',' + y, () => {
      versionAt(x, y); // observing terrain observes its region
      const { elev: e, moist: m, temp: t } = fields(x, y);
      if (e < 0.22) return 'lake';
      if (e < 0.27) return 'shore';
      if (e > 0.86) return 'peak';
      if (e > 0.74) return t < 0.4 ? 'snow' : 'crags';
      if (m > 0.66) return e < 0.42 ? 'marsh' : 'forest';
      if (m > 0.55) return 'woods';
      if (e > 0.6) return 'hills';
      if (m < 0.32) return t > 0.5 ? 'scrub' : 'heath';
      return 'meadow';
    });
  }
  const passable = (x: number, y: number) => biomeDef(biomeAt(x, y)).passable;

  // ---------- region scale ----------
  function region(rx: number, ry: number): Region {
    return cached('r' + rx + ',' + ry, () => {
      const v = versionOf(rx, ry);
      const id = rx + ',' + ry;
      const base = nameFrom('place', stream(S, 'region', id, 'name'));
      const cx = rx * REGION_SIZE + 8, cy = ry * REGION_SIZE + 8;
      const word = biomeDef(biomeAt(cx, cy)).regionWord;
      const landmarks = reg.at<SiteDef>('sites', v).filter((s) => s.scale === 'landmark');
      const pr = stream(S, 'region', id, 'landmark-position');
      const lx = rx * REGION_SIZE + int(pr, 2, 13), ly = ry * REGION_SIZE + int(pr, 2, 13);
      let lm: Region['landmark'] = null;
      for (let rad = 0; rad < 4 && !lm; rad++) {
        for (let dx = -rad; dx <= rad && !lm; dx++) for (let dy = -rad; dy <= rad && !lm; dy++) {
          const x = lx + dx, y = ly + dy, b = biomeAt(x, y);
          if (!biomeDef(b).passable) continue;
          const opts = landmarks.filter((L) => L.biomes.includes(b));
          if (opts.length) lm = { x, y, def: pick(stream(S, 'region', id, 'landmark-kind'), opts) };
        }
      }
      return { rx, ry, v, name: base + (word ? ' ' + word : ''), base, landmark: lm };
    });
  }
  const regionOf = (x: number, y: number) => region(...regionCoords(x, y));

  /** The site (landmark or minor feature) at a ground cell, if any. */
  function siteAt(x: number, y: number): Resolved<SiteDef> | null {
    return cached('s' + x + ',' + y, () => {
      const R = regionOf(x, y);
      if (R.landmark && R.landmark.x === x && R.landmark.y === y) return R.landmark.def;
      const b = biomeAt(x, y), key = x + ',' + y;
      for (const m of reg.at<SiteDef>('sites', R.v)) {
        if (m.scale !== 'minor' || !m.biomes.includes(b)) continue;
        if (draw(S, 'site', key, m.id) < (m.chance ?? 0)) return m;
      }
      return null;
    });
  }
  function caveExists(x: number, y: number): boolean {
    const s = siteAt(x, y);
    if (s && s.down) return true;
    return passable(x, y) && fbm(F.cave, x / 5, y / 5) > 0.7;
  }

  // ---------- room scale ----------
  function room(x: number, y: number, z: number): Room {
    const key = x + ',' + y + ',' + z;
    return cached('room' + key, () => {
      const v = versionAt(x, y);
      let biome: string, site: Resolved<SiteDef> | null = null, exists: boolean;
      if (z === 0) { biome = biomeAt(x, y); site = siteAt(x, y); exists = biomeDef(biome).passable; }
      else if (z < 0) { const above = siteAt(x, y); biome = above?.downBiome ?? 'cave'; exists = z === -1 && caveExists(x, y); }
      else { const below = siteAt(x, y); exists = z === 1 && !!below?.up; biome = below?.upBiome ?? 'canopy'; }
      const B = biomeDef(biome);
      const kinds: string[] = [];
      const extraIds: { id: string; kind: string }[] = [];
      let setpiece: Resolved<SetpieceDef> | null = null;
      if (exists) {
        if (site && z === 0) site.fixtures?.forEach((k) => kinds.push(k));
        const n = int(stream(S, 'room', key, 'object-count'), 0, z === 0 ? 3 : 2);
        const ro = stream(S, 'room', key, 'objects');
        for (let i = 0; i < n; i++) kinds.push(pick(ro, B.objects?.length ? B.objects : ['stone']));
        if (z === 0 && site) for (const ex of site.extras ?? []) if (draw(S, 'room', key, 'extra:' + ex.kind) < ex.chance) kinds.push(ex.kind);
        if (key === start().join(',')) kinds.push('note');
        if (z === 0 && !site) { const r = stream(S, 'room', key, 'find'); if (chance(r, 0.04)) kinds.push(pick(r, V1_FINDS)); }
        if (z === -1) { const r = stream(S, 'room', key, 'find'); if (chance(r, 0.15)) kinds.push(pick(r, V1_CAVE_FINDS)); }
        // kinds that place themselves, each on its own stream (packs add these freely)
        for (const k of reg.at<KindDef>('kinds', v)) {
          const sp = k.spawn;
          if (!sp || !sp.biomes.includes(biome) || (sp.z ?? 0) !== z) continue;
          if (draw(S, 'spawn', key, k.id) < sp.chance) extraIds.push({ id: key + '#' + k.id, kind: k.id });
        }
        // set pieces: rare authored rooms, each on its own stream, never on a site or the start
        if (!site && key !== start().join(',')) for (const sp of reg.at<SetpieceDef>('setpieces', v)) {
          if (!sp.biomes.includes(biome) || draw(S, 'setpiece:' + sp.id, key, 'place') >= sp.chance) continue;
          setpiece = sp;
          const r = stream(S, 'setpiece:' + sp.id, key, 'slots');
          for (const f of sp.fixtures ?? []) extraIds.push({ id: key + '#sp.' + sp.id + '.' + extraIds.length, kind: f });
          for (const slot of sp.slots ?? []) if (chance(r, slot.chance)) extraIds.push({ id: key + '#sp.' + sp.id + '.' + extraIds.length, kind: pick(r, slot.kinds) });
          break;
        }
      }
      let actor: Actor | null = null;
      if (exists && z === 0) {
        const p = draw(S, 'actor', key, 'present');
        const here = site ? p < (site.actorChance ?? 0) : p < 0.015;
        if (here) {
          const open = reg.at<ActorDef>('actors', v).filter((a) => a.where === 'open');
          const role = site ? (site.actorRole ?? 'hermit') : pickWeighted(stream(S, 'actor', key, 'role'), open).role;
          actor = {
            id: 'actor@' + key,
            name: nameFrom('person', stream(S, 'actor', key, 'name')),
            role,
            trait: pick(stream(S, 'actor', key, 'trait'), reg.at<TraitDef>('traits', v)).id,
            cloak: int(stream(S, 'actor', key, 'look'), 0, 5),
          };
        }
      }
      const rm = stream(S, 'room', key, 'more');
      return {
        key, x, y, z, v, exists, biome, site, actor, setpiece: setpiece ? setpiece.id : null,
        objs: kinds.map((k, i) => ({ id: key + '#' + i, kind: k })).concat(extraIds),
        line: setpiece ? setpiece.line : B.lines?.length ? pick(stream(S, 'room', key, 'line'), B.lines) : '',
        more: B.more?.length && chance(rm, 0.7) ? pick(rm, B.more) : '',
      };
    });
  }

  /** Edges own their own seed, so both rooms always agree about a path. */
  function edge(a: string, b: string): number {
    const k = a < b ? a + '|' + b : b + '|' + a;
    return Math.floor(draw(S, 'edge', k, 'passage') * 100);
  }

  const DIRS = () => reg.all<import('./types.js').DirectionDef>('directions');

  function exits(x: number, y: number, z: number): Record<string, Exit> {
    const here = room(x, y, z), out: Record<string, Exit> = {};
    if (!here.exists) return out;
    for (const d of DIRS()) {
      if (d.dz) {
        const t = room(x, y, z + d.dz);
        if (t.exists) out[d.id] = { to: [x, y, z + d.dz] };
        continue;
      }
      if (!inBounds(x + d.dx, y + d.dy, z)) { out[d.id] = { blocked: 'The edge of the world' }; continue; }
      const t = room(x + d.dx, y + d.dy, z);
      if (z === 0) {
        if (!t.exists) { out[d.id] = { blocked: biomeDef(t.biome).id === 'lake' ? 'Deep water' : 'A sheer rock face' }; continue; }
        const hb = biomeDef(here.biome), tb = biomeDef(t.biome);
        if (hb.thick && tb.thick && edge(here.key, t.key) < 12) {
          out[d.id] = { blocked: hb.blockedText ?? 'A wall of thorns' };
          continue;
        }
        out[d.id] = { to: [x + d.dx, y + d.dy, z] };
      } else if (z === -1 && t.exists && edge(here.key, t.key) >= 20) out[d.id] = { to: [x + d.dx, y + d.dy, z] };
    }
    return out;
  }

  // ---------- object scale: generated from its id, which encodes where it came from ----------
  function originOf(id: string): { key: string; x: number; y: number; z: number } {
    const root = id.split('/')[0]!;
    const sp = opts.spawned?.(root);
    const key = sp ? sp.at : root.split('#')[0]!;
    const [x, y, z] = key.split(',').map(Number) as [number, number, number];
    return { key, x, y, z };
  }

  function object(id: string): Thing | null {
    return cached('o' + id, () => {
      let kind: string | undefined;
      let v: number;
      const slash = id.lastIndexOf('/');
      const sp = opts.spawned?.(id);
      if (slash > 0) {
        const parent = object(id.slice(0, slash));
        if (!parent) return null;
        kind = parent.contentKinds[+id.slice(slash + 1)];
        v = parent.v;
      } else if (sp) {
        kind = sp.kind;
        v = sp.v;
      } else {
        const hash = id.indexOf('#');
        if (hash < 0) return null;
        const o = originOf(id), rm = room(o.x, o.y, o.z);
        kind = rm.objs.find((ob) => ob.id === id)?.kind;
        v = rm.v;
      }
      if (!kind) return null;
      const K = kindDef(kind);
      const adj = pick(stream(S, 'object', id, 'adjective'), K.adjectives);
      const t: Thing = {
        id, kind, noun: kind, adj, name: adj + ' ' + kind, v,
        portable: !!K.portable, container: !!K.container, alwaysOpen: !!K.container?.alwaysOpen, readable: !!K.writing,
        examine: pick(stream(S, 'object', id, 'examine'), K.examine), tags: K.tags ?? [],
        contentKinds: [], contents: [],
      };
      if (K.container) {
        const r = stream(S, 'object', id, 'contents');
        const n = int(r, K.container.min, K.container.max);
        for (let j = 0; j < n; j++) { t.contentKinds.push(pick(r, K.container.holds)); t.contents.push(id + '/' + j); }
      }
      if (K.writing) t.text = writing(id, K.writing, stream(S, 'object', id, 'writing'));
      return t;
    });
  }

  /** Writing refers to real places, so notes and carvings point somewhere true. */
  function writing(id: string, mode: string, r: Rng): string {
    if (mode === 'marks') {
      const marks = phrases('marks');
      return 'The marks show ' + pick(r, marks) + ', then ' + pick(r, marks) + ', then ' + pick(r, marks) + '.';
    }
    const { x, y, key } = originOf(id);
    const isStart = key === start().join(',');
    const R = regionOf(x, y), near: Region[] = [];
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
      const Q = region(R.rx + dx, R.ry + dy);
      if (Q.landmark && !(Q.landmark.x === x && Q.landmark.y === y)) near.push(Q);
    }
    const w = findWater(x, y, 14);
    const tpl: string[] = [];
    if (near.length) {
      const Q = pick(r, near), L = Q.landmark!, d = Math.max(Math.abs(L.x - x), Math.abs(L.y - y));
      tpl.push('"The ' + L.def.name + ' at ' + Q.name + ' lies ' + compass(L.x - x, L.y - y) + ', ' + distWord(d) + '. Go by day."');
      tpl.push('"If you are reading this, you woke here too. Make for the ' + L.def.name + ', ' + distWord(d) + ' to the ' + compass(L.x - x, L.y - y) + '."');
    }
    if (w) tpl.push('"Water to the ' + compass(w.x - x, w.y - y) + ', ' + distWord(w.d) + '. Do not drink from the black pools."');
    tpl.push('"' + fill(pick(r, phrases('note.lastwords')), { name: nameFrom('person', r) }) + '"');
    if (isStart && near.length > 1) return 'It reads: ' + tpl[1];
    return 'It reads: ' + pick(r, tpl);
  }

  // ---------- bounded searches ----------
  function findWater(x: number, y: number, max: number) {
    for (let rad = 0; rad <= max; rad++) for (let dx = -rad; dx <= rad; dx++) for (let dy = -rad; dy <= rad; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
      const b = biomeDef(biomeAt(x + dx, y + dy)), s = siteAt(x + dx, y + dy);
      if (b.water || s?.water) return { x: x + dx, y: y + dy, d: rad, what: s?.water ? s.name : b.label };
    }
    return null;
  }
  function findSite(x: number, y: number, word: string, rad: number) {
    const R = regionOf(x, y);
    let best: { x: number; y: number; d: number; name: string; region: string } | null = null;
    for (let dx = -rad; dx <= rad; dx++) for (let dy = -rad; dy <= rad; dy++) {
      const Q = region(R.rx + dx, R.ry + dy), L = Q.landmark;
      if (!L || !L.def.words.includes(word)) continue;
      const d = Math.max(Math.abs(L.x - x), Math.abs(L.y - y));
      if (!best || d < best.d) best = { x: L.x, y: L.y, d, name: L.def.name, region: Q.name };
    }
    return best;
  }

  let startPos: [number, number, number] | null = null;
  function start(): [number, number, number] {
    if (!startPos) startPos = findStart();
    return [...startPos] as [number, number, number];
  }
  function findStart(): [number, number, number] {
    for (let rad = 0; rad < 80; rad++) for (let dx = -rad; dx <= rad; dx++) for (let dy = -rad; dy <= rad; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
      if (V1_START_BIOMES.includes(biomeAt(dx, dy)) && !siteAt(dx, dy)) return [dx, dy, 0];
    }
    return [0, 0, 0];
  }

  // ---------- law ----------
  /**
   * The law of a place. Newcomers must be safe: the regions around the start
   * are always sanctuary, where no one may harm another (Ultima Online lost over
   * 70% of new players to player killers until it added a no-PvP copy of its
   * world). Elsewhere local law applies; stage 4 fills in what that means.
   * Changing which places are sanctuary is a generator change.
   */
  function lawAt(x: number, y: number): 'sanctuary' | 'local' {
    const [sx, sy] = start();
    const [rx, ry] = regionCoords(x, y), [srx, sry] = regionCoords(sx, sy);
    return Math.max(Math.abs(rx - srx), Math.abs(ry - sry)) <= SANCTUARY_RADIUS ? 'sanctuary' : 'local';
  }

  // ---------- latent properties ----------
  /** Latent properties an entity carries (awake or not). Each is drawn from its own stream. */
  function latents(entity: string, carrier: 'actor' | 'thing', v: number): Resolved<LatentDef>[] {
    return reg.at<LatentDef>('latent', v).filter((l) => l.appliesTo.includes(carrier) && draw(S, 'latent:' + l.id, entity, 'has') < l.chance);
  }

  return {
    seed: String(seedText), S, registry: reg,
    fields, biomeAt, biomeDef, kindDef, region, regionOf, regionCoords, siteAt, room, exits, object, originOf,
    findWater, findSite, start, lawAt, latents, nameFrom, phrases,
    streamFor: (system: string, entity: string | number, purpose: string) => stream(S, system, entity, purpose),
    mix,
  };
}
