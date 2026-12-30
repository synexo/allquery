/**
 * Generator v51 (#432, from #262): landmarks with a use. A well, a shrine, standing stones, a cabin, a hermit's camp or a
 * tower each can hold something for this player now (news at the well, a god not prayed to today, carvings not read, a
 * chest not emptied, someone by the fire, a climb not made). Systems say what through `useHooks`; a sight is offered to
 * walk to only when it holds something (engine/next.ts), and said with what it holds. Hooks must only read.
 */
import type { GameContext } from './game.js';
import { worldDay } from './calendar.js';

export const USE_V = 51;
/** What a landmark holds for this player now: the command that uses it there, and a few words of what it is. */
export interface Use { cmd: string; what: string }
export const useHooks: ((c: GameContext, x: number, y: number) => Use | null)[] = [];

/** What the landmark at a ground cell holds for this player now, if anything. */
export function useAt(c: GameContext, x: number, y: number): Use | null {
  if (c.version < USE_V) return null;
  for (const h of useHooks) { const u = h(c, x, y); if (u) return u; }
  return null;
}

type Used = { lmUsed?: Record<string, number> };
/** Note a use made at a landmark today (`what` names which use: news, lore...). */
export function markUsed(c: GameContext, x: number, y: number, what: string): void {
  const u = ((c.player as Used).lmUsed ??= {});
  u[x + ',' + y + ':' + what] = worldDay(c.clock.now());
  const ks = Object.keys(u);
  if (ks.length > 80) delete u[ks[0]!];
}
/** The world day a use was last made here, if ever. */
export function lastUsed(c: GameContext, x: number, y: number, what: string): number | undefined {
  return (c.player as Used).lmUsed?.[x + ',' + y + ':' + what];
}
export const usedToday = (c: GameContext, x: number, y: number, what: string) => lastUsed(c, x, y, what) === worldDay(c.clock.now());
