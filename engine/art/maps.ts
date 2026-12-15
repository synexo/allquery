/**
 * Maps at every zoom (stage 4): the rooms around you, the regions of your
 * realm, and the realms of the world. Each map shows only what the player has
 * seen or been told, so a map never spoils what lies beyond, and never reads a
 * region nobody has drawn (which would pin it). Each comes with its words.
 */
import type { GameContext } from '../game.js';
import { REALM_SIZE } from '../society.js';
import { compass, list } from '../text.js';
import type { MapSpec } from './views.js';
import type { ArtKit } from './kit.js';
import type { RGB } from './sprite.js';

export type Zoom = 'local' | 'region' | 'world';
const LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const toHex = (c: RGB) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

/** Regions with a seen room in them, and regions the player was told of. */
function knownRegions(c: GameContext): { seen: Set<string>; told: Set<string> } {
  const N = c.regionSize, seen = new Set<string>(), told = new Set<string>();
  for (const k of Object.keys(c.player.seen)) { const [x, y] = k.split(',').map(Number) as [number, number]; seen.add(Math.floor(x / N) + ',' + Math.floor(y / N)); }
  for (const id of Object.keys(c.player.known ?? {})) { const m = /^[a-z]+:(-?\d+),(-?\d+)$/.exec(id); if (m) told.add(m[1] + ',' + m[2]); }
  return { seen, told };
}

function legendFor(kit: ArtKit, colours: Map<string, RGB>): { legend: Record<string, string>; letter: (key: string) => string } {
  const legend: Record<string, string> = { ' ': toHex(kit.map().unknown ?? [26, 26, 34]) };
  const letters = new Map<string, string>();
  const letter = (key: string) => {
    let l = letters.get(key);
    if (!l) { l = LETTERS[letters.size % LETTERS.length]!; letters.set(key, l); legend[l] = toHex(colours.get(key) ?? [128, 128, 128]); }
    return l;
  };
  return { legend, letter };
}

/** The rooms around you: what you have walked, coloured by the land. */
export function localMap(c: GameContext, kit: ArtKit): { spec: MapSpec; alt: string } {
  const [px, py] = c.pos(), W = c.world;
  const colours = new Map<string, RGB>([['road', kit.map().road ?? [200, 168, 112]]]);
  const { legend, letter } = legendFor(kit, colours);
  const rows: string[] = [], marks: MapSpec['marks'] = [];
  let j = 0, roads = 0;
  for (let y = py + 5; y >= py - 5; y--, j++) {
    let row = '';
    for (let x = px - 9, i = 0; x <= px + 9; x++, i++) {
      const near = Math.max(Math.abs(x - px), Math.abs(y - py)) <= 1;
      if (!c.player.seen[x + ',' + y + ',0'] && !near) { row += ' '; continue; }
      const v2 = c.version >= 2 && W.regionOf(x, y).v >= 2;
      if (v2 && W.places.roadAt(x, y) && !W.places.settlementAt(x, y)) { row += letter('road'); roads++; }
      else { const b = W.biomeAt(x, y); colours.set(b, kit.biome(b)); row += letter(b); }
      if (x === px && y === py) marks.push({ x: i, y: j, mark: 'you' });
      else if (v2 && W.places.settlementAt(x, y)) marks.push({ x: i, y: j, mark: 'settlement' });
      else if (W.siteAt(x, y)) marks.push({ x: i, y: j, mark: 'site' });
    }
    rows.push(row);
  }
  const towns = marks.filter((m) => m.mark === 'settlement').length, sites = marks.filter((m) => m.mark === 'site').length;
  const parts = [towns ? towns + ' settlement ' + (towns === 1 ? 'square' : 'squares') : '', sites ? sites + (sites === 1 ? ' site' : ' sites') : '', roads ? 'roads' : ''].filter(Boolean);
  const cut = crop(rows, marks, 9, 5);
  return { spec: { view: 'map', zoom: 'local', rows: cut.rows, legend, cell: 8, marks: cut.marks }, alt: 'A map of the rooms around you' + (parts.length ? ': ' + list(parts) + ' in sight' : '') + '.' };
}

/**
 * Cut a map down to the cells drawn, so it is not mostly empty, but never
 * smaller than minW by minH cells (grown evenly around what is drawn).
 */
export function crop(rows: string[], marks: MapSpec['marks'], minW: number, minH: number): { rows: string[]; marks: MapSpec['marks'] } {
  const H = rows.length, W = rows[0]?.length ?? 0;
  let top = H, bottom = -1, left = W, right = -1;
  rows.forEach((row, j) => { for (let i = 0; i < W; i++) if (row[i] !== ' ') { top = Math.min(top, j); bottom = Math.max(bottom, j); left = Math.min(left, i); right = Math.max(right, i); } });
  if (bottom < 0) return { rows, marks };
  const grow = (a: number, b: number, min: number, max: number): [number, number] => {
    while (b - a + 1 < Math.min(min, max)) { if (a > 0) a--; if (b - a + 1 < min && b < max - 1) b++; }
    return [a, b];
  };
  [left, right] = grow(left, right, minW, W);
  [top, bottom] = grow(top, bottom, minH, H);
  return {
    rows: rows.slice(top, bottom + 1).map((r) => r.slice(left, right + 1)),
    marks: marks.filter((m) => m.x >= left && m.x <= right && m.y >= top && m.y <= bottom).map((m) => ({ ...m, x: m.x - left, y: m.y - top })),
  };
}

