/**
 * Identity and tongues (stage 5).
 *
 * - A disguise is anything worn with the `disguise` tag. News of a deed done
 *   in disguise tells of the disguise, not the face ("someone in a holo-mask"),
 *   and it is only pinned on you while you wear that same disguise again.
 * - A new name (`go by <name>`) is what people far away hear: news that
 *   travels two regions or more carries only a name, so it counts against you
 *   only while you go by that name. Near where it happened people saw your
 *   face: there a disguise is the only cover, and being recognised is a check
 *   of how much they have heard against what they see (a draw per region and
 *   day, so it doesn't flicker).
 * - Tongues: every culture speaks its own (named after it). You speak your
 *   home's tongue from the start. People answer questions about the old days,
 *   legends and gods only in their own tongue, unless you carry a translator
 *   (`translator` tag); listening is how you learn one (LEARN_AT tries).
 *   Directions and places are always understood: people point.
 *
 * Everything is version 5 only; older games never see it.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Actor, Thing } from '../engine/world.js';
import { identityHooks, deedsOf, rumoursAt, type DeedDelta } from '../engine/rumours.js';
import { tongueHooks } from '../engine/lore.js';
import { v5 } from '../engine/powerplay.js';
import { gear, journalAdd, protections } from '../engine/life.js';
import { checkPlayerText } from '../engine/moderation.js';
import { worldDay } from '../engine/calendar.js';
import { draw } from '../engine/streams.js';
import { REGION_SIZE } from '../engine/world.js';
import { list } from '../engine/text.js';
import { faceOf, LOOKS_V } from '../engine/looks.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
/** Questions asked in a tongue before you have learnt it. */
export const LEARN_AT = 4;
/** The most a disguise can be seen through, and how much each deed heard adds. */
export const RECOGNISE_MAX = 0.6, RECOGNISE_PER = 0.1;
/** Words that ask about the old days, stories and the gods: answered only in the speaker's tongue. */
const LORE_WORDS = new Set(['history', 'past', 'old', 'story', 'stories', 'legend', 'legends', 'ago', 'before', 'ancient', 'myth', 'myths', 'god', 'gods', 'feast', 'feasts']);

const an = (w: string) => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;

/** The disguise worn now, if any. */
export function disguiseWorn(c: GameContext): Thing | null {
  if (!v5(c)) return null;
  return gear(c).worn.find((o) => o.tags.includes('disguise')) ?? null;
}
/** What people see now: a disguise (its kind) and the name gone by. */
export function lookOf(c: GameContext): { mask: string | null; as: string | null; face: string | null } {
  // version 6: the face people see, from the look (characters made before then have none)
  const look = c.version >= LOOKS_V ? c.player.look : undefined;
  return { mask: disguiseWorn(c)?.kind ?? null, as: c.player.alias ?? null, face: look ? faceOf(c, look) : null };
}

const regionOfKey = (k: string): [number, number] => { const [x, y] = k.split(',').map(Number) as [number, number]; return [Math.floor(x / REGION_SIZE), Math.floor(y / REGION_SIZE)]; };

/** How likely people in a region are to see through a disguise: more the more they have heard of your face. */
export function recogniseChance(c: GameContext, rx: number, ry: number): number {
  let n = 0;
  for (const d of deedsOf(c)) {
    if (d.who !== c.player.id || d.mask) continue;
    const [dx, dy] = regionOfKey(d.at);
    if (Math.max(Math.abs(dx - rx), Math.abs(dy - ry)) <= 1) n++;
  }
  return Math.min(RECOGNISE_MAX, RECOGNISE_PER * n);
}

/** Do people in this region pin this deed on the player as they look now? */
/**
 * Version 47 (round 26, #225): fame changes how strangers meet the player. Where news of FAMED or more of the player's
 * good deeds (deeds whose values add up above nothing) has reached, and people here would know them by it (`recognised`:
 * a disguise hides them), keepers ask less and buy for more (FAME_OP added to their opinion in prices) and strangers greet
 * them by what they have heard. Read only from the public news (Nemesis rule 2: no actor remembers the player).
 */
