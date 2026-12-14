/**
 * Actor tiers (stage 3): background, detailed and near-player people.
 *
 * - Background: generated from the seed, nothing stored. Most people, always.
 * - Detailed: someone the world has a record about (an opinion of a player, a
 *   need met or failed, letters, a shop's till). Their facts are deltas.
 * - Near-player: someone who remembers particular things a player did to them
 *   and speaks of them. They are promoted by what happened (being saved, being
 *   wronged) and demoted back to detailed when a long time passes untouched.
 *
 * Memory and promotion run only when the game's `actorMemory` switch is on.
 * It is off by default: the design doc asks for a patent lawyer to compare
 * this with the Nemesis patent before it ships. With the switch off nothing
 * here records anything, and every person is background or detailed.
 */
import type { GameContext } from './game.js';
import type { Actor } from './world.js';
import { realMsFor } from './clock.js';

export type Tier = 'background' | 'detailed' | 'near-pc';
export interface Memory { t: number; pid: string; what: string; weight: number }

/** How much a person must have been through with players to rise. */
export const PROMOTE_AT = 3;
/** World days untouched before a near-player person settles back to detailed. */
export const FADE_DAYS = 30;
const MEMORY_LIMIT = 6;

const memOf = (c: GameContext, id: string) => (c.store.prop(id, 'memory') as Memory[] | undefined) ?? [];

export function tierOf(c: GameContext, a: Actor): Tier {
  if (c.actorMemory) {
    const t = c.store.prop(a.id, 'tier') as Tier | undefined;
    if (t === 'near-pc') {
      const last = memOf(c, a.id).at(-1);
      if (last && c.clock.now() - last.t < realMsFor(FADE_DAYS * 1440)) return 'near-pc';
    }
  }
  return c.store.changed(a.id) ? 'detailed' : 'background';
}

/** A person remembers something a player did (only with the switch on). */
export function remember(c: GameContext, a: { id: string }, what: string, weight: number): void {
  if (!c.actorMemory) return;
  const mem = [...memOf(c, a.id), { t: c.clock.now(), pid: c.player.id, what, weight }].slice(-MEMORY_LIMIT);
  c.record({ op: 'set', id: a.id, prop: 'memory', value: mem });
  const score = mem.reduce((s, m) => s + Math.abs(m.weight), 0);
  if (score >= PROMOTE_AT && c.store.prop(a.id, 'tier') !== 'near-pc') c.record({ op: 'set', id: a.id, prop: 'tier', value: 'near-pc' });
}

/** What a near-player person says when they see you again. */
export function recall(c: GameContext, a: Actor): string | null {
  if (!c.actorMemory || tierOf(c, a) !== 'near-pc') return null;
  const mine = memOf(c, a.id).filter((m) => m.pid === c.player.id);
  const m = mine.at(-1);
  if (!m) return null;
  return m.weight >= 0 ? a.name + ' knows you at once. "You\'re the one who ' + m.what + '. I haven\'t forgotten."'
    : a.name + ' goes cold when they see you. "You. You ' + m.what + '. I remember."';
}