/** The regions of your realm and those around it: realm borders, seats and the settlements you know. */
export function regionMap(c: GameContext, kit: ArtKit): { spec: MapSpec; alt: string } {
  const [px, py] = c.pos(), W = c.world, N = c.regionSize, S = W.society;
  const prx = Math.floor(px / N), pry = Math.floor(py / N), R = 4;
  const { seen, told } = knownRegions(c);
  const colours = new Map<string, RGB>();
  const { legend, letter } = legendFor(kit, colours);
  const rows: string[] = [], borders: string[] = [], marks: MapSpec['marks'] = [];
  const named: string[] = [];
  for (let j = 0, ry = pry + R; ry >= pry - R; ry--, j++) {
    let row = '', brow = '';
    for (let i = 0, rx = prx - R; rx <= prx + R; rx++, i++) {
      const k = rx + ',' + ry, isSeen = seen.has(k);
      if (isSeen) { const b = W.biomeAt(rx * N + N / 2, ry * N + N / 2); colours.set(b, kit.biome(b)); row += letter(b); } else row += ' ';
      // borders only between regions the player has seen, so no realm is told by its shape
      const realm = isSeen ? S.realmOf(rx, ry).id : null;
      const east = isSeen && seen.has(rx + 1 + ',' + ry) && S.realmOf(rx + 1, ry).id !== realm;
      const south = isSeen && seen.has(rx + ',' + (ry - 1)) && S.realmOf(rx, ry - 1).id !== realm;
      brow += east && south ? 'b' : east ? 'e' : south ? 's' : '.';
      if (rx === prx && ry === pry) marks.push({ x: i, y: j, mark: 'you' });
      else if (isSeen || told.has(k)) {
        const st = W.places.settlement(rx, ry);
        if (isSeen && S.realmOf(rx, ry).seat[0] === rx && S.realmOf(rx, ry).seat[1] === ry) marks.push({ x: i, y: j, mark: 'seat' });
        else if (st && (isSeen || c.player.known?.[st.id])) { marks.push({ x: i, y: j, mark: 'settlement' }); if (named.length < 3) named.push(st.name + ' to the ' + compass(rx - prx, ry - pry)); }
      }
    }
    rows.push(row); borders.push(brow);
  }
  const realm = S.realmOf(prx, pry);
  let alt = 'A map of the regions around you. You are in ' + W.regionName(prx, pry) + ', in ' + realm.title + '.';
  if (named.length) alt += ' Settlements you know: ' + list(named) + '.';
  return { spec: { view: 'map', zoom: 'region', rows, legend, cell: 6, marks, borders }, alt };
}

/** The realms of the world you have been in, coloured by their kind of land, with their seats. */
export function worldMap(c: GameContext, kit: ArtKit): { spec: MapSpec; alt: string } {
  const [px, py] = c.pos(), W = c.world, N = c.regionSize, S = W.society;
  const pbx = Math.floor(px / N / REALM_SIZE), pby = Math.floor(py / N / REALM_SIZE), R = 7;
  const { seen } = knownRegions(c);
  const realms = new Set<string>();
  for (const k of seen) { const [rx, ry] = k.split(',').map(Number) as [number, number]; realms.add(Math.floor(rx / REALM_SIZE) + ',' + Math.floor(ry / REALM_SIZE)); }
  const colours = new Map<string, RGB>();
  const { legend, letter } = legendFor(kit, colours);
  const rows: string[] = [], marks: MapSpec['marks'] = [], visited: string[] = [];
  for (let j = 0, by = pby + R; by >= pby - R; by--, j++) {
    let row = '';
    for (let i = 0, bx = pbx - R; bx <= pbx + R; bx++, i++) {
      if (!realms.has(bx + ',' + by)) { row += ' '; continue; }
      const realm = S.realmAt(bx, by);
      colours.set(realm.genre, kit.genre(realm.genre).map);
      row += letter(realm.genre);
      if (bx === pbx && by === pby) marks.push({ x: i, y: j, mark: 'you' });
      else { marks.push({ x: i, y: j, mark: 'seat' }); visited.push(realm.name); }
    }
    rows.push(row);
  }
  const here = S.realmAt(pbx, pby);
  let alt = 'A map of the world as you know it. You are in ' + here.title + '.';
  alt += visited.length ? ' You have also been in ' + list(visited.slice(0, 4)) + (visited.length > 4 ? ' and ' + (visited.length - 4) + ' more' : '') + '.' : ' You have been in no other realm yet.';
  return { spec: { view: 'map', zoom: 'world', rows, legend, cell: 6, marks }, alt };
}

export function mapAt(c: GameContext, kit: ArtKit, zoom: Zoom) {
  return zoom === 'world' ? worldMap(c, kit) : zoom === 'region' ? regionMap(c, kit) : localMap(c, kit);
}
