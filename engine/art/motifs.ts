/**
 * Version 30: what the room's own words name, drawn into its picture.
 *
 * A room says "Gulls cry far out over the water" or "A faint path has been
 * pressed into the grass"; the picture used to show the same heath or shore
 * every time. Parts in the `motif` kit (packs/parts/v30-motifs.json) list the
 * `words` that call them up, the `layer` they go on (sky, air or ground) and
 * how many (`n`). A part with an `effect` is drawn here in code: cloud
 * shadows, mist, a path, black pools, dust, tracks, waves in the grass.
 *
 * Everything is placed by the room's seed and the part's id, so a room looks
 * the same each time it is seen. Integer maths only.
 */
import { Canvas, hex, paint, stamp, type PartDef, type RGB } from './sprite.js';
import type { ArtKit } from './kit.js';
import { h32, rng } from '../hash.js';
import { W, H } from '../render/pixel.js';

export const MOTIF_V = 30;

type Motif = PartDef & { layer?: string; n?: number; effect?: string; colours?: Record<string, string> };

/** The motif parts the words call up, each once, in pack order. */
export function motifsFor(kit: ArtKit, said: string[]): Motif[] {
  const text = said.join(' ').toLowerCase();
  return (kit.kit('motif') as Motif[]).filter((p) => (p.words ?? []).some((w) => text.includes(w.toLowerCase())));
}

/** Where the sky meets the land in the base picture (engine/render/pixel.ts). */
const horizon = (biome: string): number => (biome === 'snow' || biome === 'crags' ? 44 : 52);

export function drawMotifs(cv: Canvas, kit: ArtKit, sc: { biome: string; roomSeed: number; z: number }, said: string[], town: boolean, light: RGB): string[] {
  if (sc.z < 0) return [];
  const hor = horizon(sc.biome), drawn: string[] = [];
  for (const M of motifsFor(kit, said)) {
    if (town && M.layer !== 'sky') continue; // a street covers the ground
    const r = rng(h32(M.id, sc.roomSeed));
    drawn.push(M.id);
    if (M.effect) { effect(cv, M.effect, r, hor, light); continue; }
    const cols: Record<string, RGB> = {};
    for (const [k, v] of Object.entries(M.colours ?? {})) cols[k] = hex(v);
    const p = paint({ ramp: kit.ramp(M.tags ?? ['plain']), ...cols });
    const n = Math.max(1, M.n ?? 1);
    for (let i = 0; i < n; i++) {
      // spread across the width in n bands, so copies never pile up
      const x = Math.round(6 + ((i + r()) / n) * (W - 12));
      const y = M.layer === 'sky' ? Math.round(10 + r() * (hor - 22))
        : M.layer === 'air' ? Math.round(24 + r() * 52)
        : Math.round(hor + 12 + r() * (86 - hor - 12));
      // nearer things are larger; birds and breath are drawn at twice their size to read at all
      const scale = M.layer === 'ground' ? (y > hor + 24 ? 2 : 1) : M.layer === 'sky' || M.id === 'motif:breath' ? 2 : 1;
      stamp(cv, M, x, y, p, { light, scale, flip: r() < 0.5 });
    }
  }
  return drawn;
}

function effect(cv: Canvas, kind: string, r: () => number, hor: number, light: RGB): void {
  const lit = (c: RGB): RGB => [c[0] * light[0], c[1] * light[1], c[2] * light[2]];
  const ground0 = hor + 8;
  if (kind === 'shadows' || kind === 'pools') {
    const n = kind === 'shadows' ? 3 : 4;
    for (let i = 0; i < n; i++) {
      const cx = Math.round(8 + ((i + r()) / n) * (W - 16)), cy = Math.round(ground0 + 6 + r() * (86 - ground0 - 6));
      const rx = kind === 'shadows' ? 12 + r() * 10 : 5 + r() * 5, ry = kind === 'shadows' ? 3 + r() * 2 : 1.5 + r();
      for (let v = -Math.ceil(ry); v <= Math.ceil(ry); v++) for (let u = -Math.ceil(rx); u <= Math.ceil(rx); u++) {
        const d = (u * u) / (rx * rx) + (v * v) / (ry * ry);
        if (d > 1) continue;
        if (kind === 'shadows') cv.blend(cx + u, cy + v, [16, 22, 30], 0.42 * (1 - d * 0.4));
        else cv.set(cx + u, cy + v, lit(v < 0 && d > 0.5 ? [70, 84, 92] : [16, 20, 24]));
      }
    }
    return;
  }
  if (kind === 'mist') {
    for (let y = hor - 6; y < hor + 26; y++) {
      const k = 1 - Math.abs(y - (hor + 8)) / 18;
      if (k <= 0) continue;
      const off = Math.floor(r() * 16);
      for (let x = 0; x < W; x++) if (((x + off) >> 3) % 3 !== 0) cv.blend(x, y, lit([226, 230, 232]), 0.45 * k);
    }
    return;
  }
  if (kind === 'dust') {
    for (let y = 70; y < H; y++) { const k = (y - 70) / (H - 70); for (let x = 0; x < W; x++) if ((x + y) % 2 === 0) cv.blend(x, y, lit([196, 170, 128]), 0.22 * k); }
    return;
  }
  if (kind === 'waves') {
    // brighter bands in the grass where the wind presses it
    for (let i = 0; i < 4; i++) {
      const y0 = ground0 + 4 + i * 8 + Math.floor(r() * 4), x0 = Math.floor(r() * 40);
      for (let x = x0; x < W; x += 1) { const y = y0 + ((x >> 3) % 2); if ((x >> 1) % 3 !== 0) cv.blend(x, y, lit([220, 230, 160]), 0.35); }
    }
    return;
  }
  if (kind === 'path' || kind === 'tracks') {
    // from the foot of the picture toward the horizon, wandering, narrowing
    let x = 40 + r() * 48;
    const end = 30 + r() * 68;
    for (let y = H - 1; y > ground0; y--) {
      const t = (H - 1 - y) / (H - 1 - ground0);
      x += (end - x) * 0.04 + (r() - 0.5) * 1.2;
      const px = Math.round(x);
      if (kind === 'path') {
        const w = Math.max(1, Math.round(6 * (1 - t)));
        for (let u = -w; u <= w; u++) cv.blend(px + u, y, lit([200, 186, 140]), 0.55 - 0.25 * t);
      } else if (y % 4 === 0) {
        cv.set(px - 1, y, lit([60, 52, 44])); cv.set(px + 1, y + 2, lit([60, 52, 44]));
      }
    }
    return;
  }
}

