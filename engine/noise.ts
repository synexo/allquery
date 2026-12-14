/** Value noise sampled at absolute coordinates, so neighbours always agree. */
import { mix, U32 } from './hash.js';

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

function lattice(s: number, ix: number, iy: number): number {
  return mix(mix(s, ix | 0), iy | 0) / U32;
}

export function vnoise(s: number, x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = lattice(s, ix, iy), b = lattice(s, ix + 1, iy), c = lattice(s, ix, iy + 1), d = lattice(s, ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Four-octave fractal noise, stretched to fill [0, 1]. */
export function fbm(s: number, x: number, y: number): number {
  let t = 0, amp = 0.5, f = 1, n = 0;
  for (let o = 0; o < 4; o++) {
    t += amp * vnoise(mix(s, o), x * f, y * f);
    n += amp;
    amp *= 0.5;
    f *= 2;
  }
  return clamp((t / n - 0.5) * 2.1 + 0.5, 0, 1);
}
