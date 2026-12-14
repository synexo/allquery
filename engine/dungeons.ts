/**
 * Dungeons (generator version 8, packs/dungeons).
 *
 * A region pinned at version 8 or later may hold one dungeon: an entrance on the
 * ground and several levels below it (z = -1, -2, ...), each a maze of rooms in a
 * 7 x 7 block under the entrance. Its theme (a crypt, a mine, a sewer, a derelict
 * ship, a bunker ...) comes from the genre of the land above, and sets the rooms'
 * look, who lairs there, the key and the loot. Deeper levels are bigger, more
 * crowded and hold worse things; the last holds a guardian and the hoard.
 *
 * Everything here is a pure function of the seed and the region, on the stream
 * `dungeon` (nothing older ever drew on it), so a dungeon is the same for everyone
 * and never changes. What players do to it (a door unlocked, a key taken, a lair
 * cleared, loot carried off) is deltas, like anywhere else. Hidden caches and
 * traps in it come from the secret layer (systems/dungeons.ts, systems/society.ts).
 */
import type { Registry, Resolved, Entry } from './packs.js';
import type { CreatureDef } from './types.js';
import { draw, int, pick, stream, chance } from './streams.js';
import type { Rng } from './hash.js';

/** The generator version dungeons arrive at. */
export const DUNGEON_V = 8;
/** Rooms from the entrance to the edge of a level's block (the block is 2 * REACH + 1 square). */
export const DUNGEON_REACH = 3;

export interface DungeonDef extends Entry {
  word: string;
  genres: string[];
  /** Biome of its rooms (packs/biomes): their look, lines and objects. */
  biome: string;
  /** Chance a version 8 region of one of its genres holds it. */
  chance: number;
  /** Fewest and most levels. */
  levels: [number, number];
  /** Names, with {name} for a name drawn from the place grammar. */
  names: string[];
  /** Who lairs there, shallow to deep (creature ids); a list per tier. */
  foes: string[][];
  /** Who guards the hoard on the last level. */
  guardians: string[];
  /** What lies about, shallow to deep (kind ids); a list per tier. */
  loot: string[][];
  /** The kind of the key to a level's locked door, the door's words, and what holds the hoard. */
  key: string;
  door: string;
  hoard: string;
  /** Said at the entrance on the ground, and on the stairs. */
  entrance: string;
  stairs: string;
}

export interface Dungeon {
  id: string; def: Resolved<DungeonDef>; name: string;
  /** The entrance on the ground. */
  x: number; y: number;
  depth: number; genre: string;
}

export interface DungeonLevel {
  n: number;
  /** Ground coordinates of its rooms ("x,y"). */
  cells: Set<string>;
  /** Passages between rooms ("a|b", a < b). */
  links: Set<string>;
  /** Where the stairs up arrive (the entrance on level 1), and the stairs down (none on the last level). */
  entry: string; down: string | null;
  /** A locked door between two rooms, and the room its key lies in. */
  door: [string, string] | null; key: string | null;
  /** The hoard's room (last level only). */
  hoard: string | null;
  /** Creature id laired in a room. */
  lairs: Map<string, string>;
  /** Loot lying in a room (kind ids). */
  loot: Map<string, string[]>;
}

export const linkKey = (a: string, b: string) => (a < b ? a + '|' + b : b + '|' + a);
const xy = (k: string) => k.split(',').map(Number) as [number, number];
const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export interface DungeonDeps {
  S: number;
  reg: Registry;
  regionSize: number;
  versionOf: (rx: number, ry: number) => number;
  /** The leading genre of a ground cell (version 2 genres), or null. */
  genreAt: (x: number, y: number, v: number) => string | null;
  /** May an entrance stand here: open ground with no settlement, site or start on it. */
  openGround: (x: number, y: number) => boolean;
  nameFrom: (grammar: string, r: Rng) => string;
  cached: <T>(k: string, fn: () => T) => T;
}

