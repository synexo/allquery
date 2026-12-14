/**
 * Looks (stage 6, games at version 6 and later): seeing yourself, and the
 * first reflection.
 *
 * A character starts without knowing what they look like. Still water (a
 * lakeshore, a marsh, a well or a spring) or a reflective thing (a hand
 * mirror, a polished shield) shows them. The first time, the world is kind:
 * while they look, they may change their race, skin, gender, height, build,
 * hair or eyes, as often as they like, until they keep the look or walk away.
 * After that, the reflection only shows what they are.
 *
 * Verbs: reflect (look at my reflection), reshape (change my hair to black),
 * keep (keep my look). Kill switch: ALLQUERY_DISABLE=reflect,reshape,keep.
 * Secret facts: none. The look is the player's own.
 */
import type { GameContext } from '../engine/game.js';
import { moveHooks } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Line, System } from '../engine/systems.js';
import { ensureLife, journalAdd } from '../engine/life.js';
import { applyChange, attrsOf, choices, describeLook, faceOf, LOOKS_V, portraitColours, raceOf, readChange, type Look } from '../engine/looks.js';
import { bodyOf } from '../engine/art/scene.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
/** Times the game points out a reflection before the first one, then it lets the player find it. */
export const NUDGES = 3;

const v6 = (c: GameContext) => c.version >= LOOKS_V;

/** What shows you your face here: still water in the room, or a reflective thing you carry or that stands here. */
export function mirrorHere(c: GameContext): string | null {
  const [x, y, z] = c.pos();
  const w = z === 0 ? c.world.findWater(x, y, 0) : null;
  if (w) return 'the still water of the ' + w.what;
  const o = c.scope().find((s) => s.o.tags.includes('reflective'));
  return o ? 'the ' + o.o.name : null;
}

/** The self-portrait: the same picture people get of a person, in your own colours. */
function selfPortrait(c: GameContext, look: Look): Line {
  const [x, y, z] = c.pos();
  const genre = c.world.room(x, y, z).genre ?? null;
  const col = portraitColours(c, look);
  return {
    t: 'art', s: 'Your reflection: ' + faceOf(c, look) + '.',
    art: { view: 'portrait', id: c.player.id, body: bodyOf(c.player.role ?? 'drifter', genre), cloak: 0, ill: false, mood: 0, genre, tint: null, skin: col.skin, hair: col.hair, eyes: col.eyes },
  };
}

const isOpen = (c: GameContext, look: Look) => !look.seen && look.open === c.key();

/** Examples of changes to offer as taps: a different value for two attributes and another race. */
function examples(c: GameContext, look: Look): string[] {
  const other = (attr: string, now: string) => choices(c, look, attr).find((v) => v.word !== now)?.word;
  const out: string[] = [];
  const hair = other('hair', look.a.hair ?? ''), eyes = other('eyes', look.a.eyes ?? '');
  const race = c.registry.all<{ id: string; word: string }>('races').find((r) => r.id !== look.race);
  if (hair) out.push('change my hair to ' + hair);
  if (eyes) out.push('change my eyes to ' + eyes);
  if (race) out.push('become ' + (/^[aeiou]/.test(race.word) ? 'an ' : 'a ') + race.word);
  return out;
}

function reflect(c: GameContext): Line[] {
  if (!v6(c)) return say('You have no mirror, and you know your own face well enough.');
  ensureLife(c);
  const look = c.player.look;
  const where = mirrorHere(c);
  if (!where) return say('There is nothing here to see yourself in. Still water or a mirror would do.');
  if (!look) return say('In ' + where + ' you see yourself, as you have always been.');
  const out: Line[] = [selfPortrait(c, look), { t: 'text', s: 'In ' + where + ' ' + describeLook(c, look).replace(/^You see/, 'you see') }];
  const R = raceOf(c.registry, look);
  if (look.seen) return out.concat({ t: 'dim', s: R.story ?? '' }).filter((l) => l.s);
  const first = look.open === undefined;
  look.open = c.key();
  if (first) out.push({ t: 'event', s: 'It is the first time you have seen your own face. The air here is thick with old magic, and while you look, what you see is not fixed yet.' });
  if (R.story) out.push({ t: 'dim', s: R.story });
  out.push({ t: 'text', s: 'You can change your ' + attrsOf(c.registry).join(', ') + ', or keep what you see. Once you keep it or walk away, it stays.' });
  out.push({ t: 'suggest', s: 'You could try: keep my look, or ' + examples(c, look).join(', ') + '.', opts: ['keep my look', ...examples(c, look)] });
  return out;
}

