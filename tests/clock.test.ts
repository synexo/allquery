/**
 * The world clock (engine/clock.ts): from HASTE_FROM_MS it runs HASTE times as fast, so a world day passes in
 * 40 real minutes, not 2 hours. The date never jumps, durations in world time stay as they were, and real-time
 * matters (who is online, rate limits, load) keep to real time.
 */
import { describe, it, expect } from 'vitest';
import { HASTE, HASTE_FROM_MS, hasten, hastened, manualClock, worldMinutes, worldClock, realMsFor, WORLD_EPOCH_MS } from '../engine/clock.js';
import { createSharedWorld, newWorldSave } from '../engine/index.js';
import { coreRegistry, coreSystems } from './lib/helpers.js';


describe('the world clock', () => {
  it('is real time until the switch, and three times as fast after it', () => {
    expect(HASTE).toBe(3);
    for (const t of [WORLD_EPOCH_MS, HASTE_FROM_MS - 1, HASTE_FROM_MS]) expect(hasten(t)).toBe(t);
    expect(hasten(HASTE_FROM_MS + 60_000)).toBe(HASTE_FROM_MS + 180_000);
  });
  it('never jumps at the switch, and a world day takes 40 real minutes after it', () => {
    const at = (real: number) => worldMinutes(hasten(real));
    expect(at(HASTE_FROM_MS + 1) - at(HASTE_FROM_MS - 1)).toBeLessThanOrEqual(1);
    expect(at(HASTE_FROM_MS + 40 * 60_000) - at(HASTE_FROM_MS)).toBe(24 * 60);
    expect(at(HASTE_FROM_MS) - at(HASTE_FROM_MS - 2 * 3_600_000)).toBe(24 * 60);
  });
  it('a turn every 15 real seconds is ten world minutes', () => {
    const t = HASTE_FROM_MS + 3_600_000;
    expect(worldMinutes(hasten(t + 15_000)) - worldMinutes(hasten(t))).toBe(9);
    expect(realMsFor(10)).toBe(50_000);
  });
  it('is never behind real time, and the default clock is it', () => {
    const real = manualClock(HASTE_FROM_MS + 1000), w = hastened(real);
    expect(w.now()).toBe(HASTE_FROM_MS + 3000);
    expect(worldClock.now()).toBeGreaterThanOrEqual(Date.now() - 1000);
  });
  it('a shared world counts who is online by real time, not the world clock', () => {
    const real = manualClock(HASTE_FROM_MS + 1000), w = createSharedWorld(newWorldSave('clock-online'), { registry: coreRegistry(), systems: coreSystems, clock: hastened(real), realClock: real });
    w.join('ana', 'Ana');
    w.join('bo', 'Bo');
    real.advance(9 * 60_000); // nine real minutes, 27 on the world clock: still online (ONLINE_MS is ten real minutes)
    expect(w.isOnline('ana')).toBe(true);
    real.advance(2 * 60_000);
    expect(w.isOnline('ana')).toBe(false);
  });
});
