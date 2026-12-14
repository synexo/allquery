/**
 * The guided first hour (generator version 2).
 *
 * Goals come from packs/guide in order. After each turn the next goal that fits
 * the room gets a short hint; hints fade (they come less often as the player
 * learns) and stop once every goal is done or the player types "hints off".
 * Hints are plain text lines, so a screen-reader user gets exactly the same help.
 */
import type { GameContext } from './game.js';
import type { Line } from './systems.js';
import type { GuideDef } from './types.js';
import { compass, distWord, fill } from './text.js';

/** Turns to wait between hints, by how many hints have been shown: they fade. */
export const HINT_GAPS = [0, 2, 2, 3, 4, 6, 8, 12];

export function guideAfter(c: GameContext, verb: string, out: Line[]): Line[] {
  const g = (c.player.guide ??= { done: [], shown: 0, last: 0 });
  if (g.off) return [];
  const steps = [...c.registry.all<GuideDef>('guide')].sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
  for (const s of steps) if (s.verbs.includes(verb) && !g.done.includes(s.id)) g.done.push(s.id);
  const left = steps.filter((s) => !g.done.includes(s.id));
  if (!left.length) {
    g.off = true;
    return [{ t: 'hint', s: 'You know your way around now. Type help any time to see everything you can do.' }];
  }
  const wait = HINT_GAPS[Math.min(g.shown, HINT_GAPS.length - 1)]!;
  if (c.player.turn - g.last < wait) return [];
  if (out.some((l) => l.t === 'hint' || l.t === 'suggest' || (l.t === 'dim' && l.s.startsWith('Try')))) return [];
  const here = c.roomThings(c.key());
  const fits = (s: GuideDef) => !s.when
    || (s.when === 'things' && here.some((o) => o.portable) )
    || (s.when === 'readable' && c.scope().some((x) => x.o.readable))
    || (s.when === 'actor' && !!c.actorHere());
  const next = left.find(fits);
  if (!next) return steer(c, left, g);
  g.shown++;
  g.last = c.player.turn;
  return [{ t: 'hint', s: next.hint }];
}

/**
 * Nothing left to learn here: point the newcomer toward people. The nearest
 * settlement within three regions becomes known (so "where is" finds it), once
 * per step. This is how the guide steers newcomers into the shared, lived-in band.
 */
function steer(c: GameContext, left: GuideDef[], g: NonNullable<GameContext['player']['guide']>): Line[] {
  const step = left.find((s) => s.away && s.when === 'actor' && !(g.steered ?? []).includes(s.id));
  if (!step) return [];
  const [x, y] = c.pos();
  const town = c.world.places.near(x, y, 3).find((e) => e.type === 'settlement' && e.d > 0);
  if (!town) return [];
  (g.steered ??= []).push(step.id);
  c.learn([town.id]);
  g.shown++;
  g.last = c.player.turn;
  c.q('guide.steer(' + town.id + ')');
  return [{ t: 'hint', s: fill(step.away!, { dir: compass(town.x - x, town.y - y), dist: distWord(town.d) }) }];
}
