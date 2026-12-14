/**
 * What people think of a player (stage 3): one number from -100 to 100 per
 * person and player, kept as a set delta on the person, so it outlasts
 * sessions and anyone can read why prices or welcomes changed.
 */
import type { GameContext } from './game.js';
import { reputationIn } from './rumours.js';

const prop = (pid: string) => 'opinion:' + pid;

/**
 * What a person thinks of a player. In version 4 it is their own feeling plus
 * what their realm has heard of the player's deeds (engine/rumours.ts), so news
 * of a crime or a kindness changes a welcome in towns it has reached, and
 * nowhere else. The stored part is what `like` changes.
 */
export function opinion(c: GameContext, actorId: string, pid = c.player.id): number {
  const own = (c.store.prop(actorId, prop(pid)) as number | undefined) ?? 0;
  if (c.version < 4 || !actorId.startsWith('actor@')) return own;
  const [x, y] = actorId.slice(6).split(',').map(Number) as [number, number];
  if (c.world.regionOf(x, y).v < 4) return own;
  const [rx, ry] = c.world.regionCoords(x, y);
  return Math.max(-100, Math.min(100, own + reputationIn(c, rx, ry, pid)));
}
const stored = (c: GameContext, actorId: string, pid: string) => (c.store.prop(actorId, prop(pid)) as number | undefined) ?? 0;

/** Change what someone thinks of you, within bounds. Returns the new value. */
export function like(c: GameContext, actorId: string, by: number, pid = c.player.id): number {
  const now = stored(c, actorId, pid);
  const next = Math.max(-100, Math.min(100, now + Math.round(by)));
  if (next !== now) c.record({ op: 'set', id: actorId, prop: prop(pid), value: next });
  return next;
}

export function opinionWord(n: number): string {
  return n >= 60 ? 'trusts you' : n >= 25 ? 'likes you' : n >= 5 ? 'is warm toward you' : n > -5 ? 'has no opinion of you yet' : n > -25 ? 'is wary of you' : 'wants nothing to do with you';
}
