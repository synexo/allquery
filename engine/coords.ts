/**
 * World coordinates are integers in a fixed, known range.
 *
 * Noise and hashing at absolute coordinates break far from the origin
 * (Minecraft's 32-bit noise overflow made the "Far Lands" at 12.5 million
 * blocks; float jitter shows from about 4,096). Allquery rooms are integer
 * (x, y, z) with |x|, |y| <= COORD_LIMIT and z in [Z_MIN, Z_MAX]. Region and room
 * keys are built from these integers as strings, and the noise divides them by
 * at most 64, so every value stays exact in a double. tests/sweep checks
 * generation at the four corners of the world.
 *
 * Changing these bounds is a generator change: never shrink them.
 */

/** Rooms from the origin to the edge of the world, on each axis (2^20). */
export const COORD_LIMIT = 1_048_576;
export const Z_MIN = -1;
export const Z_MAX = 1;

export function inBounds(x: number, y: number, z: number): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(z)
    && Math.abs(x) <= COORD_LIMIT && Math.abs(y) <= COORD_LIMIT && z >= Z_MIN && z <= Z_MAX;
}
