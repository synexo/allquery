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
import { cap, compass, distWord, fill, list } from './text.js';
import { createGenres } from './genre.js';
import { createSociety } from './society.js';
import { createPowers } from './powers.js';
import { createLore } from './lore.js';
import { createPlaces, type Settlement } from './places.js';
import { createDungeons, linkKey } from './dungeons.js';
import type { GenreDef, MaterialDef, PersonDef } from './types.js';

/** Version 44 (round 17): signs and maps in a town leave that town out, and names keep their own case in a list. */
export const WRITING_V = 44;
/** Version 23: a thing's adjective is left out when the kind's name already has that word. */
export const NAME_V = 23;
/** Version 48 (#167, #180): an adjective whose hyphened part is a word of the kind's name is left out too ("iron-barred
 * barred door"), and a note found by water says the water is here. */
export const PLAIN_V = 48;
/** Version 50 (#312): kinds marked as mass nouns that are counted, for things drawn at 50 or later. */
export const COUNTED_V = 50;
const COUNTED = new Set(['nutrient cube', 'ration pack', 'pie slice', 'strip of jerky', 'bowl of noodles']);

export const REGION_SIZE = 16;
/** Regions around the start region that are always sanctuary. */
export const SANCTUARY_RADIUS = 1;
/** Version 19: a town is one genre through all its streets, and its rooms are described as streets (packs/townscapes). */
export const TOWN_V = 19;

export interface WorldOptions {
  registry: Registry;
  /** Generator version for a region. The game pins a region the first time this is asked. */
  versionOf: (rx: number, ry: number) => number;
  /** Generator version for a realm (stage 5). The game pins a realm the first time this is asked. */
  realmVersion?: (bx: number, by: number) => number;
  /** Things the deltas created (by events or actions): their kind and the version they were made at. */
  spawned?: (id: string) => { kind: string; at: string; v: number } | undefined;
  /**
   * Stage 7: regions made sanctuary because a shared world opened a new lawful
   * start there (engine/shared.ts). Only regions nobody had seen are ever added,
   * so no place a player knew changes its law.
   */
  sanctuaries?: (rx: number, ry: number) => boolean;
  /** Version 51 (#117): the version a region has, or would be pinned at, without pinning it. */
  peekVersion?: (rx: number, ry: number) => number;
  /** Version 51 (#117): the world began at the open version or later, so no region's name was ever told under an older
   * rule; only then are near names drawn again. */
  freshNames?: boolean;
}

/** Version 51 (#117): a region whose name is the same or nearly the same as one within two regions of it ("Zelmere Mere"
 * beside "Zelmore Mere") draws its name again, only in worlds begun at v51 and regions pinned at v51 or later. */
export const NEAR_NAME_V = 51;
/** Whether two names are the same or a letter or two apart (integer arithmetic only). */
export function nearName(a: string, b: string): boolean {
  a = a.toLowerCase(); b = b.toLowerCase();
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 2 || Math.min(a.length, b.length) < 5) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length]! <= 2;
}

export interface Region {
  rx: number; ry: number; v: number;
  name: string; base: string;
  landmark: { x: number; y: number; def: Resolved<SiteDef> } | null;
}

export interface Actor {
  id: string; name: string; role: string; trait: string; cloak: number;
  /** Version 2: which kind of person (packs/people), their home settlement and how far their knowing reaches. */
  person?: string; home?: string | null; homeRegion?: [number, number]; knows?: number; genre?: string;
  /** Version 4: the culture they belong to (their dress, greeting and portrait read it). */
  culture?: string;
  /** Version 6: how old they are now and which generation of the household (engine/generations.ts), set when read. */
  age?: number; gen?: number;
}

/** A kind's tags with those its material implies (what rules and pictures read), and its material. */
export function kindTags(reg: Registry, K: KindDef): { material: string | undefined; tags: string[] } {
  const mats = reg.all<MaterialDef>('materials');
  const material = (K.tags ?? []).find((t) => mats.some((m) => m.id === t));
  const implied = material ? mats.find((m) => m.id === material)!.implies ?? [] : [];
  return { material, tags: [...new Set([...(K.tags ?? []), ...implied])] };
}