export function createDungeons(d: DungeonDeps) {
  const { S, reg, regionSize: RS } = d;

  /** The dungeon of a region, if it has one (only regions pinned at version 8 or later). */
  function inRegion(rx: number, ry: number): Dungeon | null {
    return d.cached('dg' + rx + ',' + ry, () => {
      const v = d.versionOf(rx, ry);
      if (v < DUNGEON_V) return null;
      const id = 'dg@' + rx + ',' + ry;
      const r = stream(S, 'dungeon', id, 'place');
      // the entrance stands well inside the region, so the levels below stay under it
      for (let i = 0; i < 12; i++) {
        const x = rx * RS + int(r, DUNGEON_REACH, RS - 1 - DUNGEON_REACH), y = ry * RS + int(r, DUNGEON_REACH, RS - 1 - DUNGEON_REACH);
        if (!d.openGround(x, y)) continue;
        const genre = d.genreAt(x, y, v);
        if (!genre) return null;
        const defs = reg.at<DungeonDef>('dungeons', v).filter((D) => D.genres.includes(genre));
        if (!defs.length) return null;
        const def = pick(stream(S, 'dungeon', id, 'theme'), defs);
        if (draw(S, 'dungeon', id, 'present') >= def.chance) return null;
        const nr = stream(S, 'dungeon', id, 'name');
        const name = pick(nr, def.names).replace('{name}', d.nameFrom('place', nr));
        const depth = int(stream(S, 'dungeon', id, 'depth'), def.levels[0], def.levels[1]);
        return { id, def, name, x, y, depth, genre };
      }
      return null;
    });
  }

  /** A level of a dungeon, drawn whole the first time it's asked. */
  function level(D: Dungeon, n: number): DungeonLevel {
    return d.cached('dl' + D.id + ':' + n, () => {
      const r = stream(S, 'dungeon', D.id, 'level:' + n);
      const entry = n === 1 ? D.x + ',' + D.y : level(D, n - 1).down!;
      const inBlock = (x: number, y: number) => Math.abs(x - D.x) <= DUNGEON_REACH && Math.abs(y - D.y) <= DUNGEON_REACH;
      const cells = new Set<string>([entry]);
      const order = [entry];
      const tree: [string, string][] = [];
      const target = Math.min((2 * DUNGEON_REACH + 1) ** 2 - 4, 8 + 4 * n + int(r, 0, 4));
      // a growing tree: mostly from the newest rooms (long passages), sometimes from any (branches)
      for (let guard = 0; cells.size < target && guard < 2000; guard++) {
        const from = chance(r, 0.6) ? order[order.length - 1 - int(r, 0, Math.min(2, order.length - 1))]! : order[int(r, 0, order.length - 1)]!;
        const [fx, fy] = xy(from), [dx, dy] = DIRS[int(r, 0, 3)]!;
        const tx = fx + dx, ty = fy + dy, to = tx + ',' + ty;
        if (!inBlock(tx, ty) || cells.has(to)) continue;
        cells.add(to); order.push(to); tree.push([from, to]);
      }
      const links = new Set(tree.map(([a, b]) => linkKey(a, b)));
      const dist = (skip: string | null) => {
        const out = new Map<string, number>([[entry, 0]]);
        const q = [entry];
        while (q.length) {
          const k = q.shift()!, [x, y] = xy(k);
          for (const [dx, dy] of DIRS) {
            const t = (x + dx) + ',' + (y + dy);
            if (!links.has(linkKey(k, t)) || out.has(t) || linkKey(k, t) === skip) continue;
            out.set(t, out.get(k)! + 1); q.push(t);
          }
        }
        return out;
      };
      const far = (m: Map<string, number>, not: Set<string>) => [...m].filter(([k]) => !not.has(k)).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] ?? null;
      const d0 = dist(null);
      const goal = far(d0, new Set([entry]))!;
      const last = n >= D.depth;
      const down = last ? null : goal, hoard = last ? goal : null;
      // a locked door on the way to the goal from the second level down (and sometimes on the first), its key on the near side
      let door: [string, string] | null = null, key: string | null = null;
      const path: string[] = [goal];
      for (let k = goal; k !== entry;) {
        const [x, y] = xy(k);
        const prev = DIRS.map(([dx, dy]) => (x + dx) + ',' + (y + dy)).find((t) => links.has(linkKey(k, t)) && d0.get(t) === d0.get(k)! - 1)!;
        path.unshift(prev); k = prev;
      }
      if (path.length >= 4 && (n >= 2 || chance(r, 0.5))) {
        const i = Math.max(1, Math.floor(path.length * 0.6));
        door = [path[i - 1]!, path[i]!];
        const near = dist(linkKey(door[0], door[1]));
        const onPath = new Set(path);
        key = far(near, new Set([entry, ...onPath])) ?? far(near, new Set([entry])) ?? entry;
      }
      // a few loops, never around the door
      const near = door ? dist(linkKey(door[0], door[1])) : d0;
      const side = (k: string) => near.has(k);
      for (const k of [...cells].sort()) {
        const [x, y] = xy(k);
        for (const [dx, dy] of [[1, 0], [0, 1]] as [number, number][]) {
          const t = (x + dx) + ',' + (y + dy);
          if (cells.has(t) && !links.has(linkKey(k, t)) && side(k) === side(t) && draw(S, 'dungeon', D.id + ':' + n + ':' + linkKey(k, t), 'loop') < 0.15) links.add(linkKey(k, t));
        }
      }
      // who lairs where: more of them deeper, worse tiers deeper, the guardian by the hoard
      const lairs = new Map<string, string>(), loot = new Map<string, string[]>();
      const def = D.def, tier = (list: unknown[][]) => Math.min(list.length - 1, Math.floor(((n - 1) * list.length) / D.depth));
      const fit = (ids: string[]) => {
        const ok = ids.filter((id) => { const C = reg.get<CreatureDef>('creatures', id); return !!C && (!C.genres || C.genres.includes(D.genre)); });
        return ok.length ? ok : ids.filter((id) => reg.get('creatures', id));
      };
      const foes = fit(def.foes[tier(def.foes)] ?? []);
      for (const k of [...cells].sort()) {
        if (k === entry || k === down || k === hoard) continue;
        if (foes.length && draw(S, 'dungeon', D.id + ':' + n + ':' + k, 'lair') < 0.15 + 0.05 * n) lairs.set(k, pick(stream(S, 'dungeon', D.id + ':' + n + ':' + k, 'foe'), foes));
      }
      if (hoard) {
        const g = fit(def.guardians);
        if (g.length) lairs.set(hoard, pick(stream(S, 'dungeon', D.id, 'guardian'), g));
        const lr = stream(S, 'dungeon', D.id, 'hoard');
        const best = def.loot[def.loot.length - 1] ?? [];
        const items: string[] = [];
        for (let i = 0; i < 2 + Math.floor(D.depth / 2); i++) if (best.length) items.push(pick(lr, best));
        loot.set(hoard, items);
      }
      // dead ends hold a little of this level's loot
      const here = def.loot[tier(def.loot)] ?? [];
      for (const k of [...cells].sort()) {
        if (k === entry || k === hoard || !here.length) continue;
        const [x, y] = xy(k);
        const ways = DIRS.filter(([dx, dy]) => links.has(linkKey(k, (x + dx) + ',' + (y + dy)))).length;
        const lr = stream(S, 'dungeon', D.id + ':' + n + ':' + k, 'loot');
        if (ways === 1 && chance(lr, 0.35)) loot.set(k, [pick(lr, here)]);
      }
      return { n, cells, links, entry, down, door, key, hoard, lairs, loot };
    });
  }

  /** The dungeon room at an address, if there is one. */
  function at(x: number, y: number, z: number): { D: Dungeon; L: DungeonLevel; cell: string } | null {
    if (z >= 0) return null;
    const D = inRegion(Math.floor(x / RS), Math.floor(y / RS));
    if (!D || -z > D.depth) return null;
    if (Math.abs(x - D.x) > DUNGEON_REACH || Math.abs(y - D.y) > DUNGEON_REACH) return null;
    const L = level(D, -z), cell = x + ',' + y;
    return L.cells.has(cell) ? { D, L, cell } : null;
  }

  /** Is this cell under a dungeon's block at this depth (where caves give way to it)? */
  function under(x: number, y: number, z: number): boolean {
    if (z >= 0) return false;
    const D = inRegion(Math.floor(x / RS), Math.floor(y / RS));
    return !!D && Math.abs(x - D.x) <= DUNGEON_REACH && Math.abs(y - D.y) <= DUNGEON_REACH;
  }

  /** May you climb or go down between (x, y, z) and z + dz? Only by the stairs. */
  function stairs(x: number, y: number, z: number, dz: number): boolean {
    const cell = x + ',' + y;
    if (z === 0 && dz < 0) { const D = inRegion(Math.floor(x / RS), Math.floor(y / RS)); return !!D && D.x === x && D.y === y; }
    const here = at(x, y, z);
    if (!here) return false;
    return dz < 0 ? here.L.down === cell : here.L.entry === cell;
  }

  return { inRegion, level, at, under, stairs };
}

export type Dungeons = ReturnType<typeof createDungeons>;
