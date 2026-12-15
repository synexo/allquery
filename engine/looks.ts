/**
 * How a character looks (stage 6, games at version 6 and later).
 *
 * A new character still gets an origin from the game, and with it a race, a
 * skin, a gender, a height, a build, hair and eyes, drawn from the `look`
 * stream of their own id. They don't know any of it until they first see
 * themselves (still water or a mirror). At that first reflection the player
 * is shown the look and may keep it or change any of it, which the world tells
 * as magic; after that the look stays. Characters made before version 6 have
 * no look and keep what they had.
 *
 * Readers (rule two): the race's resistance and weakness (resistOf), the
 * portrait's skin, hair and eye colours, and the short description people
 * pass on with news of a deed done barefaced (`face` on deed deltas): change
 * your face and old news no longer looks like you.
 *
 * Nothing here is secret: a look is the player's own and shown to them.
 */
import type { GameContext } from './game.js';
import type { Entry, Registry } from './packs.js';
import { pick, pickWeighted } from './streams.js';

export const LOOKS_V = 6;

export interface SkinDef { word: string; hex: string }
export interface RaceDef extends Entry {
  word: string; adj: string; weight?: number;
  /** Genres where people like this are born; absent means anywhere. */
  genres?: string[];
  /** Origins that are this race. */
  origins?: string[];
  /** One resistance and one weakness of the same size (damage type to points). */
  resist: Record<string, number>;
  skins: SkinDef[];
  story?: string;
}
export interface LookValue { word: string; aka?: string[]; hex?: string; plain?: boolean }
export interface LookDef extends Entry { word: string; values: LookValue[]; noun?: boolean }

export interface Look {
  race: string;
  skin: string;
  /** Attribute id (packs/looks) to the value's word. */
  a: Record<string, string>;
  /** The player has seen it (the first reflection is over). */
  seen?: boolean;
  /** The room key where the first reflection is open: changes are allowed only there, until kept or left. */
  open?: string;
  /** Times the game has pointed out a reflection before the first one. */
  nudged?: number;
  /** Version 23: the turn of the last reminder, so they come now and then and not every step. */
  lastNudge?: number;
  /** Version 23: the player has seen the reflection once (walking away no longer settles it). */
  glimpsed?: boolean;
  /** Version 23: the player has been warned that keeping the look settles it for good. */
  warned?: boolean;
}

const an = (w: string) => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;

/** Draw a look for a new character: the race from the origin or the start, the rest from the character's own stream. */
export function drawLook(c: GameContext, origin: string | undefined, genre: string): Look {
  const reg = c.registry, pid = c.player.id;
  const races = reg.all<RaceDef>('races');
  const byOrigin = origin ? races.find((r) => (r.origins ?? []).includes(origin)) : undefined;
  const here = races.filter((r) => !r.genres || r.genres.includes(genre));
  const race = byOrigin ?? pickWeighted(c.world.streamFor('look', pid, 'race'), here.length ? here : races);
  const skin = pick(c.world.streamFor('look', pid, 'skin'), race.skins).word;
  const a: Record<string, string> = {};
  for (const L of reg.all<LookDef>('looks')) a[L.id] = pick(c.world.streamFor('look', pid, L.id), L.values).word;
  return { race: race.id, skin, a };
}

/** A value of an attribute; one added by a later pack is drawn from its own stream the first time it's read. */
export function lookValue(c: GameContext, look: Look, attr: string): LookValue | null {
  const L = c.registry.get<LookDef>('looks', attr);
  if (!L) return null;
  if (!look.a[attr]) look.a[attr] = pick(c.world.streamFor('look', c.player.id, attr), L.values).word;
  return L.values.find((v) => v.word === look.a[attr]) ?? L.values[0]!;
}

export const raceOf = (reg: Registry, look: Look) => reg.get<RaceDef>('races', look.race) ?? reg.require<RaceDef>('races', 'human');
export const skinOf = (reg: Registry, look: Look) => { const R = raceOf(reg, look); return R.skins.find((s) => s.word === look.skin) ?? R.skins[0]!; };

/** The few words people use for you: "a tall copper-haired elven woman". */
export function faceOf(c: GameContext, look: Look): string {
  const R = raceOf(c.registry, look);
  const words: string[] = [];
  const h = lookValue(c, look, 'height');
  if (h && !h.plain) words.push(h.word);
  const hair = lookValue(c, look, 'hair');
  if (hair) words.push(hair.word === 'none' ? 'bald' : hair.word + '-haired');
  words.push(R.adj);
  const g = lookValue(c, look, 'gender');
  words.push(g?.word ?? 'person');
  return an(words.join(' '));
}