export interface Room {
  key: string; x: number; y: number; z: number; v: number;
  exists: boolean; biome: string; site: Resolved<SiteDef> | null;
  objs: { id: string; kind: string }[];
  actor: Actor | null;
  /** The set piece placed here, if any. */
  setpiece: string | null;
  line: string; more: string;
  /** Version 2 only (absent in version 1 rooms). */
  genre?: string; border?: string | null;
  settlement?: { id: string; name: string; word: string; square: boolean; trade: string };
  road?: { links: string[]; ends: string[] };
  force?: string; air?: string;
  /** Version 8: a dungeon's room (its theme, level and depth). */
  dungeon?: { id: string; name: string; theme: string; level: number; depth: number; entry: boolean; down: boolean; hoard: boolean };
}

export interface Thing {
  id: string; kind: string; noun: string; adj: string; name: string; v: number;
  portable: boolean; container: boolean; alwaysOpen: boolean; readable: boolean;
  examine: string; tags: string[];
  contentKinds: string[]; contents: string[];
  text?: string;
  /** Version 2: the material it is made of, and index entries its writing cites (reading teaches them). */
  material?: string; facts?: string[];
  /** A mass noun ("some bread", "some raw hide"), from its kind. */
  mass?: boolean;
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
      return rawBiome(x, y);
    });
  }
  /** The same terrain without observing the region (history and roads read the field itself). */
  function rawBiome(x: number, y: number): string {
    return cached('rb' + x + ',' + y, () => {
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
  /** A region's base name as first drawn (the name of every region before v51). */
  const rawBase = (rx: number, ry: number) => nameFrom('place', stream(S, 'region', rx + ',' + ry, 'name'));
  const regionWordAt = (rx: number, ry: number) => biomeDef(rawBiome(rx * REGION_SIZE + 8, ry * REGION_SIZE + 8)).regionWord ?? '';
  /** Version 51 (#117): the base name, drawn again while it nearly matches a neighbour's first name with the same word. */
  function baseName(rx: number, ry: number, v: number): string {
    const first = rawBase(rx, ry);
    if (!opts.freshNames || v < NEAR_NAME_V) return first;
    return cached('nb' + rx + ',' + ry, () => {
      const word = regionWordAt(rx, ry), near: string[] = [];
      for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) if ((dx || dy) && regionWordAt(rx + dx, ry + dy) === word) near.push(rawBase(rx + dx, ry + dy));
      let base = first;
      for (let k = 1; k <= 6 && near.some((n) => nearName(n, base)); k++) base = nameFrom('place', stream(S, 'region', rx + ',' + ry, 'name:' + k));
      return base;
    });
  }
  function region(rx: number, ry: number): Region {
    return cached('r' + rx + ',' + ry, () => {
      const v = versionOf(rx, ry);
      const id = rx + ',' + ry;
      const base = baseName(rx, ry, v);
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
  /** A region's name without observing it (the same name region() gives). */
  function regionName(rx: number, ry: number): string {
    return cached('rn' + rx + ',' + ry, () => {
      const base = baseName(rx, ry, opts.peekVersion?.(rx, ry) ?? 0);
      const word = biomeDef(rawBiome(rx * REGION_SIZE + 8, ry * REGION_SIZE + 8)).regionWord;
      return base + (word ? ' ' + word : '');
    });
  }

  // ---------- version 2: genre axes, settlements, roads, history, the landmark index ----------
  const genres = createGenres(S, reg);
  // version 4: realms, cultures and laws (read from the genre field; never pins)
  const society = createSociety(S, reg, genres, REGION_SIZE, opts.realmVersion);
  const places = createPlaces({
    S, reg, genres, regionSize: REGION_SIZE, versionOfRegion: versionOf, rawBiome, biomeDef, regionName,
    landmarkOf: (rx, ry) => region(rx, ry).landmark, nameFrom, cached, society,
    dungeonOf: (rx, ry) => dungeons.inRegion(rx, ry),
  });
  // version 5: the pantheon, power sources and portals (a fixed draw; never pins)
  const powers = createPowers({ S, reg, genres, places, regionSize: REGION_SIZE, rawBiome, biomeDef, nameFrom });
  // version 5: artifacts, legends, myths and feast days (a fixed draw from deep history; never pins)
  const lore = createLore({ S, reg, places, regionSize: REGION_SIZE, nameFrom, regionName, pantheon: powers.pantheon });

  /** The site (landmark or minor feature) at a ground cell, if any. */
  function siteAt(x: number, y: number): Resolved<SiteDef> | null {
    return cached('s' + x + ',' + y, () => {
      const R = regionOf(x, y);
      if (R.landmark && R.landmark.x === x && R.landmark.y === y) return R.landmark.def;
      const b = biomeAt(x, y), key = x + ',' + y;
      if (R.v >= 2 && places.settlementAt(x, y)) return null;
      for (const m of reg.at<SiteDef>('sites', R.v)) {
        if (m.scale !== 'minor' || !m.biomes.includes(b)) continue;
        if (draw(S, 'site', key, m.id) < (m.chance ?? 0)) return m;
      }
      return null;
    });
  }
  // version 8: dungeons under some regions (a fixed draw per region, on the 'dungeon' stream)
  const dungeons = createDungeons({
    S, reg, regionSize: REGION_SIZE, versionOf, nameFrom, cached,
    genreAt: (x, y, v) => genres.blend(x, y, v)?.top ?? null,
    openGround: (x, y) => biomeDef(biomeAt(x, y)).passable && !siteAt(x, y) && !places.settlementAt(x, y) && lawAt(x, y) !== 'sanctuary',
  });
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
      // version 8: under a dungeon's block the dungeon's rooms take the place of caves
      const dg = z < 0 && v >= 8 && dungeons.under(x, y, z) ? dungeons.at(x, y, z) : null;
      if (z < 0 && v >= 8 && dungeons.under(x, y, z)) { exists = !!dg; if (dg) biome = dg.D.def.biome; }
      const B = biomeDef(biome);
      const kinds: string[] = [];
      const extraIds: { id: string; kind: string }[] = [];
      if (dg) {
        const { D, L, cell } = dg;
        if (L.key === cell) extraIds.push({ id: key + '#dk', kind: D.def.key });
        if (L.hoard === cell) extraIds.push({ id: key + '#dt', kind: D.def.hoard });
        if (L.door && L.door[0] === cell) extraIds.push({ id: key + '#dd', kind: D.def.door });
        (L.loot.get(cell) ?? []).forEach((k, i) => extraIds.push({ id: key + '#dl.' + i, kind: k }));
      }
      let setpiece: Resolved<SetpieceDef> | null = null;
      if (exists) {
        if (site && z === 0) site.fixtures?.forEach((k) => kinds.push(k));
        const n = int(stream(S, 'room', key, 'object-count'), 0, z === 0 ? 3 : 2);
        const ro = stream(S, 'room', key, 'objects');
        for (let i = 0; i < n; i++) kinds.push(pick(ro, B.objects?.length ? B.objects : ['stone']));
        if (z === 0 && site) for (const ex of site.extras ?? []) if (draw(S, 'room', key, 'extra:' + ex.kind) < ex.chance) kinds.push(ex.kind);
        if (key === start().join(',')) kinds.push('note');
        if (z === 0 && !site) { const r = stream(S, 'room', key, 'find'); if (chance(r, 0.04)) kinds.push(pick(r, V1_FINDS)); }
        if (z === -1 && !dg) { const r = stream(S, 'room', key, 'find'); if (chance(r, 0.15)) kinds.push(pick(r, V1_CAVE_FINDS)); }
        // kinds that place themselves, each on its own stream (packs add these freely)
        for (const k of reg.at<KindDef>('kinds', v)) {
          const sp = k.spawn;
          if (!sp || !sp.biomes.includes(biome) || (sp.z ?? 0) !== z) continue;
          if (draw(S, 'spawn', key, k.id) < sp.chance) extraIds.push({ id: key + '#' + k.id, kind: k.id });
        }
        // set pieces: rare authored rooms, each on its own stream, never on a site or the start
        if (!site && key !== start().join(',') && !(v >= 2 && z === 0 && places.settlementAt(x, y))) for (const sp of reg.at<SetpieceDef>('setpieces', v)) {
          if (!sp.biomes.includes(biome) || draw(S, 'setpiece:' + sp.id, key, 'place') >= sp.chance) continue;
          setpiece = sp;
          const r = stream(S, 'setpiece:' + sp.id, key, 'slots');
          for (const f of sp.fixtures ?? []) extraIds.push({ id: key + '#sp.' + sp.id + '.' + extraIds.length, kind: f });
          for (const slot of sp.slots ?? []) if (chance(r, slot.chance)) extraIds.push({ id: key + '#sp.' + sp.id + '.' + extraIds.length, kind: pick(r, slot.kinds) });
          break;
        }
      }
      // version 2: settlements, genre finds and forces, each on its own stream
      const v2 = v >= 2 && exists && z === 0 ? v2Room(x, y, key, site) : null;
      if (v2) extraIds.push(...v2.things);
      // version 5: portals, shrines, the patron's finds and books of power
      if (v >= 5 && exists && z === 0) extraIds.push(...powers.roomExtras(x, y, key, v, !!places.settlementAt(x, y)?.square));
      let actor: Actor | null = null;
      if (v2) actor = v2.actor;
      else if (exists && z === 0) {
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
      const out: Room = {
        key, x, y, z, v, exists, biome, site, actor, setpiece: setpiece ? setpiece.id : null,
        objs: kinds.map((k, i) => ({ id: key + '#' + i, kind: k })).concat(extraIds),
        line: setpiece ? setpiece.line : B.lines?.length ? pick(stream(S, 'room', key, 'line'), B.lines) : '',
        more: B.more?.length && chance(rm, 0.7) ? pick(rm, B.more) : '',
      };
      if (v2) Object.assign(out, v2.fields);
      if (dg) {
        const { D, L, cell } = dg;
        out.genre = D.genre;
        out.dungeon = { id: D.id, name: D.name, theme: D.def.id, level: L.n, depth: D.depth, entry: L.entry === cell, down: L.down === cell, hoard: L.hoard === cell };
      }
      return out;
    });
  }

  /**
   * What generator version 2 adds to a ground room: its genre, settlement
   * buildings and people, roads, genre finds and forces. Every draw is on a
   * stream version 1 never used.
   */
  function v2Room(x: number, y: number, key: string, site: Resolved<SiteDef> | null) {
    const v = versionAt(x, y);
    const bl = genres.blend(x, y, v);
    if (!bl) return null;
    const G = reg.require<GenreDef>('genres', bl.top);
    const things: { id: string; kind: string }[] = [];
    const add = (kind: string) => { if (reg.get('kinds', kind)) things.push({ id: key + '#g.' + things.length, kind }); };
    const fields: Partial<Room> = { genre: bl.top, border: bl.border ? bl.second : null };
    const biome = biomeAt(x, y);
    let actor: Actor | null = null;
    const S2 = places.settlementAt(x, y);
    // version 19: every street of a town is in the town's own genre, with no borderland air
    const town = S2 && v >= TOWN_V ? S2.s.genre : null;
    if (town) { fields.genre = town; fields.border = null; }
    if (S2) {
      const st = S2.s, SG = reg.require<GenreDef>('genres', st.genre).settlement;
      fields.settlement = { id: st.id, name: st.name, word: st.word, square: S2.square, trade: st.trade.word };
      if (S2.square) { add(SG.buildings[0]!); add(st.trade.kind); }
      else add(pick(stream(S, 'settlement', key, 'building'), SG.buildings.slice(1).length ? SG.buildings.slice(1) : SG.buildings));
      // version 4: the realm's notices and the market board in the square; one house for sale in a street
      if (v >= 4) {
        if (S2.square) { add('notice board'); add('market board'); }
        else if (st.cells[1] === x + ',' + y) add('empty house');
      }
      const role = S2.square ? SG.elder : chance(stream(S, 'settlement', key, 'resident'), 0.6) ? pick(stream(S, 'settlement', key, 'resident-role'), SG.residents) : null;
      if (role) actor = person(key, role, st, town ?? bl.top);
    } else {
      for (const f of G.finds ?? []) {
        if (f.biomes && !f.biomes.includes(biome)) continue;
        if (draw(S, 'find:' + bl.top, key, f.kind) < f.chance) add(f.kind);
      }
      const road = places.roadAt(x, y);
      if (road) fields.road = { links: road.links, ends: road.ends.map((e) => e.id) };
      const f = places.forceAt(x, y);
      if (f) { fields.force = f.id; for (const k of f.kinds ?? []) if (draw(S, 'force:' + f.id, key, 'kind:' + k) < 0.5) add(k); }
      const p = draw(S, 'actor', key, 'present');
      if (site) {
        if (p < (site.actorChance ?? 0)) actor = oldActor(key, site.actorRole ?? 'hermit', v);
      } else if (p < (road ? 0.05 : 0.015)) {
        const people = G.people.map((id) => reg.require<PersonDef>('people', id));
        actor = person(key, pickWeighted(stream(S, 'actor', key, 'person'), people).id, null, bl.top);
      }
    }
    // in borderlands the air can carry the neighbouring genre: the first hint of what lies ahead
    const AG = town ? reg.require<GenreDef>('genres', town) : bl.border && bl.second && draw(S, 'genre', key, 'air-border') < 0.5 ? reg.require<GenreDef>('genres', bl.second) : G;
    if (draw(S, 'genre', key, 'air') < AG.airChance) fields.air = pick(stream(S, 'genre', key, 'air-line'), AG.air);
    return { things, actor, fields };
  }

  /** A version 2 person: a role from packs/people with a home and a range of knowing. */
  function person(key: string, personId: string, home: Settlement | null, genre: string): Actor {
    const P = reg.require<PersonDef>('people', personId);
    const [x, y] = key.split(',').map(Number) as [number, number];
    const v = versionAt(x, y);
    const nr = stream(S, 'actor', key, 'name');
    const culture = v >= 4 ? society.cultureFor(...regionCoords(x, y), stream(S, 'actor', key, 'culture')) : null;
    return {
      id: 'actor@' + key,
      name: culture ? society.personName(culture, nr, v) : nameFrom('person', nr),
      ...(culture ? { culture: culture.id } : {}),
      role: P.role,
      trait: pick(stream(S, 'actor', key, 'trait'), reg.at<TraitDef>('traits', versionAt(x, y))).id,
      cloak: int(stream(S, 'actor', key, 'look'), 0, 5),
      person: P.id, home: home ? home.id : null, homeRegion: home ? [home.rx, home.ry] : regionCoords(x, y), knows: P.knows, genre,
    };
  }
  /** A version 1 style person at a site (hermits and pilgrims keep their old ways). */
  function oldActor(key: string, role: string, v: number): Actor {
    return {
      id: 'actor@' + key,
      name: nameFrom('person', stream(S, 'actor', key, 'name')),
      role,
      trait: pick(stream(S, 'actor', key, 'trait'), reg.at<TraitDef>('traits', v)).id,
      cloak: int(stream(S, 'actor', key, 'look'), 0, 5),
    };
  }

  /** Edges own their own seed, so both rooms always agree about a path. */
  function edge(a: string, b: string): number {
    const k = a < b ? a + '|' + b : b + '|' + a;
    return Math.floor(draw(S, 'edge', k, 'passage') * 100);
  }

  const DIRS = () => reg.all<import('./types.js').DirectionDef>('directions');

  // a room's exits read only the generated world, so they are kept per room (callers never change them)
  const exitMemo = new Map<string, Record<string, Exit>>();
  function exits(x: number, y: number, z: number): Record<string, Exit> {
    const k = x + ',' + y + ',' + z;
    let e = exitMemo.get(k);
    if (!e) { e = exitsOf(x, y, z); if (exitMemo.size > 100000) exitMemo.clear(); exitMemo.set(k, e); }
    return e;
  }

  function exitsOf(x: number, y: number, z: number): Record<string, Exit> {
    const here = room(x, y, z), out: Record<string, Exit> = {};
    if (!here.exists) return out;
    for (const d of DIRS()) {
      if (d.dz) {
        const t = room(x, y, z + d.dz);
        // into, out of and within a dungeon only by its stairs
        if ((here.dungeon || t.dungeon || here.v >= 8 && dungeons.under(x, y, Math.min(z, z + d.dz))) && !dungeons.stairs(x, y, z, d.dz)) continue;
        if (t.exists) out[d.id] = { to: [x, y, z + d.dz] };
        continue;
      }
      if (!inBounds(x + d.dx, y + d.dy, z)) { out[d.id] = { blocked: 'The edge of the world' }; continue; }
      const t = room(x + d.dx, y + d.dy, z);
      if (z === 0) {
        if (!t.exists) { out[d.id] = { blocked: biomeDef(t.biome).id === 'lake' ? 'Deep water' : 'A sheer rock face' }; continue; }
        const hb = biomeDef(here.biome), tb = biomeDef(t.biome);
        const onRoad = here.road && here.road.links.includes(t.x + ',' + t.y) || here.settlement && t.settlement && here.settlement.id === t.settlement.id;
        if (hb.thick && tb.thick && edge(here.key, t.key) < 12 && !onRoad) {
          out[d.id] = { blocked: hb.blockedText ?? 'A wall of thorns' };
          continue;
        }
        out[d.id] = { to: [x + d.dx, y + d.dy, z] };
      } else if (here.dungeon || t.dungeon) {
        if (here.dungeon && t.dungeon && here.dungeon.id === t.dungeon.id && dungeons.level(dungeons.inRegion(...regionCoords(x, y))!, -z).links.has(linkKey(x + ',' + y, t.x + ',' + t.y))) out[d.id] = { to: [x + d.dx, y + d.dy, z] };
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
      const { material, tags } = kindTags(reg, K);
      const t: Thing = {
        id, kind, noun: kind, adj, name: adj + ' ' + kind, v,
        portable: !!K.portable, container: !!K.container, alwaysOpen: !!K.container?.alwaysOpen, readable: !!K.writing,
        examine: pick(stream(S, 'object', id, 'examine'), K.examine), tags,
        contentKinds: [], contents: [],
      };
      if (material) t.material = material;
      // version 50 (#312): a few kinds marked as mass nouns are counted ("a pale nutrient cube", not "some pale nutrient cube")
      if (K.mass && !(v >= COUNTED_V && COUNTED.has(kind))) t.mass = true;
      // version 23: no "hand hand mirror"; an adjective that is already a word of the kind's name is left out
      if (v >= NAME_V && kind.split(' ').includes(adj)) { t.adj = ''; t.name = kind; }
      else if (v >= PLAIN_V && adj.split('-').some((a) => kind.split(' ').includes(a))) { t.adj = ''; t.name = kind; }
      // a named artifact goes by its own name, and its examine tells its story
      const A = lore.artifactByThing(id);
      if (A) { t.adj = ''; t.name = A.name; t.examine = K.examine[0] + ' ' + lore.provenance(A); }
      if (K.container) {
        const r = stream(S, 'object', id, 'contents');
        const n = int(r, K.container.min, K.container.max);
        for (let j = 0; j < n; j++) { t.contentKinds.push(pick(r, K.container.holds)); t.contents.push(id + '/' + j); }
      }
      if (K.writing) {
        const w = writing(id, K.writing, stream(S, 'object', id, 'writing'));
        t.text = w.text;
        if (w.facts.length) t.facts = w.facts;
      }
      return t;
    });
  }

  /** Writing refers to real places, so notes and carvings point somewhere true. */
  function writing(id: string, mode: string, r: Rng): { text: string; facts: string[] } {
    if (mode === 'marks') {
      const marks = phrases('marks');
      return { text: 'The marks show ' + pick(r, marks) + ', then ' + pick(r, marks) + ', then ' + pick(r, marks) + '.', facts: [] };
    }
    if (mode.startsWith('spells:')) {
      // a book of power lists the spells of its source, as they are written in packs/spells
      const src = mode.slice(7);
      const ss = reg.at<{ id: string; word: string; power: string; text: string } & import('./packs.js').Entry>('spells', 5).filter((x) => x.power === src);
      return { text: ss.length ? 'It teaches ' + list(ss.map((x) => x.word)) + '. Study it to learn one.' : 'The pages are blank.', facts: [] };
    }
    if (mode !== 'note') return factWriting(id, mode, r);
    return { text: noteWriting(id, r), facts: [] };
  }
  function noteWriting(id: string, r: Rng): string {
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
    if (w && w.d === 0 && versionAt(x, y) >= PLAIN_V) tpl.push('"There is water here. Do not drink from the black pools."');
    else if (w) tpl.push('"Water to the ' + compass(w.x - x, w.y - y) + ', ' + distWord(w.d) + '. Do not drink from the black pools."');
    tpl.push('"' + fill(pick(r, phrases('note.lastwords')), { name: nameFrom('person', r) }) + '"');
    if (isStart && near.length > 1) return 'It reads: ' + tpl[1];
    return 'It reads: ' + pick(r, tpl);
  }

  /**
   * Version 2 writing, built only from real facts: a chronicle cites the deep
   * history, a map scrap and a waystone cite the landmark index, a terminal's
   * last log cites what ended the old world. Reading one teaches its places.
   */
  function factWriting(id: string, mode: string, r: Rng): { text: string; facts: string[] } {
    const { x, y } = originOf(id);
    const v = versionAt(x, y);
    const where = (e: { x: number; y: number }) => distWord(Math.max(Math.abs(e.x - x), Math.abs(e.y - y))) + ' to the ' + compass(e.x - x, e.y - y);
    if (mode === 'chronicle' || mode === 'terminal') {
      const hs = places.history(v).filter((h) => mode === 'chronicle' || h.genre === 'post-apocalypse');
      if (!hs.length) return { text: mode === 'terminal' ? 'The screen shows only static.' : 'The pages are too faded to read.', facts: [] };
      const R = regionOf(x, y);
      const byNear = [...hs].sort((a, b) => Math.max(Math.abs(a.rx - R.rx), Math.abs(a.ry - R.ry)) - Math.max(Math.abs(b.rx - R.rx), Math.abs(b.ry - R.ry)) || (a.id < b.id ? -1 : 1));
      const h = byNear[0]!, h2 = byNear[1];
      if (mode === 'terminal') return { text: 'The screen reads: "LAST ENTRY. ' + cap(h.text).toUpperCase() + '. ' + h.years + ' YEARS SINCE."', facts: ['hist:' + h.id] };
      return { text: 'The chronicle says that ' + h.years + ' years ago ' + h.text + '.' + (h2 ? ' Later pages tell how, ' + h2.years + ' years ago, ' + h2.text + '.' : ''), facts: ['hist:' + h.id, ...(h2 ? ['hist:' + h2.id] : [])] };
    }
    // version 44 (round 17, #118): a sign or a map in a town never points to that town, and a name keeps its own case
    // mid-sentence ("It shows the abandoned cabin of Eldwick Barrens", not "The abandoned cabin")
    const own = v >= WRITING_V ? places.settlementAt(x, y)?.s.id : undefined;
    if (mode === 'waystone') {
      const s = places.near(x, y, 2).filter((e) => e.type === 'settlement' && e.d > 0 && e.id !== own).slice(0, 2);
      if (!s.length) return { text: 'The carving is worn away.', facts: [] };
      return { text: 'Arrows are carved into it: ' + list(s.map((e) => e.name + ', ' + where(e))) + '.', facts: s.map((e) => e.id) };
    }
    // a map scrap
    const es = places.near(x, y, 2).filter((e) => (e.type === 'settlement' || e.type === 'landmark') && e.d > 0 && e.id !== own);
    if (!es.length) return { text: 'The map shows only blank country.', facts: [] };
    const chosen = [...es.slice(0, 2), ...(es.length > 2 ? [pick(r, es.slice(2))] : [])];
    return { text: 'It shows ' + list(chosen.map((e) => (v >= WRITING_V ? e.name : cap(e.name)) + ', ' + where(e))) + '.', facts: chosen.map((e) => e.id) };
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
      if (V1_START_BIOMES.includes(biomeAt(dx, dy)) && !siteAt(dx, dy) && !places.settlementAt(dx, dy)) return [dx, dy, 0];
    }
    return [0, 0, 0];
  }
  /**
   * Stage 7: a lawful start inside region rx,ry (a shared world opens more than
   * one so newcomers spread out): the open ground nearest its middle, with no
   * site or settlement on it, or its middle when there is none.
   */
  function startIn(rx: number, ry: number): [number, number, number] {
    const cx = rx * REGION_SIZE + (REGION_SIZE >> 1), cy = ry * REGION_SIZE + (REGION_SIZE >> 1);
    for (let rad = 0; rad < REGION_SIZE >> 1; rad++) for (let dx = -rad; dx <= rad; dx++) for (let dy = -rad; dy <= rad; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
      const x = cx + dx, y = cy + dy;
      if (V1_START_BIOMES.includes(biomeAt(x, y)) && !siteAt(x, y) && !places.settlementAt(x, y)) return [x, y, 0];
    }
    return [cx, cy, 0];
  }

  /**
   * version 19: the square of the town nearest a start, among the regions around it, if it is
   * sanctuary (so a newcomer starts among people, and still safe). Reading the settlements pins
   * those regions, as walking there would; the start itself is unchanged, so the sanctuary is too.
   */
  function townStart(from: [number, number, number]): [number, number, number] | null {
    const [rx, ry] = regionCoords(from[0], from[1]);
    let best: { x: number; y: number; d: number; id: string } | null = null;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const s = places.settlement(rx + dx, ry + dy);
      if (!s || lawAt(s.x, s.y) !== 'sanctuary') continue;
      const d = (s.x - from[0]) ** 2 + (s.y - from[1]) ** 2;
      if (!best || d < best.d || (d === best.d && s.id < best.id)) best = { x: s.x, y: s.y, d, id: s.id };
    }
    return best ? [best.x, best.y, 0] : null;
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
    if (Math.max(Math.abs(rx - srx), Math.abs(ry - sry)) <= SANCTUARY_RADIUS) return 'sanctuary';
    return opts.sanctuaries?.(rx, ry) ? 'sanctuary' : 'local';
  }

  // ---------- latent properties ----------
  /** Latent properties an entity carries (awake or not). Each is drawn from its own stream. */
  function latents(entity: string, carrier: 'actor' | 'thing', v: number): Resolved<LatentDef>[] {
    return reg.at<LatentDef>('latent', v).filter((l) => l.appliesTo.includes(carrier) && draw(S, 'latent:' + l.id, entity, 'has') < l.chance);
  }

  return {
    seed: String(seedText), S, registry: reg,
    fields, biomeAt, rawBiome, biomeDef, kindDef, region, regionOf, regionCoords, regionName, siteAt, room, exits, object, originOf,
    genres, places, society, powers, lore, dungeons,
    findWater, findSite, start, startIn, townStart, lawAt, latents, nameFrom, phrases,
    streamFor: (system: string, entity: string | number, purpose: string) => stream(S, system, entity, purpose),
    mix,
  };
}
