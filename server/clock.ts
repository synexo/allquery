/**
 * The world clock the server runs on (#240). By default the engine's `worldClock`, on real time. For tests and staging,
 * `ALLQUERY_CLOCK_FROM` (an ISO date) starts the world's real time at that moment, running on in real time from there,
 * so a test's world never falls on a day that the real date happens to bring (an outbreak, a festival). The shift is
 * kept in `ALLQUERY_CLOCK_SHIFT_MS` once worked out, so shard workers started later read the same clock.
 */
import { hasten, worldClock, type Clock } from '../engine/index.js';

function shiftMs(): number {
  const kept = process.env.ALLQUERY_CLOCK_SHIFT_MS;
  if (kept !== undefined && kept !== '' && Number.isFinite(Number(kept))) return Number(kept);
  const from = process.env.ALLQUERY_CLOCK_FROM;
  if (!from) return 0;
  const at = Date.parse(from);
  if (!Number.isFinite(at)) throw new Error('ALLQUERY_CLOCK_FROM is not a date: ' + from);
  const shift = Date.now() - at;
  process.env.ALLQUERY_CLOCK_SHIFT_MS = String(shift);
  return shift;
}

/** The server's world clock: the engine's, or the real clock shifted to ALLQUERY_CLOCK_FROM, then hastened. */
export function serverWorldClock(): Clock {
  const shift = shiftMs();
  return shift ? { now: () => hasten(Date.now() - shift) } : worldClock;
}
