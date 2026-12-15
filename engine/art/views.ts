/**
 * The other zoom levels (stage 4): the world map, a region map, the local map,
 * a close-up of one thing, and a portrait of one person. Each is a plain data
 * spec (ArtSpec) sent beside its words (alt), and drawn by renderArt with the
 * same part kits and palettes as scenes. A client never invents what it draws.
 */
import { h32 } from '../hash.js';
import { Canvas, hex, mix, paint, stamp, type RGB } from './sprite.js';
import type { ArtKit } from './kit.js';
import { thingPaint } from './scene.js';

export interface MapSpec {
  view: 'map'; zoom: 'world' | 'region' | 'local';
  /** Cells, one character each, rows from north to south. */
  rows: string[];
  /** What each character is: a palette colour ('#rrggbb'). */
  legend: Record<string, string>;
  /** Pixels per cell. */
  cell: number;
  /** Marks drawn over cells: you, settlements, seats, sites. */
  marks: { x: number; y: number; mark: 'you' | 'settlement' | 'seat' | 'site' | 'rare' }[];
  /** Region or realm borders: cells whose east or south edge is a border. */
  borders?: string[];
}
export interface CloseupSpec { view: 'closeup'; id: string; kind: string; tags: string[]; fixture: boolean; state: string | null; marks: string[]; genre: string | null; /** The version of the place it was seen in (stage 5); absent means 4. */ v?: number; /** Version 21: the colour its name gives it. */ hue?: string }
export interface PortraitSpec {
  view: 'portrait'; id: string; body: string; cloak: number; ill: boolean;
  /** -1 cold, 0 even, 1 warm: how they feel about you. */
  mood: number; genre: string | null; tint: string | null;
  /** The version of the place they were met in (stage 5); absent means 4. */
  v?: number;
  /** Stage 6, your own reflection: skin, hair (null for none) and eye colours as #rrggbb. */
  skin?: string; hair?: string | null; eyes?: string | null;
}
export type ArtSpec = MapSpec | CloseupSpec | PortraitSpec;

export const ART_SIZE = 48;

export function renderArt(spec: ArtSpec, kit: ArtKit, frame = 0): { w: number; h: number; d: Uint8ClampedArray } {
  if (spec.view === 'map') return renderMap(spec, kit);
  if (spec.view === 'closeup') return renderCloseup(spec, kit.at(spec.v ?? 4), frame);
  return renderPortrait(spec, kit.at(spec.v ?? 4));
}

export function renderMap(m: MapSpec, kit: ArtKit): { w: number; h: number; d: Uint8ClampedArray } {
  const cols = m.rows[0]?.length ?? 0, s = m.cell;
  const cv = new Canvas(cols * s, m.rows.length * s);
  const C = kit.map();
  m.rows.forEach((row, j) => {
    for (let i = 0; i < cols; i++) {
      const col = hex(m.legend[row[i]!] ?? '#1a1a22');
      for (let v = 0; v < s; v++) for (let u = 0; u < s; u++) {
        const n = (h32(i + ',' + j + ':' + u + ',' + v) % 5) - 2;
        cv.set(i * s + u, j * s + v, [col[0] + n * 2, col[1] + n * 2, col[2] + n * 2]);
      }
      const b = m.borders?.[j]?.[i];
      if (b === 'e' || b === 'b') for (let v = 0; v < s; v++) cv.set(i * s + s - 1, j * s + v, C.border ?? [42, 32, 24]);
      if (b === 's' || b === 'b') for (let u = 0; u < s; u++) cv.set(i * s + u, j * s + s - 1, C.border ?? [42, 32, 24]);
    }
  });
  for (const mk of m.marks) {
    const c = C[mk.mark] ?? [255, 255, 255], x = mk.x * s, y = mk.y * s;
    if (mk.mark === 'you') youMark(cv, x, y, s, c);
    else if (mk.mark === 'seat') { cv.rect(x + 1, y + 1, Math.max(1, s - 2), Math.max(1, s - 2), c); cv.set(x + Math.floor(s / 2), y, c); }
    else if (mk.mark === 'rare') cv.set(x + Math.floor(s / 2), y + Math.floor(s / 2), c);
    else if (s >= 8 && mk.mark === 'settlement') houseMark(cv, x, y, s, c);
    else if (s >= 8 && mk.mark === 'site') { const m = s / 2 - 0.5; for (let v = 0; v < s; v++) for (let u = 0; u < s; u++) { const d = Math.abs(u - m) + Math.abs(v - m); if (d <= s / 2 - 1) cv.set(x + u, y + v, d <= s / 2 - 2.5 ? c : [20, 16, 14]); } }
    else cv.rect(x + Math.floor(s / 4), y + Math.floor(s / 4), Math.max(1, Math.ceil(s / 2)), Math.max(1, Math.ceil(s / 2)), c);
  }
  return { w: cv.w, h: cv.h, d: cv.d };
}

/**
 * You are here: a round pin, light with a dark rim so it stands out on any
 * land, with the palette's colour at its heart. Small maps get a smaller pin.
 */
function youMark(cv: Canvas, x: number, y: number, s: number, heart: RGB): void {
  const r = Math.max(2, Math.floor(s / 2) + 1), cx = x + s / 2 - 0.5, cy = y + s / 2 - 0.5;
  for (let v = -r - 1; v <= s + r; v++) for (let u = -r - 1; u <= s + r; u++) {
    // squared distances only, so every engine draws the same pin
    const px = x + u, py = y + v, d2 = (px - cx) * (px - cx) + (py - cy) * (py - cy);
    if (d2 <= (r - 1.2) * (r - 1.2)) cv.set(px, py, d2 <= (r / 2.5) * (r / 2.5) ? heart : [250, 246, 232]);
    else if (d2 <= (r + 0.3) * (r + 0.3)) cv.set(px, py, [20, 16, 14]);
  }
}

