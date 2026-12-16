/**
 * Aging and generations (stage 6, version 6).
 *
 * Everyone ages by the world clock (a year is YEAR_DAYS world days).
 *
 * - **People** in version 6 regions have a closed-form life: the year they were
 *   born and how long they live, drawn from their own stream. When a life runs
 *   out, their child takes the house: same household (the same actor id, so the
 *   family keeps its home, its shop, its needs and what it thinks of each player,
 *   its grudges included), a new name from the family's culture, and a new life
 *   drawn on the stream of that generation. Like the chronicle, this is a pure
 *   function of the seed and the day: nobody need watch for it to happen, and the
 *   household is the same whoever comes first. The old know more of the world:
 *   an elder's knowing reaches one region further.
 * - **Players** (`systems/aging.ts`) start young, age, and at the end of their
 *   years their child takes up their life: the same player, so their purse, home,
 *   deposits, debts, companions and standing all pass down.
 *
 * Nothing here pins anything, and nothing is written: a household's generations
 * are computed when read. Age never comes from a fight (the actor rules in CLAUDE.md).
 */
import type { Actor } from './world.js';
import type { GameContext } from './game.js';
import { int, stream } from './streams.js';
import { worldDay } from './calendar.js';
import { YEAR_DAYS } from './chronicle.js';
import type { CultureDef } from './society.js';

export const AGING_V = 6;
/** Years of a life: a person lives SPAN_MIN to SPAN_MAX years; a child is born when the parent is GAP_MIN to GAP_MAX. */
export const SPAN_MIN = 60, SPAN_MAX = 85, GAP_MIN = 22, GAP_MAX = 36;
/** From this age a person counts as old (an elder knows more; an old player tires sooner). */
export const ELDER = 60;
/** The most generations walked (far beyond any world's age; a guard). */
const MAX_GEN = 64;

export const yearOf = (clockMs: number) => Math.floor(worldDay(clockMs) / YEAR_DAYS);

export interface Lineage { gen: number; born: number; dies: number; age: number; name: string }

/** The household's head at this year: which generation, born and dying when (world years), how old, and their name. */
/** Version 44: the version of the region where this person lives (their room is in it), for how their child is named. */
function homeV(c: GameContext, a: Actor): number {
  const [x, y] = a.id.startsWith('actor@') ? a.id.slice(6).split(',').map(Number) as [number, number] : [NaN, NaN];
  return Number.isFinite(x) && Number.isFinite(y) ? c.world.regionOf(x, y).v : 0;
}

export function lineageOf(c: GameContext, a: Actor, year = yearOf(c.clock.now())): Lineage {
  const S = c.world.S;
  let born = -int(stream(S, 'age', a.id, 'born'), 18, 70);
  let dies = born + int(stream(S, 'age', a.id, 'span'), SPAN_MIN, SPAN_MAX);
  let gen = 0;
  while (year >= dies && gen < MAX_GEN) {
    gen += 1;
    born = born + int(stream(S, 'age', a.id + '#' + gen, 'gap'), GAP_MIN, GAP_MAX);
    // a child is never born after the parent died: then they were born in the parent's last year
    born = Math.min(born, dies - 1);
    dies = born + int(stream(S, 'age', a.id + '#' + gen, 'span'), SPAN_MIN, SPAN_MAX);
  }
  let name = a.name;
  if (gen > 0) {
    const C = a.culture ? c.registry.get<CultureDef>('cultures', a.culture) : null;
    if (C) name = c.world.society.personName(C, stream(S, 'age', a.id + '#' + gen, 'name'), homeV(c, a));
  }
  return { gen, born, dies, age: year - born, name };
}

/** Whether a person's household ages here: version 6 games, people in version 6 regions. */
export function ages(c: GameContext, a: Actor): boolean {
  if (c.version < AGING_V || !a.person || !a.id.startsWith('actor@')) return false;
  const [x, y] = a.id.slice(6).split(',').map(Number) as [number, number];
  return c.world.regionOf(x, y).v >= AGING_V;
}

/** The person as they are now: the household's current head, with their age; elders know a region further. */
export function personNow(c: GameContext, a: Actor): Actor {
  if (!ages(c, a)) return a;
  const L = lineageOf(c, a);
  const knows = a.knows !== undefined && L.age >= ELDER ? a.knows + 1 : a.knows;
  return { ...a, name: L.name, age: L.age, gen: L.gen, ...(knows !== undefined ? { knows } : {}) };
}