function reshape(c: GameContext, i: Intent): Line[] {
  if (!v6(c)) return say('You are what you are.');
  ensureLife(c);
  const look = c.player.look;
  if (!look) return say('You are what you have always been.');
  if (look.seen) return say('What you are is settled now. The magic of the first reflection has passed.');
  if (!isOpen(c, look)) return say(mirrorHere(c) ? 'Look at your reflection first.' : 'You would need to see yourself first: still water or a mirror would do.');
  const words = i.verb === 'reshape' && /^become\b|^turn me into\b/i.test(i.raw.trim()) ? ['race', ...i.object] : i.object;
  let r = readChange(c, look, words);
  // "become a woman" or "become tall": not a race after all
  if ('err' in r && words[0] === 'race') r = readChange(c, look, words.slice(1));
  if ('err' in r) return say(r.err);
  const before = faceOf(c, look);
  applyChange(c, look, r.attr, r.value);
  const after = faceOf(c, look);
  const out: Line[] = [selfPortrait(c, look), { t: 'event', s: 'The reflection ripples and settles. ' + describeLook(c, look) }];
  if (before === after && r.attr !== 'race') out.push({ t: 'dim', s: 'It is a small change: people will describe you the same way.' });
  if (r.attr === 'race') { const R = raceOf(c.registry, look); if (R.story) out.push({ t: 'dim', s: R.story }); }
  out.push({ t: 'suggest', s: 'Keep it, or change something else.', opts: ['keep my look', ...examples(c, look).slice(0, 2)] });
  return out;
}

function keep(c: GameContext): Line[] {
  if (!v6(c)) return say('Keep what?');
  ensureLife(c);
  const look = c.player.look;
  if (!look || look.seen) return say('Keep what? Try keep my look at your first reflection.');
  if (!isOpen(c, look)) return say('Look at your reflection first.');
  return close(c, look, 'You keep the face in the reflection. It is yours now.');
}

function close(c: GameContext, look: Look, s: string): Line[] {
  look.seen = true;
  delete look.open;
  delete look.nudged;
  return [{ t: 'text', s }, ...journalAdd(c, 'looks', 'Saw my own face for the first time: ' + faceOf(c, look) + '.')];
}

/** Walking away from the first reflection keeps the look as it is. */
moveHooks.after.push((c) => {
  const look = c.player.look;
  if (!v6(c) || !look || look.seen || look.open === undefined) return [];
  return close(c, look, 'You leave your reflection behind, and the face you saw is yours now.');
});

/** Before the first reflection: point out still water or a mirror, a few times. */
function present(c: GameContext): Line[] {
  if (!v6(c) || !c.player.origin) return [];
  const look = c.player.look;
  if (!look || look.seen || look.open !== undefined || (look.nudged ?? 0) >= NUDGES) return [];
  const where = mirrorHere(c);
  if (!where) return [];
  look.nudged = (look.nudged ?? 0) + 1;
  return [{ t: 'dim', s: 'A face looks back at you from ' + where + '. You have never seen it before.' }, { t: 'suggest', s: 'You could try: look at my reflection.', opts: ['look at my reflection'] }];
}

export const looksSystem: System = {
  id: 'looks',
  description: 'Seeing yourself, and the first reflection where you may keep or change what you are (stage 6).',
  actions: { reflect: (c) => reflect(c), reshape, keep: (c) => keep(c) },
  present,
};