export const FAME_V = 47, FAMED = 6, FAME_OP = 8;
const fameMemo = new Map<string, number>();
/** How many of the player's good deeds people in this region have heard of and know them by. */
export function fameHere(c: GameContext): number {
  if (c.version < FAME_V) return 0;
  const [x, y] = c.pos(), [rx, ry] = c.world.regionCoords(x, y);
  const k = c.player.id + ':' + rx + ',' + ry + ':' + c.player.turn + ':' + deedsOf(c).length;
  const got = fameMemo.get(k);
  if (got !== undefined) return got;
  const good = new Set<string>();
  for (const r of rumoursAt(c, rx, ry)) {
    if (r.deed.by !== c.player.id || Object.values(r.def.values ?? {}).reduce((a, b) => a + b, 0) <= 0) continue;
    if (recognised(c, r.deed, rx, ry)) good.add(r.deed.did);
  }
  if (fameMemo.size > 64) fameMemo.clear();
  fameMemo.set(k, good.size);
  return good.size;
}
/** What fame adds to a keeper's opinion when prices are asked (0 unless famed here). */
export const fameOp = (c: GameContext) => (fameHere(c) >= FAMED ? FAME_OP : 0);

export function recognised(c: GameContext, d: DeedDelta, rx: number, ry: number): boolean {
  if (!v5(c)) return true;
  const now = lookOf(c);
  // a masked deed: they know the mask, not the face
  if (d.mask) return now.mask === d.mask;
  const [dx, dy] = regionOfKey(d.at);
  const hops = Math.max(Math.abs(dx - rx), Math.abs(dy - ry));
  // far away, news carries only a name
  if (hops >= 2) return (d.as ?? null) === now.as;
  // near, people saw your face: if it has changed since (version 6), it isn't yours any more
  if (d.face && now.face && d.face !== now.face) return false;
  // only a disguise hides it, and not always
  if (!now.mask) return true;
  return draw(c.world.S, 'recognise', c.player.id, rx + ',' + ry + ':' + worldDay(c.clock.now()) + ':' + now.mask) < recogniseChance(c, rx, ry);
}

// ---------- tongues ----------
/** Your first tongue: the one spoken where you began. */
export function nativeTongue(c: GameContext): string {
  const [x, y] = c.world.start();
  const [rx, ry] = c.world.regionCoords(x, y);
  return c.world.society.regionSociety(rx, ry).culture.name;
}
export function tongues(c: GameContext): string[] {
  return (c.player.tongues ??= [nativeTongue(c)]);
}
/** The tongues spoken in a region (a borderland speaks two). */
export function tonguesAt(c: GameContext, rx: number, ry: number): string[] {
  const rs = c.world.society.regionSociety(rx, ry);
  return [rs.culture.name, ...(rs.border ? [rs.border.name] : [])];
}
export const hasTranslator = (c: GameContext) => protections(c).has('translator');
/** Whether you follow what is said in a tongue (yours, or any with a translator). */
export function understands(c: GameContext, tongue: string): boolean {
  return hasTranslator(c) || tongues(c).includes(tongue);
}
/** Listening to a tongue you don't speak: after LEARN_AT tries you have it. Returns lines when you learn it. */
export function practise(c: GameContext, tongue: string): Line[] {
  if (understands(c, tongue)) return [];
  const xp = (c.player.tongueXp ??= {});
  xp[tongue] = (xp[tongue] ?? 0) + 1;
  if (xp[tongue]! < LEARN_AT) return [];
  delete xp[tongue];
  tongues(c).push(tongue);
  return [{ t: 'event', s: 'You find you can follow ' + tongue + ' now.' }, ...journalAdd(c, 'tongue', 'Learned to speak ' + tongue + '.')];
}
/** The tongue someone speaks: that of their home, or of where they stand. */
function tongueOf(c: GameContext, a: Actor): string {
  const [x, y] = c.pos();
  const [rx, ry] = a.homeRegion ?? c.world.regionCoords(x, y);
  return c.world.society.regionSociety(rx, ry).culture.name;
}
/** The tongue legends are told in here, or null if you follow it. */
export function barrierHere(c: GameContext): string | null {
  if (!v5(c)) return null;
  const [x, y] = c.pos();
  const ts = tonguesAt(c, ...c.world.regionCoords(x, y));
  return ts.some((t) => understands(c, t)) ? null : ts[0]!;
}

