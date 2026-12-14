/**
 * The pixel canvas and sprite stamping that every stage 4 picture is made of.
 *
 * A part (packs/parts) is a grid of letters that name colour slots, not
 * colours; a Paint fills the slots. So one stone part paints granite, flint or
 * a crystal, and one roof part takes any culture's tint. Everything here is
 * integer arithmetic and plain multiplication, the same in every browser and
 * in Node (the golden test checks it).
 */
import type { Entry } from '../packs.js';
import { h32 } from '../hash.js';

export type RGB = [number, number, number];

export interface PartDef extends Entry {
  id: string; kit: string; w: number; h: number; rows: string[];
  tags?: string[]; kinds?: string[]; rank?: number;
  roof?: string; body?: string; beast?: string; words?: string[]; mark?: string; layer?: string;
}

/** The colour each slot letter is painted with. */
export interface Paint {
  '1': RGB; '2': RGB; '3': RGB; k: RGB; w: RGB; a: RGB; f: RGB; g: RGB; s: RGB; h: RGB; c: RGB;
}

export const hex = (h: string): RGB => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/** A ramp of three from one colour: lighter, itself, darker. */
export const rampOf = (c: RGB): [RGB, RGB, RGB] => [mix(c, [255, 255, 255], 0.3), c, mix(c, [0, 0, 0], 0.4)];

/** A paint with sensible defaults for every slot; pass what matters. */
export function paint(p: Partial<Paint> & { ramp?: [RGB, RGB, RGB] }): Paint {
  const r = p.ramp ?? [[200, 192, 176], [136, 128, 112], [80, 74, 64]];
  return {
    '1': p['1'] ?? r[0], '2': p['2'] ?? r[1], '3': p['3'] ?? r[2],
    k: p.k ?? [30, 24, 20], w: p.w ?? [250, 248, 240], a: p.a ?? [176, 74, 42],
    f: p.f ?? [255, 160, 48], g: p.g ?? [200, 240, 255], s: p.s ?? [224, 180, 138], h: p.h ?? [58, 42, 26], c: p.c ?? [90, 106, 58],
  };
}

export class Canvas {
  readonly d: Uint8ClampedArray;
  constructor(readonly w: number, readonly h: number, from?: Uint8ClampedArray) {
    this.d = from ? new Uint8ClampedArray(from) : new Uint8ClampedArray(w * h * 4);
  }
  set(x: number, y: number, c: RGB): void {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = 255;
  }
  get(x: number, y: number): RGB {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return [0, 0, 0];
    const i = (y * this.w + x) * 4;
    return [this.d[i]!, this.d[i + 1]!, this.d[i + 2]!];
  }
  /** Blend a colour over a pixel by t (0 keeps the pixel, 1 replaces it). */
  blend(x: number, y: number, c: RGB, t: number): void { this.set(x, y, mix(this.get(x, y), c, t)); }
  rect(x: number, y: number, w: number, h: number, c: RGB): void { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
  /** Wash the whole picture toward a colour. */
  wash(c: RGB, t: number): void {
    if (t <= 0) return;
    for (let i = 0; i < this.d.length; i += 4) {
      this.d[i] = this.d[i]! + (c[0] - this.d[i]!) * t;
      this.d[i + 1] = this.d[i + 1]! + (c[1] - this.d[i + 1]!) * t;
      this.d[i + 2] = this.d[i + 2]! + (c[2] - this.d[i + 2]!) * t;
    }
  }
}

export interface StampOpts {
  /** Whole-pixel scale. */
  scale?: number;
  /** Mirror left to right. */
  flip?: boolean;
  /** Multiply every colour (the time of day's light). */
  light?: RGB;
  /** Light animation frame: flames and glows flicker by it. Frame 0 is the still picture. */
  frame?: number;
  /** Per-pixel texture: a seed for faint variation, so a close-up reads as a material. */
  texture?: number;
  /** Where (x, y) sits on the part: its bottom centre (default) or top left. */
  anchor?: 'bottom' | 'topleft';
}

/** The colour one slot letter becomes at one pixel, flames and glows flickering by frame. */
export function slotColour(ch: string, p: Paint, x: number, y: number, frame: number): RGB | null {
  if (ch === '.') return null;
  const base = p[ch as keyof Paint];
  if (!base) return null;
  if (frame && (ch === 'f' || ch === 'g')) {
    const k = h32('flicker:' + x + ',' + y + ':' + frame) % 3;
    if (ch === 'f') return k === 0 ? mix(base, [255, 240, 160], 0.5) : k === 1 ? base : mix(base, [200, 60, 20], 0.35);
    return k === 0 ? mix(base, [255, 255, 255], 0.4) : base;
  }
  return base;
}

/** Draw a part onto a canvas. */
export function stamp(cv: Canvas, part: PartDef, x: number, y: number, p: Paint, o: StampOpts = {}): void {
  const s = o.scale ?? 1, frame = o.frame ?? 0;
  const x0 = o.anchor === 'topleft' ? x : x - Math.floor((part.w * s) / 2);
  const y0 = o.anchor === 'topleft' ? y : y - part.h * s;
  for (let j = 0; j < part.h; j++) {
    const row = part.rows[j]!;
    for (let i = 0; i < part.w; i++) {
      const ch = row[o.flip ? part.w - 1 - i : i]!;
      let c = slotColour(ch, p, i, j, frame);
      if (!c) continue;
      if (o.light && ch !== 'f' && ch !== 'g' && ch !== 'w') c = [c[0] * o.light[0], c[1] * o.light[1], c[2] * o.light[2]];
      for (let v = 0; v < s; v++) for (let u = 0; u < s; u++) {
        let cc = c;
        if (o.texture !== undefined && ch >= '1' && ch <= '3') {
          const n = (h32('tex:' + (i * s + u) + ',' + (j * s + v), o.texture) % 9) - 4;
          cc = [c[0] + n * 3, c[1] + n * 3, c[2] + n * 3];
        }
        cv.set(x0 + i * s + u, y0 + j * s + v, cc);
      }
    }
  }
}

/** True if a part has any flame or glow letters, which light animation moves. */
export const flickers = (part: PartDef): boolean => part.rows.some((r) => /[fg]/.test(r));
