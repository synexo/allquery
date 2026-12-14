/**
 * Places of generator version 2: settlements, roads, the landmark index each
 * region declares, deep history, and where genre forces meet.
 *
 * Everything here is generated from the seed and the address only, each draw on
 * its own named stream ('settlement', 'road', 'history', 'force'), so adding a
 * genre, a trade or a history event never moves another draw. Nothing here
 * exists in regions pinned at version 1.
 */
import { stream, draw, pick, int, chance } from './streams.js';
import type { Rng } from './hash.js';
import type { Registry, Resolved } from './packs.js';
import type { GenreDef, ForceDef, HistoryDef, SiteDef, BiomeDef } from './types.js';
import type { Genres, Blend } from './genre.js';

export const SETTLEMENT_BIOMES = ['meadow', 'heath', 'scrub', 'woods', 'hills', 'shore'];

export interface Settlement {
  id: string; rx: number; ry: number; x: number; y: number;
  name: string; genre: string; word: string;
  trade: { id: string; word: string; kind: string };
  /** Ground cells ('x,y'), the square first. */
  cells: string[];
}

export interface IndexEntry {
  /** Stable id, e.g. 'set:3,-2', 'lm:3,-2', 'water:3,-2'. */
  id: string;
  type: 'settlement' | 'landmark' | 'water' | 'history';
  name: string; x: number; y: number;
  /** Words a question can use to mean it. */
  words: string[];
  trade?: string;
}

export interface HistoryEvent { id: string; genre: string; years: number; text: string; rx: number; ry: number; place: string; words: string[] }

export interface PlacesDeps {
  S: number;
  reg: Registry;
  genres: Genres;
  regionSize: number;
  versionOfRegion: (rx: number, ry: number) => number;
  /** Terrain without pinning the region (pure field). */
  rawBiome: (x: number, y: number) => string;
  biomeDef: (id: string) => Resolved<BiomeDef>;
  regionName: (rx: number, ry: number) => string;
  landmarkOf: (rx: number, ry: number) => { x: number; y: number; def: Resolved<SiteDef> } | null;
  /** Version 8: the dungeon under a region, if any (its entrance goes in the index, so it can be asked after). */
  dungeonOf?: (rx: number, ry: number) => { id: string; name: string; x: number; y: number; def: { id: string; word: string } } | null;
  nameFrom: (grammar: string, r: Rng) => string;
  cached: <T>(k: string, fn: () => T) => T;
  /** Version 4: cultures name places in their own sounds. */
  society: import('./society.js').Society;
}