/** Asking a person about the old days in a tongue you don't speak: you catch only a little. */
function askHook(c: GameContext, a: Actor, words: string[]): { lines: Line[]; block: boolean } | null {
  if (!v5(c)) return null;
  const artifactWord = c.world.lore.artifacts(c.version).some((A) => words.some((w) => A.def.words.includes(w)));
  if (!artifactWord && !words.some((w) => LORE_WORDS.has(w))) return null;
  const t = tongueOf(c, a);
  if (understands(c, t)) return null;
  const learned = practise(c, t);
  if (learned.length) return { lines: learned, block: false };
  return { lines: [{ t: 'npc', s: a.name + ' answers at length in ' + t + '. You catch a word or two, no more.' }, { t: 'dim', s: 'Keep listening and you will pick it up, or carry something that translates.' }], block: true };
}

// ---------- verbs ----------
function goBy(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('You are who you are.');
  const raw = i.text.replace(/^(as|the name|by)\s+/i, '').trim();
  if (!raw) return say(c.player.alias ? 'You go by ' + c.player.alias + ' now.' : 'You go by your own name. Go by what?');
  if (/^(my )?(own|real|true) name$|^myself$|^me$/i.test(raw)) {
    if (!c.player.alias) return say('You already go by your own name.');
    delete c.player.alias;
    return say('You go by your own name again.');
  }
  const chk = checkPlayerText(raw, 'name', c.registry);
  if (!chk.ok) return say(chk.reason);
  const name = chk.text.replace(/\b\w/g, (m) => m.toUpperCase());
  c.player.alias = name;
  const al = (c.player.aliases ??= []);
  if (!al.includes(name)) al.push(name);
  return say('From now on you go by ' + name + '. Far from here, that is all anyone will know of you.');
}

function disguise(c: GameContext): Line[] {
  if (!v5(c)) return say('You pull a face. Nobody is fooled.');
  const worn = disguiseWorn(c);
  if (worn) return say('You are already disguised in ' + an(worn.name) + '.');
  const o = c.inventory().find((t) => t.tags.includes('disguise'));
  if (!o) return say('You have nothing to disguise yourself with. A false beard, a cowl or a mask would do.');
  const e = (c.player.equipped ??= {});
  const worn2 = (e.worn ??= []);
  if (gear(c).worn.length >= 4) return say('You are wearing too much to add a disguise.');
  worn2.push(o.id);
  c.player.last = o.id;
  return say('You put on the ' + o.name + '. In it, people who have only heard of your face will have to look twice.');
}

function tonguesVerb(c: GameContext): Line[] {
  if (!v5(c)) return say('You speak the way you always have.');
  const [x, y] = c.pos();
  const here = tonguesAt(c, ...c.world.regionCoords(x, y));
  const out: Line[] = [{ t: 'text', s: 'You speak ' + list(tongues(c)) + '.' }];
  out.push({ t: 'text', s: 'People here speak ' + list(here) + (here.some((t) => tongues(c).includes(t)) ? '.' : ', which you don\'t.') });
  const xp = c.player.tongueXp ?? {};
  const learning = Object.keys(xp).sort().map((t) => t + ' (' + xp[t] + ' of ' + LEARN_AT + ')');
  if (learning.length) out.push({ t: 'dim', s: 'Picking up: ' + list(learning) + '.' });
  if (hasTranslator(c)) out.push({ t: 'dim', s: 'What you carry translates the rest.' });
  return out;
}

/** Disguised in a town where people have heard of you: someone may look twice. */
function present(c: GameContext): Line[] {
  if (!v5(c)) return [];
  const w = disguiseWorn(c);
  if (!w) return [];
  const [x, y, z] = c.pos();
  const rm = c.world.room(x, y, z);
  if (!rm.settlement && !c.actorHere()) return [];
  const [rx, ry] = c.world.regionCoords(x, y);
  const heard = rumoursAt(c, rx, ry).some((r) => r.deed.who === c.player.id && !r.deed.mask && r.hops <= 1);
  if (!heard) return [];
  const seen = draw(c.world.S, 'recognise', c.player.id, rx + ',' + ry + ':' + worldDay(c.clock.now()) + ':' + w.kind) < recogniseChance(c, rx, ry);
  return [seen ? { t: 'npc', s: 'Someone looks hard at you, past the ' + w.name + ', and whispers to a friend.' } : { t: 'dim', s: 'Nobody looks twice at the ' + w.name + '.' }];
}

identityHooks.look = (c) => lookOf(c);
identityHooks.recognised = recognised;
tongueHooks.ask = askHook;

export const identitySystem: System = {
  id: 'identity',
  description: 'Disguises, names gone by, being recognised, and the tongues people speak (stage 5).',
  actions: { goby: goBy, disguise: (c) => disguise(c), tongues: (c) => tonguesVerb(c) },
  present,
};
