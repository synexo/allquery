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
import { compass, distWord, fill, step } from './text.js';

/** Turns to wait between hints, by how many hints have been shown: they fade. */
export const HINT_GAPS = [0, 2, 2, 3, 4, 6, 8, 12];
/** Hints the guide gives at most; then it says it is done, whether or not every step was taken. */
export const MAX_HINTS = 20;
/** Version 30: the most times one step's hint is given. */
export const TOLD_MAX = 3;
/** Version 31: when every step left waits on something the player hasn't come across (writing, a creature) for this many
 * turns since the last hint, the guide ends anyway and names what is left in a line: one missing note mustn't keep the
 * first hour going forever. */
export const GUIDE_REST = 120, GUIDE_REST_V = 31;

export function guideAfter(c: GameContext, verb: string, out: Line[]): Line[] {
  const g = (c.player.guide ??= { done: [], shown: 0, last: 0 });
  if (g.off) return [];
  // a step counts only in games at its pack's version or later, so a later step never changes an older game
  const steps = guideSteps(c);
  for (const s of steps) if (s.verbs.includes(verb) && !g.done.includes(s.id)) g.done.push(s.id);
  const left = steps.filter((s) => !g.done.includes(s.id));
  if (!left.length || g.shown >= MAX_HINTS) {
    g.off = true;
    return [{ t: 'hint', s: 'You know your way around now. Type help any time to see everything you can do.' }];
  }
  if (c.version >= GUIDE_REST_V && left.every((s) => s.when && s.when !== 'things' && s.when !== 'actor') && c.player.turn - g.last >= GUIDE_REST) {
    g.off = true;
    const more = left.map((s) => s.when === 'readable' ? 'When you find something with writing on it, read it.' : s.when === 'creature' ? 'A creature can be hunted with attack, if it looks easy.' : '').filter(Boolean).join(' ');
    return [{ t: 'hint', s: 'You know your way around now.' + (more ? ' ' + more : '') + ' Type help any time to see everything you can do.' }];
  }
  const readStep = left.find((s) => s.when === 'readable');
  // version 32: no reading hint in the dark, where nothing can be read
  const sees = c.version < WAY_ON_V || c.lightHere() !== 'dark';
  const readable = readStep && sees ? c.scope().find((x) => x.o.readable) : undefined;
  if (readStep && readable) {
    const [x, y, z] = c.pos();
    g.readAt = { x, y, z, name: readable.o.name };
    // the guide sent the player back here: the hint comes at once, so they don't walk past it again
    if (g.back === c.key()) { delete g.back; g.shown++; g.last = c.player.turn; return [{ t: 'hint', s: readHint(c, readStep) }]; }
  }
  const wait = HINT_GAPS[Math.min(g.shown, HINT_GAPS.length - 1)]!;
  if (c.player.turn - g.last < wait) return [];
  if (out.some((l) => l.t === 'hint' || l.t === 'suggest' || (l.t === 'dim' && l.s.startsWith('Try')))) return [];
  const here = c.roomThings(c.key());
  const fits = (s: GuideDef) => !s.when
    || (s.when === 'things' && here.some((o) => o.portable) )
    || (s.when === 'readable' && sees && c.scope().some((x) => x.o.readable))
    || (s.when === 'actor' && !!c.actorHere())
    || (s.when === 'creature' && !!creatureHere(c));
  // version 30: a step's hint comes at most TOLD_MAX times; then the guide lets it be (one tip six times is nagging)
  const fresh = (s: GuideDef) => c.version < 30 || (g.told?.[s.id] ?? 0) < TOLD_MAX;
  const next = left.find((s) => fits(s) && fresh(s));
  if (!next) return steer(c, left, g);
  g.shown++;
  g.last = c.player.turn;
  if (c.version >= 30) (g.told ??= {})[next.id] = (g.told[next.id] ?? 0) + 1;
  return [{ t: 'hint', s: next.when === 'creature' ? next.hint.replace(/for example attack the [a-z -]+\./, 'for example attack the ' + creatureHere(c)!.def.word + '.') : next.when === 'readable' ? readHint(c, next) : example(next, here, c.version) }];
}

/** Version 30: the reading hint names the thing with writing on it, and says whether you carry it. */
function readHint(c: GameContext, step: GuideDef): string {
  if (c.version < 30) return step.hint;
  const r = c.scope().find((x) => x.o.readable);
  if (!r) return step.hint;
  const mine = c.store.locationOf(r.o.id) === c.invKey;
  return 'The ' + r.o.name + (mine ? ' you carry' : ' here') + ' has writing on it. Try read ' + r.o.noun + '.';
}

