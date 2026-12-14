/**
 * What people think of a player (stage 3): one number from -100 to 100 per
 * person and player, kept as a set delta on the person, so it outlasts
 * sessions and anyone can read why prices or welcomes changed.
 */
import type { GameContext } from './game.js';

const prop = (pid: string) => 'opinion:' + pid;

export function opinion(c: GameContext, actorId: string, pid = c.player.id): number {
  return (c.store.prop(actorId, prop(pid)) as number | undefined) ?? 0;
}

/** Change what someone thinks of you, within bounds. Returns the new value. */
export function like(c: GameContext, actorId: string, by: number, pid = c.player.id): number {
  const now = opinion(c, actorId, pid);
  const next = Math.max(-100, Math.min(100, now + Math.round(by)));
  if (next !== now) c.record({ op: 'set', id: actorId, prop: prop(pid), value: next });
  return next;
}

export function opinionWord(n: number): string {
  return n >= 60 ? 'trusts you' : n >= 25 ? 'likes you' : n >= 5 ? 'is warm toward you' : n > -5 ? 'has no opinion of you yet' : n > -25 ? 'is wary of you' : 'wants nothing to do with you';
}