export function createPlaces(d: PlacesDeps) {
  const { S, reg, genres, cached } = d;
  const N = d.regionSize;
  const genreDef = (id: string) => reg.require<GenreDef>('genres', id);

  /** The genre blend at a cell, at the version of its region (null in version 1 regions). */
  function blendAt(x: number, y: number): Blend | null {
    const v = d.versionOfRegion(Math.floor(x / N), Math.floor(y / N));
    return v >= 2 ? genres.blend(x, y, v) : null;
  }

  // ---------- settlements ----------
  function settlement(rx: number, ry: number): Settlement | null {
    return cached('set' + rx + ',' + ry, () => {
      const v = d.versionOfRegion(rx, ry);
      if (v < 2) return null;
      const id = rx + ',' + ry;
      const cx = rx * N + 8, cy = ry * N + 8;
      const bc = genres.blend(cx, cy, v);
      if (!bc) return null;
      const G = genreDef(bc.top);
      if (draw(S, 'settlement', id, 'present') >= G.settlement.chance) return null;
      const pr = stream(S, 'settlement', id, 'position');
      const px = rx * N + int(pr, 3, 12), py = ry * N + int(pr, 3, 12);
      const lm = d.landmarkOf(rx, ry);
      let at: [number, number] | null = null;
      for (let rad = 0; rad < 4 && !at; rad++) for (let dx = -rad; dx <= rad && !at; dx++) for (let dy = -rad; dy <= rad && !at; dy++) {
        const x = px + dx, y = py + dy;
        if (Math.floor(x / N) !== rx || Math.floor(y / N) !== ry) continue;
        if (lm && lm.x === x && lm.y === y) continue;
        if (SETTLEMENT_BIOMES.includes(d.rawBiome(x, y))) at = [x, y];
      }
      if (!at) return null;
      const [x, y] = at;
      const local = genres.blend(x, y, v)!;
      const L = genreDef(local.top).settlement;
      const big = chance(stream(S, 'settlement', id, 'size'), 0.6);
      const cells = [x + ',' + y];
      if (big) for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
        const nx = x + dx, ny = y + dy;
        if (Math.floor(nx / N) !== rx || Math.floor(ny / N) !== ry) continue;
        if (lm && lm.x === nx && lm.y === ny) continue;
        if (SETTLEMENT_BIOMES.includes(d.rawBiome(nx, ny))) cells.push(nx + ',' + ny);
      }
      return {
        id: 'set:' + id, rx, ry, x, y,
        name: v >= 4 ? d.society.placeName(d.society.cultureFor(rx, ry, stream(S, 'settlement', id, 'culture')), stream(S, 'settlement', id, 'name')) : d.nameFrom(L.names, stream(S, 'settlement', id, 'name')),
        genre: local.top, word: L.word,
        trade: pick(stream(S, 'settlement', id, 'trade'), L.trades),
        cells,
      };
    });
  }

  /** The settlement a ground cell belongs to, if any. */
  function settlementAt(x: number, y: number): { s: Settlement; square: boolean } | null {
    const s = settlement(Math.floor(x / N), Math.floor(y / N));
    if (!s) return null;
    const i = s.cells.indexOf(x + ',' + y);
    return i < 0 ? null : { s, square: i === 0 };
  }

  // ---------- roads ----------
  /** The road cells between two settlements, from a across then up or down to b. Null if water or rock is in the way. */
  function roadBetween(a: Settlement, b: Settlement): string[] | null {
    return cached('road' + a.id + '|' + b.id, () => {
      const cells: string[] = [a.x + ',' + a.y];
      let x = a.x, y = a.y;
      while (x !== b.x) { x += Math.sign(b.x - x); cells.push(x + ',' + y); }
      while (y !== b.y) { y += Math.sign(b.y - y); cells.push(x + ',' + y); }
      for (const c of cells) {
        const [cx, cy] = c.split(',').map(Number) as [number, number];
        if (!d.biomeDef(d.rawBiome(cx, cy)).passable) return null;
      }
      return cells;
    });
  }

  /** Roads through a region: cell key to the road ids that pass it. */
  function roadsOf(rx: number, ry: number): Map<string, { road: string; prev: string | null; next: string | null; ends: [Settlement, Settlement] }[]> {
    return cached('roads' + rx + ',' + ry, () => {
      const out = new Map<string, { road: string; prev: string | null; next: string | null; ends: [Settlement, Settlement] }[]>();
      const pairs: [number, number, number, number][] = [[rx, ry, rx + 1, ry], [rx, ry, rx, ry + 1], [rx - 1, ry, rx, ry], [rx, ry - 1, rx, ry]];
      for (const [ax, ay, bx, by] of pairs) {
        if (d.versionOfRegion(rx, ry) < 2) continue;
        const a = settlement(ax, ay), b = a ? settlement(bx, by) : null;
        if (!a || !b) continue;
        const cells = roadBetween(a, b);
        if (!cells) continue;
        const all = cells;
        all.forEach((c, i) => {
          const [x, y] = c.split(',').map(Number) as [number, number];
          if (Math.floor(x / N) !== rx || Math.floor(y / N) !== ry) return;
          const list = out.get(c) ?? [];
          list.push({ road: a.id + '>' + b.id, prev: all[i - 1] ?? null, next: all[i + 1] ?? null, ends: [a, b] });
          out.set(c, list);
        });
      }
      return out;
    });
  }

  /** The roads at a ground cell: which neighbouring cells they lead to, and where they go. */
  function roadAt(x: number, y: number): { links: string[]; ends: Settlement[] } | null {
    const here = roadsOf(Math.floor(x / N), Math.floor(y / N)).get(x + ',' + y);
    if (!here?.length) return null;
    const links = new Set<string>(), ends = new Map<string, Settlement>();
    for (const r of here) {
      if (r.prev) links.add(r.prev);
      if (r.next) links.add(r.next);
      for (const e of r.ends) ends.set(e.id, e);
    }
    return { links: [...links].sort(), ends: [...ends.values()] };
  }

  // ---------- forces ----------
  /** Where two genres meet strongly enough, a force may show itself (each on its own stream). */
  function forceAt(x: number, y: number): Resolved<ForceDef> | null {
    return cached('force' + x + ',' + y, () => {
      const v = d.versionOfRegion(Math.floor(x / N), Math.floor(y / N));
      if (v < 2) return null;
      const b = genres.blend(x, y, v);
      if (!b) return null;
      for (const f of reg.at<ForceDef>('forces', v)) {
        const share = (g: string) => b.weights.find((w) => w.id === g)?.w ?? 0;
        if (share(f.genres[0]) < f.min || share(f.genres[1]) < f.min) continue;
        if (draw(S, 'force:' + f.id, x + ',' + y, 'shows') < f.chance) return f;
      }
      return null;
    });
  }

  // ---------- deep history ----------
  /**
   * The world's deep history at version v. Each kind of event decides on its own
   * stream whether it happened, where and when, so a pack adding new kinds of
   * history never rewrites what already happened.
   */
  function history(v: number): HistoryEvent[] {
    return cached('history@' + v, () => {
      const out: HistoryEvent[] = [];
      for (const h of reg.at<HistoryDef>('history', v)) {
        const r = stream(S, 'history', h.id, 'canon');
        if (r() >= 0.75) continue;
        const years = int(r, h.years[0], h.years[1]);
        let place: [number, number] | null = null, first: [number, number] | null = null;
        for (let i = 0; i < 40 && !place; i++) {
          const rx = int(r, -8, 8), ry = int(r, -8, 8);
          if (!first) first = [rx, ry];
          const bl = genres.blend(rx * N + 8, ry * N + 8, h.since);
          if (bl && bl.top === h.genre) place = [rx, ry];
        }
        const [rx, ry] = place ?? first!;
        const placeName = d.regionName(rx, ry);
        const text = h.text.replace('{name}', d.nameFrom(h.names, stream(S, 'history', h.id, 'name'))).replace('{place}', placeName);
        out.push({ id: h.id, genre: h.genre, years, text, rx, ry, place: placeName, words: h.words });
      }
      return out.sort((a, b) => b.years - a.years || (a.id < b.id ? -1 : 1));
    });
  }

  // ---------- the landmark index ----------
  /** What a region declares about itself, so "where is" never scans rooms. */
  function index(rx: number, ry: number): IndexEntry[] {
    return cached('index' + rx + ',' + ry, () => {
      const v = d.versionOfRegion(rx, ry);
      const out: IndexEntry[] = [];
      const id = rx + ',' + ry;
      const s = settlement(rx, ry);
      if (s) out.push({ id: s.id, type: 'settlement', name: s.name, x: s.x, y: s.y, trade: s.trade.word, words: [s.name.toLowerCase(), s.word, 'village', 'town', 'settlement', 'people', 'inn', 'market', ...s.trade.word.split(' ')] });
      const lm = d.landmarkOf(rx, ry);
      if (lm) out.push({ id: 'lm:' + id, type: 'landmark', name: 'the ' + lm.def.name + ' of ' + d.regionName(rx, ry), x: lm.x, y: lm.y, words: [...lm.def.words, lm.def.name] });
      // the region's water: the first water cell on a spiral from its centre
      if (v >= 2) {
        const cx = rx * N + 8, cy = ry * N + 8;
        outer: for (let rad = 0; rad < 8; rad++) for (let dx = -rad; dx <= rad; dx++) for (let dy = -rad; dy <= rad; dy++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
          const B = d.biomeDef(d.rawBiome(cx + dx, cy + dy));
          if (B.water) { out.push({ id: 'water:' + id, type: 'water', name: 'the ' + B.label + ' of ' + d.regionName(rx, ry), x: cx + dx, y: cy + dy, words: ['water', 'lake', 'river', 'drink', B.label] }); break outer; }
        }
        const D = v >= 8 ? d.dungeonOf?.(rx, ry) : null;
        if (D) out.push({ id: 'dg:' + id, type: 'landmark', name: D.name, x: D.x, y: D.y, words: ['dungeon', 'depths', 'down', D.def.id, D.def.word, ...D.name.toLowerCase().split(' ').filter((w) => w.length > 3)] });
        for (const h of history(v)) if (h.rx === rx && h.ry === ry) out.push({ id: 'hist:' + h.id, type: 'history', name: h.place, x: rx * N + 8, y: ry * N + 8, words: h.words });
      }
      return out;
    });
  }

  /** Index entries within `rad` regions of a cell, nearest first. */
  function near(x: number, y: number, rad: number): (IndexEntry & { d: number })[] {
    const rx = Math.floor(x / N), ry = Math.floor(y / N), out: (IndexEntry & { d: number })[] = [];
    for (let dx = -rad; dx <= rad; dx++) for (let dy = -rad; dy <= rad; dy++) {
      for (const e of index(rx + dx, ry + dy)) out.push({ ...e, d: Math.max(Math.abs(e.x - x), Math.abs(e.y - y)) });
    }
    return out.sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1));
  }

  return { blendAt, genreDef, settlement, settlementAt, roadAt, roadBetween, forceAt, history, index, near };
}
export type Places = ReturnType<typeof createPlaces>;