/** A creature in view that a newcomer could hunt or fight (not a tame one), in daylight or a lit room. */
function creatureHere(c: GameContext) {
  if (c.version < 3 || c.lightHere() === 'dark') return undefined;
  return c.creatures.creaturesAt(...c.pos(), c.clock.now()).find((k) => k.def.behaviour !== 'tame');
}

/**
 * The steps in this game, in order. `order` is the registry's load order (it overwrites the field), so a later
 * step names the step it comes `after`; a step counts only in games at its pack's version or later.
 */
export function guideSteps(c: GameContext): GuideDef[] {
  const all = [...c.registry.all<GuideDef>('guide')].filter((s) => ((s as { since?: number }).since ?? 0) <= c.version).sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
  const out = all.filter((s) => !(s as { after?: string }).after);
  for (const s of all) {
    const after = (s as { after?: string }).after;
    if (!after) continue;
    const i = out.findIndex((x) => x.id === after);
    out.splice(i < 0 ? out.length : i + 1, 0, s);
  }
  return out;
}

/** A hint's example names something that is really here ("examine the feather"), not a stone that isn't. */
function example(step: GuideDef, here: ReturnType<GameContext['roomThings']>, v = 0): string {
  if (step.when !== 'things') return step.hint;
  const t = here.find((o) => o.portable);
  // version 26: when two things here share a word (two flowers), the example names the thing in full
  const word = t && v >= 26 && here.some((o) => o !== t && o.noun === t.noun) ? t.name : t?.noun;
  return t ? step.hint.replace(/for example (\w+) the [a-z -]+\./, (_m, verb: string) => 'for example ' + verb + ' the ' + word + '.') : step.hint;
}

/**
 * Nothing left to learn here: point the newcomer toward people. The nearest
 * settlement within three regions becomes known (so "where is" finds it), once
 * per step. This is how the guide steers newcomers into the shared, lived-in band.
 */
function steer(c: GameContext, left: GuideDef[], g: NonNullable<GameContext['player']['guide']>): Line[] {
  const back = goBack(c, left, g);
  if (back) return back;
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

/**
 * The player walked away from the writing before the guide could mention it:
 * point back to the last readable thing they passed, with a heading they can follow.
 * The hint comes again (fading like the others) until they get there.
 */
function goBack(c: GameContext, left: GuideDef[], g: NonNullable<GameContext['player']['guide']>): Line[] | null {
  const at = g.readAt;
  if (!at || !left.some((s) => s.when === 'readable')) return null;
  const [x, y, z] = c.pos();
  if (x === at.x && y === at.y) return null;
  g.back = [at.x, at.y, at.z].join(',');
  g.shown++;
  g.last = c.player.turn;
  const phrase = c.registry.get<{ id: string; options: string[] }>('phrases', 'guide.back')?.options[0]
    ?? 'There was writing on the {thing} you passed, {dist} to the {dir}. Head back that way to find it.';
  return [{ t: 'hint', s: fill(phrase, { thing: at.name, dir: compass(at.x - x, at.y - y), dist: distWord(Math.max(Math.abs(at.x - x), Math.abs(at.y - y))) }) }];
}

/** Version 32: a dead end ("nobody here to work for") points on to the nearest town, with taps. */
export const WAY_ON_V = 32;

/**
 * Version 32: the way on from a dead end. The nearest settlement within three regions (as the guide's
 * steer reads it) becomes known, and the line offers to walk there. Null in a town, or with none near.
 */
export function wayOn(c: GameContext, phrase: string): Line | null {
  if (c.version < WAY_ON_V) return null;
  const [x, y, z] = c.pos();
  if (z !== 0 || c.world.room(x, y, z).settlement) return null;
  const town = c.world.places.near(x, y, 3).find((e) => e.type === 'settlement' && e.d > 0);
  const ph = c.registry.get<{ id: string; options: string[] }>('phrases', phrase)?.options[0];
  if (!town || !ph) return null;
  c.learn([town.id]);
  const dir = compass(town.x - x, town.y - y);
  return { t: 'suggest', s: fill(ph, { town: town.name, dir }), opts: ['travel to ' + town.name.toLowerCase(), 'go ' + step(town.x - x, town.y - y)] };
}
