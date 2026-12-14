/**
 * Integer hashing and seeded randomness.
 *
 * Everything here uses only 32-bit integer maths (Math.imul, shifts, xor) and
 * one division by 2^32, so the results are bit-identical in every JavaScript
 * engine. Never use Math.random, Math.sin, Math.cos, Math.atan2 or other
 * functions whose last bits can differ between engines in generation code.
 */

export const U32 = 4294967296;

/** 32-bit string hash (murmur-style mix). */
export function h32(str: string, seed = 0): number {
  let h = ((seed >>> 0) ^ 0x9e3779b9) >>> 0;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 0x85ebca6b);
    h = (h << 13) | (h >>> 19);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Mix two 32-bit integers into one. */
export function mix(a: number, b: number): number {
  let h = Math.imul((a ^ 0x27d4eb2d) >>> 0, 0x165667b1) ^ (b | 0);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return h >>> 0;
}

/** A random number source: call it for a float in [0, 1). */
export type Rng = () => number;

/** mulberry32: a small, fast generator over one 32-bit state. */
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / U32;
  };
}

/** Hash any JSON-able value to 8 hex characters (used by snapshots and golden tests). */
export function hashValue(value: unknown): string {
  const s = typeof value === 'string' ? value : stableStringify(value);
  return h32(s, 0x5eed).toString(16).padStart(8, '0') + h32(s, 0xa11).toString(16).padStart(8, '0');
}

/** JSON.stringify with sorted object keys, so equal values always give equal text. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']';
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).filter((k) => obj[k] !== undefined).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + stableStringify(obj[k])).join(',') + '}';
}