/** The whole look in a sentence, for the reflection. */
export function describeLook(c: GameContext, look: Look): string {
  const build = lookValue(c, look, 'build'), eyes = lookValue(c, look, 'eyes');
  return 'You see ' + faceOf(c, look) + (build ? ', ' + build.word + ' in build' : '') + (eyes ? ', with ' + eyes.word + ' eyes' : '') + ' and ' + skinOf(c.registry, look).word + ' skin.';
}

/** What an attribute can be set to: race and skin come from the races, the rest from packs/looks. */
export function choices(c: GameContext, look: Look, attr: string): { word: string; aka: string[] }[] {
  if (attr === 'race') return c.registry.all<RaceDef>('races').map((r) => ({ word: r.id, aka: [r.word, r.adj] }));
  if (attr === 'skin') return raceOf(c.registry, look).skins.map((s) => ({ word: s.word, aka: [] }));
  return c.registry.get<LookDef>('looks', attr)?.values.map((v) => ({ word: v.word, aka: v.aka ?? [] })) ?? [];
}

/** Every attribute that can change at the first reflection. */
export const attrsOf = (reg: Registry) => ['race', 'skin', ...reg.all<LookDef>('looks').map((L) => L.id)];

/**
 * Read "hair to black", "black hair", "an elf", "tall": which attribute and
 * which value. Words that name an attribute pick it; a value word that fits
 * only one attribute picks that one.
 */
export function readChange(c: GameContext, look: Look, words: string[]): { attr: string; value: string } | { err: string } {
  const ws = words.map((w) => w.toLowerCase()).filter((w) => !['my', 'to', 'into', 'a', 'an', 'the', 'be', 'me', 'look', 'is', 'colour', 'color', 'of'].includes(w));
  if (!ws.length) return { err: 'Change what? Your ' + attrsOf(c.registry).join(', ') + '.' };
  const attrs = attrsOf(c.registry);
  const alias: Record<string, string> = { hairs: 'hair', eye: 'eyes', sex: 'gender', tall: 'height', short: 'height', species: 'race', kind: 'race', people: 'race', body: 'build', figure: 'build', frame: 'build' };
  const named = attrs.find((a) => ws.includes(a)) ?? (ws.find((w) => alias[w] && !(alias[w] === 'height' && ws.length === 1)) ? alias[ws.find((w) => alias[w])!] : undefined);
  const rest = ws.filter((w) => w !== named && !(alias[w] && alias[w] === named && !['tall', 'short'].includes(w)));
  const phrase = rest.join(' ');
  const match = (attr: string) => choices(c, look, attr).find((v) => v.word === phrase || v.aka.includes(phrase) || rest.includes(v.word) || v.aka.some((k) => rest.includes(k)));
  if (named) {
    if (!rest.length) return { err: 'Change your ' + named + ' to what? It can be ' + choices(c, look, named).map((v) => v.word).join(', ') + '.' };
    const m = match(named);
    return m ? { attr: named, value: m.word } : { err: 'Your ' + named + ' can be ' + choices(c, look, named).map((v) => v.word).join(', ') + '.' };
  }
  const fits = attrs.map((a) => ({ a, m: match(a) })).filter((x) => x.m);
  if (fits.length === 1) return { attr: fits[0]!.a, value: fits[0]!.m!.word };
  if (fits.length > 1) return { err: 'Which do you mean: your ' + fits.map((x) => x.a).join(' or your ') + '? Say, for example, change my ' + fits[0]!.a + ' to ' + fits[0]!.m!.word + '.' };
  return { err: 'You can change your ' + attrs.join(', ') + '. Say, for example, change my hair to black.' };
}

/** Apply a change. A new race keeps the skin if that race has it, or takes its first. */
export function applyChange(c: GameContext, look: Look, attr: string, value: string): void {
  if (attr === 'race') {
    look.race = value;
    const R = raceOf(c.registry, look);
    if (!R.skins.some((s) => s.word === look.skin)) look.skin = R.skins[0]!.word;
  } else if (attr === 'skin') look.skin = value;
  else look.a[attr] = value;
}

/** Colours for the self-portrait. */
export function portraitColours(c: GameContext, look: Look): { skin: string; hair: string | null; eyes: string | null } {
  const hair = lookValue(c, look, 'hair'), eyes = lookValue(c, look, 'eyes');
  return { skin: skinOf(c.registry, look).hex, hair: hair?.word === 'none' ? null : hair?.hex ?? null, eyes: eyes?.hex ?? null };
}
