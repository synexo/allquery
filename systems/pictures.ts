/**
 * Pictures of one thing (version 4): a close-up when you examine something
 * and a portrait when you look at a person. Built from the same facts as the
 * words beside them; the client draws them with engine/art/views.ts.
 */
import type { GameContext } from '../engine/game.js';
import type { Line } from '../engine/systems.js';
import type { Actor, Thing } from '../engine/world.js';
import type { CultureDef } from '../engine/society.js';
import { bodyOf, hueOf, HUE_V } from '../engine/art/scene.js';
import { opinion } from '../engine/opinion.js';
import { personIll } from './society.js';

const genreHere = (c: GameContext) => { const [x, y, z] = c.pos(); return c.world.room(x, y, z).genre ?? null; };
/** The version of the place: pictures from version 5 places say so, so they draw with that version's parts. */
const vHere = (c: GameContext): { v?: number } => { const [x, y] = c.pos(); const v = c.world.regionOf(x, y).v; return v > 4 ? { v } : {}; };

/** Version 21: the colour a thing's name gives it, for its picture. */
function hueHere(c: GameContext, o: Thing): { hue?: string } {
  if ((vHere(c).v ?? 4) < HUE_V) return {};
  const hue = hueOf(o.name + ' ' + (c.world.kindDef(o.kind).name ?? ''));
  return hue ? { hue } : {};
}

export function closeupOf(c: GameContext, o: Thing): Line {
  const st = c.store.prop(o.id, 'state');
  const marks: string[] = [];
  if (c.store.prop(o.id, 'set')) marks.push('snare:set');
  const state = typeof st === 'string' ? st : null;
  const word = state ? c.registry.get<{ id: string; word: string }>('states', state)?.word : null;
  return {
    t: 'art', s: 'A close look at ' + (o.adj ? 'the ' + o.name : 'the ' + o.kind) + (word ? ', ' + word : '') + (marks.includes('snare:set') ? ', set as a snare' : '') + '.',
    art: { view: 'closeup', id: o.id, kind: o.kind, tags: o.tags, fixture: !o.portable, state, marks, genre: genreHere(c), ...vHere(c), ...hueHere(c, o) },
  };
}

export function portraitOf(c: GameContext, a: Actor): Line {
  const n = opinion(c, a.id), mood = n > 0 ? 1 : n < 0 ? -1 : 0;
  const ill = !!personIll(c, a);
  const C = a.culture ? c.registry.get<CultureDef>('cultures', a.culture) : null;
  const look = mood > 0 ? 'smiling at you' : mood < 0 ? 'frowning at you' : 'meeting your eye';
  return {
    t: 'art', s: 'A portrait of ' + a.name + ', ' + look + (ill ? ', pale and unwell' : '') + '.',
    art: { view: 'portrait', id: a.id, body: bodyOf(a.role, genreHere(c)), cloak: a.cloak, ill, mood, genre: genreHere(c), tint: C?.art.tint ?? null, ...vHere(c) },
  };
}
