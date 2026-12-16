/**
 * Quality of made things and works of art (generator v35).
 *
 * Something made comes out rough, plain, fine or a masterwork: the maker's skill, plus anything the materials add,
 * plus a roll on the `quality` stream keyed by what was made (so a replay makes the same thing). A masterwork needs
 * skill MASTER_SKILL or more. Shops pay more for better things (town.ts), examine names the quality, and a masterwork
 * work of art is a deed people talk about (systems/lore.ts).
 */
import { int, stream } from './streams.js';

export const QUALITY_V = 35;
export const QUALITIES = ['rough', 'plain', 'fine', 'masterwork'] as const;
export type Quality = 0 | 1 | 2 | 3;
/** The least skill for a masterwork, and the scores for plain, fine and a masterwork (skill plus a roll of 0 to 5). */
export const MASTER_SKILL = 4, PLAIN_AT = 3, FINE_AT = 6, MASTER_AT = 9;
/** What each quality does to a price: a rough thing fetches less, a masterwork three times as much. */
export const QUALITY_PRICE = [0.6, 1, 1.5, 3];

/** The quality of the thing with this key, made at this skill (and a bonus from its materials). Pure. */
export function qualityOf(S: number, key: string, skill: number, bonus = 0): Quality {
  const score = skill + bonus + int(stream(S, 'quality', key, 'roll'), 0, 5);
  return score >= MASTER_AT && skill >= MASTER_SKILL ? 3 : score >= FINE_AT ? 2 : score >= PLAIN_AT ? 1 : 0;
}
export const qualityWord = (q: number) => QUALITIES[Math.max(0, Math.min(3, q))]!;
