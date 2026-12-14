/**
 * Named random streams.
 *
 * Rule: no system ever draws from a shared sequence of random numbers. Every
 * draw comes from its own stream, named by
 *
 *     hash(worldSeed, system, entity, purpose)
 *
 * so adding a new system (or a new purpose inside a system) creates a new
 * stream and leaves every existing draw exactly as it was. A stream is fixed
 * forever once a generator version that uses it has shipped: never add,
 * remove or reorder draws inside an existing stream. Add a new purpose instead.
 */
import { h32, rng, type Rng } from './hash.js';

export type EntityId = string | number;

/** The 32-bit seed of a named stream. */
export function streamSeed(worldSeed: number, system: string, entity: EntityId, purpose: string): number {
  return h32(system + '␟' + String(entity) + '␟' + purpose, worldSeed);
}

/** A random source for one (system, entity, purpose). */
export function stream(worldSeed: number, system: string, entity: EntityId, purpose: string): Rng {
  return rng(streamSeed(worldSeed, system, entity, purpose));
}

/** One float in [0, 1) from a stream, for single draws. */
export function draw(worldSeed: number, system: string, entity: EntityId, purpose: string): number {
  return stream(worldSeed, system, entity, purpose)();
}

/** The world seed number for a seed text. */
export function worldSeedOf(seedText: string): number {
  return h32(String(seedText), 0x51ed);
}

// ---- small helpers over an Rng ----
export const pick = <T>(r: Rng, a: readonly T[]): T => a[Math.floor(r() * a.length)]!;
export const chance = (r: Rng, p: number): boolean => r() < p;
export const int = (r: Rng, a: number, b: number): number => a + Math.floor(r() * (b - a + 1));

/** Weighted pick. Weights default to 1. */
export function pickWeighted<T extends { weight?: number }>(r: Rng, items: readonly T[]): T {
  let total = 0;
  for (const it of items) total += it.weight ?? 1;
  let x = r() * total;
  for (const it of items) {
    x -= it.weight ?? 1;
    if (x < 0) return it;
  }
  return items[items.length - 1]!;
}
