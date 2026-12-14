/**
 * Where people are through the day (stage 3, packs/schedules).
 *
 * A person's place in the world never moves: their room is their home or
 * workplace. A schedule says, for each part of the day, whether they are in
 * and working, in but resting, or out (in the fields, at the square), so the
 * smith's door is shut at night and the farmer is out at noon.
 */
import type { Registry } from './packs.js';
import type { ScheduleDef, Whereabouts } from './types.js';
import type { Actor } from './world.js';
import type { Phase } from './clock.js';

export function whereabouts(reg: Registry, job: string | undefined, phase: Phase): Whereabouts {
  if (!job) return 'work';
  const S = reg.all<ScheduleDef>('schedules').find((s) => s.jobs.includes(job));
  return S ? S[phase] : 'work';
}

/** Is this person in their room now? Only version 3 people in version 3 places keep hours. */
export function isIn(reg: Registry, a: Actor, phase: Phase, regionV: number, gameV: number): boolean {
  if (gameV < 3 || regionV < 3 || !a.person) return true;
  const w = whereabouts(reg, a.person, phase);
  return w === 'home' || w === 'work';
}

export const awayWord = (w: Whereabouts) => (w === 'field' ? 'out working the land' : w === 'square' ? 'away at the square' : 'out');
