/**
 * World time comes from one authoritative clock, not from commands.
 *
 * The prototype moved time on 30 minutes per command, which can't work once
 * many people share a world. Here the server's clock (milliseconds) is the only
 * source of time; world time is derived from it, the same for everyone.
 *
 *   until HASTE_FROM_MS:  1 real second = 12 world seconds, 1 world day = 2 real hours
 *   from HASTE_FROM_MS:   1 real second = 36 world seconds, 1 world day = 40 real minutes
 *
 * The engine never reads real time. It reads a clock's milliseconds (world-clock
 * milliseconds), and 12 world seconds pass in each of those. `worldClock` turns the
 * server's real time into world-clock time: the same until HASTE_FROM_MS, then
 * HASTE times as fast. So the world sped up without its date jumping, and every
 * duration in the engine (a day, a week, a cooldown) stayed the same in world time.
 * Anything about real time (rate limits, dates in an audit log, how long a person
 * was away) uses `systemClock` instead.
 *
 * Time dilation (stage 7): when a region's compute budget is exceeded its clock
 * runs slower for everyone in it, like EVE's Time Dilation. `rate` below is the
 * hook for that; today it is always 1.
 */

export interface Clock {
  /** Milliseconds since the Unix epoch, from the authority (the server, or the browser in local mode). */
  now(): number;
}

export const systemClock: Clock = { now: () => Date.now() };

/** The moment the world clock began to run faster: 2026-12-16T00:00:00Z. Never change it. */
export const HASTE_FROM_MS = Date.UTC(2026, 11, 16, 0, 0, 0);
/** How much faster the world clock runs from then: a world day in 40 real minutes, not 2 hours. */
export const HASTE = 3;

/** World-clock milliseconds for a moment of real time. */
export function hasten(realMs: number): number {
  return realMs < HASTE_FROM_MS ? realMs : HASTE_FROM_MS + (realMs - HASTE_FROM_MS) * HASTE;
}

/** A clock in world-clock time over a clock in real time. */
export function hastened(real: Clock): Clock {
  return { now: () => hasten(real.now()) };
}

/** The world clock: what games, shared worlds and shards read unless they're given another. */
export const worldClock: Clock = hastened(systemClock);

/** A clock that only moves when told to (tests and simulated play). */
export function manualClock(start = WORLD_EPOCH_MS): Clock & { advance(ms: number): void; set(ms: number): void } {
  let t = start;
  return { now: () => t, advance: (ms) => { t += ms; }, set: (ms) => { t = ms; } };
}

/** World time zero: 2026-01-01T06:00:00Z is dawn of day 0. */
export const WORLD_EPOCH_MS = Date.UTC(2026, 0, 1, 0, 0, 0);
/** World seconds per real second. */
export const WORLD_TIME_SCALE = 12;
/** The world clock starts at 06:00 so a new world opens in the morning. */
const START_MINUTE = 6 * 60;

/** Whole world minutes since the world epoch. `rate` is the region's dilation (1 = normal). */
export function worldMinutes(clockMs: number, rate = 1): number {
  return START_MINUTE + Math.floor(((clockMs - WORLD_EPOCH_MS) * WORLD_TIME_SCALE * rate) / 60000);
}

export function worldHour(clockMs: number, rate = 1): number {
  const m = worldMinutes(clockMs, rate);
  return (((Math.floor(m / 60)) % 24) + 24) % 24;
}

export type Phase = 'night' | 'dawn' | 'day' | 'dusk';
export function phaseOf(hour: number): Phase {
  return hour >= 22 || hour < 5 ? 'night' : hour < 7 ? 'dawn' : hour < 18 ? 'day' : 'dusk';
}

/** World-clock milliseconds a number of world minutes takes (real milliseconds before HASTE_FROM_MS, a third of that after). */
export function realMsFor(worldMins: number): number {
  return (worldMins * 60000) / WORLD_TIME_SCALE;
}