/** A settlement on a big enough map: a little house, a pointed roof over a wall with a door. */
function houseMark(cv: Canvas, x: number, y: number, s: number, wall: RGB): void {
  const roof: RGB = [150, 60, 40], dark: RGB = [20, 16, 14], mid = (s - 1) / 2, eave = Math.floor(s * 0.45);
  for (let v = 1; v < s; v++) for (let u = 1; u < s - 1; u++) {
    if (v <= eave) { const w = v * (mid / eave); if (Math.abs(u - mid) <= w) cv.set(x + u, y + v, Math.abs(u - mid) > w - 1 ? dark : roof); }
    else cv.set(x + u, y + v, u === 1 || u === s - 2 || v === s - 1 ? dark : Math.abs(u - mid) < 1 && v > s - 4 ? dark : wall);
  }
}

export function renderCloseup(c: CloseupSpec, kit: ArtKit, frame = 0): { w: number; h: number; d: Uint8ClampedArray } {
  const cv = new Canvas(ART_SIZE, ART_SIZE), G = kit.genre(c.genre);
  // a plain ground to set it on, lit from the top left
  for (let y = 0; y < ART_SIZE; y++) for (let x = 0; x < ART_SIZE; x++) {
    const k = 0.55 + 0.35 * (1 - (x + y) / (2 * ART_SIZE));
    const n = (h32('ground:' + x + ',' + y, h32(c.id)) % 7) - 3;
    cv.set(x, y, [70 * k + n, 66 * k + n, 60 * k + n]);
  }
  cv.wash(G.wash, G.strength);
  const P = kit.thingPart(c.kind, c.tags, c.fixture);
  const s = Math.max(1, Math.floor((ART_SIZE - 6) / Math.max(P.w, P.h)));
  stamp(cv, P, ART_SIZE / 2, ART_SIZE - Math.floor((ART_SIZE - P.h * s) / 2), thingPaint(kit, P, c, G.accent), { scale: s, frame, texture: h32(c.id) });
  const marks = [...(c.state ? ['state:' + c.state] : []), ...c.marks];
  marks.forEach((m, i) => { const O = kit.part('overlay:' + m); if (O) stamp(cv, O, 4 + i * 18, 4, paint({ ramp: kit.ramp(['remains']), a: G.accent }), { scale: 2, frame, anchor: 'topleft' }); });
  return { w: cv.w, h: cv.h, d: cv.d };
}

/** The layers a portrait is made of, chosen by the person's own id and what is true of them. */
export function portraitLayers(p: PortraitSpec, kit: ArtKit): string[] {
  const h = h32(p.id);
  const pick = (layer: string, n: number) => { const opts = kit.kit('portrait').filter((x) => x.layer === layer); return opts.length ? opts[(h >>> n) % opts.length]!.id : null; };
  let hat = p.body === 'armour' ? 'portrait:hat:helm' : p.body === 'robe' ? 'portrait:hat:hood' : p.body === 'rags' ? ((h & 1) ? 'portrait:hat:mask' : 'portrait:hat:scarf') : ((h & 2) ? 'portrait:hat:cap' : 'portrait:hat:none');
  if (p.hair === null) hat = 'portrait:hat:none';
  const mouth = p.mood > 0 ? 'portrait:mouth:smile' : p.mood < 0 ? 'portrait:mouth:frown' : 'portrait:mouth:flat';
  const hair = p.hair === null ? 'portrait:hair:bald' : pick('hair', 6);
  return ['portrait:collar', pick('face', 0), pick('eyes', 3), mouth, hair, hat].filter((x): x is string => !!x && !!kit.part(x));
}

export function renderPortrait(p: PortraitSpec, kit: ArtKit): { w: number; h: number; d: Uint8ClampedArray } {
  const cv = new Canvas(ART_SIZE, ART_SIZE), G = kit.genre(p.genre), P = kit.people(), h = h32(p.id);
  const tint: RGB = p.tint ? hex(p.tint) : G.accent;
  for (let y = 0; y < ART_SIZE; y++) for (let x = 0; x < ART_SIZE; x++) cv.set(x, y, mix(mix(tint, [20, 18, 24], 0.55), [0, 0, 0], y / (ART_SIZE * 2.5)));
  const skin = p.skin ? hex(p.skin) : P.skin[h % P.skin.length]!;
  const pt = paint({ s: p.ill ? mix(skin, [120, 170, 90], 0.45) : skin, h: p.hair ? hex(p.hair) : P.hair[(h >>> 4) % P.hair.length]!, c: P.cloak[p.cloak % P.cloak.length] ?? P.cloak[0]!, a: tint, ramp: kit.ramp(['metal']) });
  const eyes = p.eyes ? paint({ ...pt, k: hex(p.eyes) }) : pt;
  for (const id of portraitLayers(p, kit)) stamp(cv, kit.part(id)!, 0, 0, id.startsWith('portrait:eyes:') ? eyes : pt, { scale: 3, anchor: 'topleft' });
  if (p.ill) { const O = kit.part('overlay:sick'); if (O) stamp(cv, O, 30, 2, paint({ g: [150, 210, 90] }), { scale: 2, anchor: 'topleft' }); }
  return { w: cv.w, h: cv.h, d: cv.d };
}
