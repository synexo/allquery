/**
 * Actor tiers: background, detailed and near-player people.
 *
 * Tiers are a compute budget, never a story ranking: nothing about who a person
 * is, or how strong, depends on their tier.
 *
 * - Background: generated from the seed, nothing stored. Most people, always.
 * - Detailed: someone the world has a record about (an opinion of a player, a
 *   need met or failed, letters, a shop's till). Their facts are deltas.
 * - Near-player: someone caught up in a live world event (an open need, an
 *   illness, a disaster or regional event at home). Systems say so through
 *   `tierHooks`; when the event ends they settle back. The compute budget
 *   (`budget()` in engine/travellers.ts) ranks them higher while it lasts.
 * - Tier 4, adventurers: characters the server plays like players
 *   (server/adventurers.ts, engine/brain.ts). Few, capped per world and paced
 *   one a region a round; they are players, not people, and never foes.
 *
 * This is designed well clear of the Nemesis patent (CLAUDE.md, "Actors and the
 * Nemesis patent"): no person keeps a record of an encounter with a player, no
 * one rises because they fought, beat or survived a player, and what people know
 * of players is the news that reached their town (`engine/rumours.ts`), the same
 * for everyone there. Hostile creatures have no tiers at all.
 *
 * With the game's `actorMemory` switch off, every person is background or
 * detailed and nobody speaks of what they have heard about you.
 */
import type { GameContext } from './game.js';
import type { Actor } from './world.js';
import { rumoursAt } from './rumours.js';

export type Tier = 'background' | 'detailed' | 'near-pc';

/**
 * Systems that know a person is caught up in a world event: an open need, an
 * illness, a disaster at home. Each returns true for a person it involves.
 * Never add a hook that answers from a player's encounter with the person.
 */
export const tierHooks: ((c: GameContext, a: Actor) => boolean)[] = [];

export function tierOf(c: GameContext, a: Actor): Tier {
  if (c.actorMemory && a.person && tierHooks.some((h) => h(c, a))) return 'near-pc';
  return c.store.changed(a.id) ? 'detailed' : 'background';
}

/**
 * What a person has heard of you: the newest news of your deeds that reached
 * this region, told as gossip. Everyone here has heard the same; a disguise,
 * or news that blurred on the way, leaves them none the wiser. Null with the
 * switch off, before version 4 (no news yet), or when nothing has reached here.
 */
export function recall(c: GameContext, a: Actor): string | null {
  if (!c.actorMemory || c.version < 4 || !a.person) return null;
  const [x, y] = c.pos();
  const [rx, ry] = c.world.regionCoords(x, y);
  const r = rumoursAt(c, rx, ry).filter((n) => n.deed.who === c.player.id && n.text.includes('looks a lot like you')).pop();
  if (!r) return null;
  return a.name + ' looks you over. "' + r.text.replace(/^They say /, 'People say ') + ' Was that you?"';
}
