/**
 * Genre axes (generator version 2).
 *
 * Genre is not a label on a region. It is a mix read from eight noise fields
 * sampled at absolute coordinates, exactly like elevation and moisture, so it
 * blends smoothly and agrees across region borders. Each field has its own
 * named stream ('genre', 'axis', <name>), so adding an axis never moves another.
 *
 * Genre packs (packs/genres) say how strongly each axis pulls toward them; the
 * blend at a cell is every genre's weight, normalised. Genres are costumes over
 * one set of tags: the terrain underneath is the same field for every genre.
 */
import { streamSeed } from './streams.js';
import { fbm } from './noise.js';
import type { Registry } from './packs.js';
import type { GenreDef } from './types.js';

export const AXES = ['tech', 'magic', 'divinity', 'decay', 'order', 'strangeness', 'sea', 'scale'] as const;
export type Axis = (typeof AXES)[number];
export type AxisValues = Record<Axis, number>;

/** Genre fields vary slowly: a genre covers several regions and fades over two or three. */
export const GENRE_SCALE = 64;
/** Measured mean and spread of fbm, so axis values read in standard units (about -1.9 to 1.9). */
const FBM_MEAN = 0.5, FBM_SD = 0.26;

/** A smooth step from 0 to 1 using only arithmetic (no exp, so every engine agrees). */
export const soft = (u: number): number => 0.5 + u / (2 * (1 + (u < 0 ? -u : u)));

export interface Blend {
  /** Every genre with its share, largest first; shares sum to 1. */
  weights: { id: string; w: number }[];
  /** The leading genre. */
  top: string;
  /** The runner-up, when it holds a real share (a border). */
  second: string | null;
  /** True where two genres meet: the runner-up holds at least 35% of the leader's weight. */
  border: boolean;
}

export function createGenres(S: number, reg: Registry) {
  const seeds = AXES.map((a) => streamSeed(S, 'genre', 'axis', a));
  const memo = new Map<string, AxisValues>();

  /** The eight axis values at a cell, in standard units. Pure: no version, no pin. */
  function axes(x: number, y: number): AxisValues {
    const k = x + ',' + y;
    let a = memo.get(k);
    if (a) return a;
    a = {} as AxisValues;
    AXES.forEach((name, i) => { a![name] = (fbm(seeds[i]!, x / GENRE_SCALE, y / GENRE_SCALE) - FBM_MEAN) / FBM_SD; });
    if (memo.size > 20000) memo.clear();
    memo.set(k, a);
    return a;
  }

  /** How strongly one genre claims a cell, before normalising. */
  function weightOf(g: GenreDef, a: AxisValues): number {
    let w = g.base ?? 1;
    for (const [axis, gain] of Object.entries(g.axes ?? {})) w *= soft((a[axis as Axis] ?? 0) * gain);
    // sharpen, so most places belong clearly to one genre and borders are bands, not everywhere
    const w2 = w * w;
    return w2 * w2 * w2;
  }

  /** The genre blend at a cell for generator version v (genres added later don't exist in older regions). */
  const blends = new Map<string, Blend | null>();
  function blend(x: number, y: number, v: number): Blend | null {
    const k = x + ',' + y + ',' + v;
    let b = blends.get(k);
    if (b === undefined) { b = blendOf(x, y, v); if (blends.size > 50000) blends.clear(); blends.set(k, b); }
    return b;
  }

  function blendOf(x: number, y: number, v: number): Blend | null {
    const gs = reg.at<GenreDef>('genres', v);
    if (!gs.length) return null;
    const a = axes(x, y);
    // From version 5 there are fifteen genres, so each claim is sharpened once more:
    // otherwise most of the world would be borderland.
    const raw = gs.map((g) => { const w = weightOf(g, a); return { id: g.id, w: v >= 5 ? w * w : w }; });
    const total = raw.reduce((s, r) => s + r.w, 0) || 1;
    const weights = raw.map((r) => ({ id: r.id, w: r.w / total })).sort((p, q) => q.w - p.w || (p.id < q.id ? -1 : 1));
    const top = weights[0]!, sec = weights[1];
    const border = !!sec && sec.w >= top.w * 0.35;
    return { weights, top: top.id, second: sec && sec.w >= top.w * 0.2 ? sec.id : null, border };
  }

  /** A genre's share at a cell (0 where it has none). */
  function share(x: number, y: number, v: number, id: string): number {
    return blend(x, y, v)?.weights.find((w) => w.id === id)?.w ?? 0;
  }

  return { axes, blend, share };
}
export type Genres = ReturnType<typeof createGenres>;
