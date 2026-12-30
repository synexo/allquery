/**
 * Alchemy, cures and quarantine (stage 5, version 5 games).
 *
 * A brew is a rule over properties (packs/brews), and properties come from
 * tags (packs/reagents), so an old mushroom in an old cave is an ingredient
 * too: nothing is written into it, the rule reads it when it is used. Any
 * ingredients whose properties cover a brew's needs make that brew, so
 * recipes are found by trying; what is found goes in the journal and can be
 * written on a card to share or sell. Properties a brew didn't need become
 * side effects (packs/brewsides), and some brews are habit forming.
 *
 * Each brew has a name for every style of world (packs/brewstyles): a potion
 * in a fantasy town is a street drug in a neon one and a chem in the wastes.
 *
 * Cures are responses built from what already exists: brews tagged with what
 * a disease yields to, prayer (diseases of belief yield to holy help, and any
 * disease to a god who favours you), and patches pushed through a hacked
 * machine (diseases of data). A realm passes a quarantine law while an
 * epidemic it started rages at its seat: the sick are turned back at the
 * town's edge. The law is a function of the seed and the day, like the
 * epidemic, so it holds with nobody watching.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { moveHooks } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Entry } from '../engine/packs.js';
import type { Thing } from '../engine/world.js';
import { ensureLife, heal, hurt, journalAdd, limits } from '../engine/life.js';
import { check, practise, skillLevel, NEED_MAX } from '../engine/body.js';
import { powerHooks } from '../engine/powers.js';
import { recordDeed } from '../engine/rumours.js';
import { realMsFor } from '../engine/clock.js';
import { worldDay } from '../engine/calendar.js';
import { draw } from '../engine/streams.js';
import { cap, list, theWord } from '../engine/text.js';
import { makeHooks } from './craft.js';
import { brewHooks } from './survival.js';
import { creaturesHere, findCreature, strike, throwAt } from './combat.js';
import { lawHooks, levyFine, playerIllness } from './society.js';
import { v5 } from '../engine/powerplay.js';
import { FLOW_V } from '../engine/next.js';
import { barredHooks } from '../engine/route.js';
import { bless, mutate } from './changes.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const an = (w: string) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;

export interface BrewDef extends Entry {
  needs: string[]; makes: Record<string, string>; text: string; feel?: string; addictive?: boolean;
  effect: { heal?: number; cure?: boolean; throw?: 'flee' | 'burn' | 'melt' | 'sleep'; damage?: number; light?: number; stamina?: boolean; focus?: number; purge?: boolean; mutate?: boolean };
}
interface SideDef extends Entry { word: string; line: string; body: Record<string, number> }
interface ReagentDef extends Entry { props: string[] }
interface StyleDef extends Entry { genres: string[] }

/** Doses before a habit-forming brew is needed; days without one before the craving starts; days before it fades. */
export const HABIT_AT = 3, CRAVE_DAYS = 1, FADE_DAYS = 7;
/** Days an epidemic rages at a realm's seat before the realm shuts its towns to the sick; the fine for slipping in. */
export const QUARANTINE_AFTER = 2, QUARANTINE_FINE = 8;
/** Prayer cures any illness at this favour with the god. */
export const PRAYER_CURE_FAVOUR = 5;

const day = (c: GameContext) => worldDay(c.clock.now());
const brews = (c: GameContext) => c.registry.all<BrewDef>('brews');

/** The properties a thing brings to a brew, from its tags. */
export function propsOf(c: GameContext, o: Thing): string[] {
  const out = new Set<string>();
  for (const R of c.registry.all<ReagentDef>('reagents')) if (o.tags.includes(R.id)) for (const p of R.props) out.add(p);
  return [...out].sort();
}
/** How brews are made where the player stands. */
export function styleHere(c: GameContext): string {
  const g = c.world.room(...c.pos()).genre ?? 'wild';
  return c.registry.all<StyleDef>('brewstyles').find((s) => s.genres.includes(g))?.id ?? 'herbal';
}
/** The brew a set of properties makes: the most demanding rule they cover. */
export function brewFor(c: GameContext, props: string[]): BrewDef | null {
  const fit = brews(c).filter((B) => B.needs.every((n) => props.includes(n)));
  fit.sort((a, b) => b.needs.length - a.needs.length || (a.id < b.id ? -1 : 1));
  return fit[0] ?? null;
}
const brewOfKind = (c: GameContext, kind: string) => {
  const id = (c.world.kindDef(kind) as unknown as { brew?: string }).brew;
  return id ? c.registry.get<BrewDef>('brews', id) ?? null : null;
};
const known = (c: GameContext) => c.player.brews ?? [];
const nameOf = (c: GameContext, B: BrewDef) => B.makes[styleHere(c)] ?? Object.values(B.makes)[0]!;
const matches = (B: BrewDef, words: string[]) => [B.id, ...Object.values(B.makes)].some((n) => words.every((w) => n.split(/[\s-]+/).some((p) => p.startsWith(w))));
const needsText = (B: BrewDef) => 'something ' + B.needs.join(' and something ');

// ---------------------------------------------------------------- brewing

/** Something to brew in: a vessel carried or a fire here. */
const canBrew = (c: GameContext) => c.inventory().some((o) => o.tags.includes('vessel')) || c.roomThings(c.key()).some((o) => o.tags.includes('fire'));

/** Carried ingredients that cover a brew, preferring plain ones so nothing is left over. */
function gather(c: GameContext, B: BrewDef): Thing[] | null {
  const pool = c.inventory().filter((o) => o.tags.includes('reagent') || propsOf(c, o).length).filter((o) => !o.tags.includes('brew'));
  const used: Thing[] = [];
  for (const need of B.needs) {
    if (used.some((o) => propsOf(c, o).includes(need))) continue;
    const cand = pool.filter((o) => !used.includes(o) && propsOf(c, o).includes(need)).sort((a, b) => propsOf(c, a).length - propsOf(c, b).length || (a.id < b.id ? -1 : 1));
    if (!cand.length) return null;
    used.push(cand[0]!);
  }
  return used.length >= 2 ? used : null;
}

function brewWith(c: GameContext, inputs: Thing[]): Line[] {
  if (!canBrew(c)) return say('You need something to brew in: a pot or flask you carry, or a fire.');
  const props = [...new Set(inputs.flatMap((o) => propsOf(c, o)))].sort();
  const dull = inputs.find((o) => !propsOf(c, o).length);
  if (dull) return say('The ' + dull.name + ' would add nothing to a brew.');
  for (const o of inputs) if (!c.transfer(o.id, c.invKey, 'used')) return say('Something you meant to use is gone.');
  practise(c.registry, c.player, 'craft');
  c.player.turn += 2;
  const B = brewFor(c, props);
  if (!B) return [{ t: 'text', s: 'You stir ' + list(inputs.map((o) => 'the ' + o.name)) + ' together. It foams, smokes and settles into a useless grey sludge.' }, { t: 'dim', s: 'Between them they were ' + list(props) + '. That makes nothing you know of.' }];
  const n = (c.player.tally?.brewed ?? 0) + 1;
  (c.player.tally ??= {}).brewed = n;
  const id = 'brew:' + c.player.id + ':' + n, kind = nameOf(c, B);
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'craft' });
  c.transfer(id, c.key(), c.invKey);
  const sides = props.filter((p) => !B.needs.includes(p));
  if (sides.length) c.record({ op: 'set', id, prop: 'brew', value: { sides, by: c.player.id } });
  c.player.last = id;
  recordDeed(c, 'brew', an(kind));
  const out: Line[] = [{ t: 'text', s: 'You work ' + list(inputs.map((o) => 'the ' + o.name)) + ' together until it turns. You have ' + an(kind) + '.' }, { t: 'dim', s: B.text }];
  if (sides.length) out.push({ t: 'dim', s: 'Some of it was ' + list(sides) + ' to no purpose; that will tell when it is drunk.' });
  if (!known(c).includes(B.id)) {
    (c.player.brews ??= []).push(B.id);
    out.push(...journalAdd(c, 'recipe', 'Found that ' + B.needs.join(' and ') + ' make ' + an(kind) + ' (from ' + list(inputs.map((o) => an(o.name))) + ').'));
  }
  return out;
}

/** The make hook: "brew emberroot and glue-moss", "brew salve", "mix" (alone, the brews you know). */
function makeBrew(c: GameContext, i: Intent, words: string[]): Line[] | null {
  if (!v5(c)) return null;
  const verb = i.raw.trim().toLowerCase().split(/\s+/)[0] ?? '';
  const alchemy = ['brew', 'mix', 'combine'].includes(verb);
  const want = brews(c).find((B) => known(c).includes(B.id) && words.length && matches(B, words));
  if (want) {
    const inputs = gather(c, want);
    if (!inputs) return say('To brew ' + an(nameOf(c, want)) + ' you need ' + needsText(want) + '.');
    return brewWith(c, inputs);
  }
  if (!alchemy) return null;
  if (!words.length) return brewsVerb(c);
  // the words name carried things, split on "and"
  const parts = words.join(' ').split(/\s*(?:\band\b|,|\bwith\b)\s*/).filter(Boolean);
  const inv = c.inventory().map((o) => ({ o, where: 'inv' as const }));
  const inputs: Thing[] = [];
  for (const p of parts) {
    const r = c.resolve(p.split(' '), inv.filter((s) => !inputs.includes(s.o)));
    if ('err' in r) return brews(c).some((B) => matches(B, words)) ? say('You don\'t know how to brew that yet. Try mixing things you carry: brew <one thing> and <another>.') : say(r.err);
    inputs.push(r.list[0]!.o);
  }
  if (inputs.length < 2) return say('A brew takes two things or more: brew <one thing> and <another>.');
  return brewWith(c, inputs);
}

function recipesHook(c: GameContext): Line[] {
  if (!known(c).length) return [];
  return [{ t: 'dim', s: 'You know how to brew ' + list(known(c).map((id) => c.registry.get<BrewDef>('brews', id)).filter((B): B is NonNullable<typeof B> => !!B).map((B) => an(nameOf(c, B)))) + '. Type brews for what each needs.' }];
}

function brewsVerb(c: GameContext): Line[] {
  if (!v5(c)) return say('You know nothing of alchemy.');
  ensureLife(c);
  const out: Line[] = [];
  const mine = known(c).map((id) => c.registry.get<BrewDef>('brews', id)).filter((B): B is NonNullable<typeof B> => !!B);
  if (!mine.length) out.push({ t: 'text', s: 'You have found no brews yet. Anything that warms, binds, calms, glows, burns or bursts can go in one: brew <one thing> and <another> over a fire or in a pot.' });
  for (const B of mine) out.push({ t: 'text', s: cap(nameOf(c, B)) + ': ' + needsText(B) + '. ' + B.text });
  for (const [id, h] of Object.entries(c.player.habits ?? {})) if (h.n >= HABIT_AT) {
    const B = c.registry.get<BrewDef>('brews', id);
    if (B) out.push({ t: 'dim', s: 'You have come to need ' + nameOf(c, B) + '.' });
  }
  return out;
}

// ---------------------------------------------------------------- drinking

function quaff(c: GameContext, o: Thing, from: string): Line[] | null {
  const B = brewOfKind(c, o.kind);
  if (!B) return null;
  const b = ensureLife(c);
  const meta = c.store.prop(o.id, 'brew') as { sides?: string[] } | undefined;
  if (!c.transfer(o.id, from, 'eaten')) return say('The ' + o.name + ' is gone.');
  const e = B.effect;
  const out: Line[] = [{ t: 'text', s: 'You drink the ' + o.name + '.' + (B.feel ? ' ' + B.feel : '') }];
  if (e.throw && !e.heal && !e.cure) out.push({ t: 'dim', s: 'It was meant for throwing. It burns your throat and does nothing else.' });
  if (e.heal) { const n = heal(c, e.heal); if (!n) out.push({ t: 'dim', s: 'You weren\'t hurt.' }); }
  if (e.light) (c.player.buffs ??= {}).light = c.player.turn + e.light;
  if (e.stamina) b.stamina = limits(c).stamina;
  if (e.focus) b.focus = Math.min(limits(c).focus, b.focus + e.focus);
  if (e.purge && c.player.habits && Object.keys(c.player.habits).length) { c.player.habits = {}; out.push({ t: 'dim', s: 'Every craving goes out of you with it.' }); }
  if (e.cure) out.push(...cureWith(c, o.tags, an(o.name)));
  if (e.mutate) out.push(...mutate(c, 'brew'));
  if (B.addictive) {
    const h = ((c.player.habits ??= {})[B.id] ??= { n: 0, last: 0 });
    h.n += 1; h.last = c.clock.now();
    if (h.n === HABIT_AT) out.push({ t: 'dim', s: 'You notice you have come to need it.' });
  }
  for (const s of meta?.sides ?? []) {
    const S = c.registry.get<SideDef>('brewsides', s);
    if (!S) continue;
    out.push({ t: 'dim', s: S.line });
    const body = b as unknown as Record<string, number>;
    for (const [k, n] of Object.entries(S.body)) {
      if (k === 'hp') out.push(...hurt(c, -n, 'a bad brew'));
      else if (k === 'glow') { (c.player.buffs ??= {}).glowing = c.player.turn + 30; c.player.sneaking = false; }
      else if (typeof body[k] === 'number') body[k] = Math.max(0, Math.min(k === 'stamina' ? limits(c).stamina : NEED_MAX, body[k]! + n));
    }
  }
  return out;
}

/** Cure the player's illness with something carrying these tags, and note the cure in the journal. */
function cureWith(c: GameContext, tags: string[], how: string): Line[] {
  const D = playerIllness(c);
  if (!D) return [];
  if (!D.cure.some((t) => tags.includes(t))) return [{ t: 'dim', s: 'It does nothing for ' + theWord(D.word) + '.' }];
  c.player.sick = undefined;
  return [{ t: 'text', s: cap(theWord(D.word)) + ' lifts.' }, ...journalAdd(c, 'cure', 'Cured ' + theWord(D.word) + ' with ' + how + '.')];
}

function findBrew(c: GameContext, words: string[]): Thing | null {
  if (!words.length) return null;
  const r = c.resolve(words, c.inventory().filter((o) => o.tags.includes('brew')).map((o) => ({ o, where: 'inv' as const })));
  return 'err' in r ? null : r.list[0]!.o;
}

// ---------------------------------------------------------------- throwing

function throwVerb(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('You throw it, and it lands with a thud. You pick it up again.');
  ensureLife(c);
  const text = i.text.toLowerCase();
  const [what, at] = text.split(/\s+(?:at|on|onto|into|over)\s+/);
  const ww = (what ?? '').split(/\s+/).filter((w) => w && !c.parser.filler.has(w));
  if (!ww.length) return say('Throw what?');
  const r = c.resolve(ww, c.inventory().map((o) => ({ o, where: 'inv' as const })));
  if ('err' in r) return say(r.err);
  const o = r.list[0]!.o;
  const B = brewOfKind(c, o.kind);
  // version 51 (#432): in a fight, anything small thrown at what is at you can spoil its next big move
  if (!B?.effect.throw) { const r = throwAt(c, o); if (r) return r; }
  if (!B?.effect.throw) return say('Throwing the ' + o.name + ' would do no good. Throw brews made for it: a flash, fire, acid or sleep brew.');
  const tw = (at ?? '').split(/\s+/).filter((w) => w && !c.parser.filler.has(w));
  const e = B.effect;
  const k = findCreature(c, tw);
  const thing = !k && e.throw === 'melt' && tw.length ? c.resolve(tw, c.scope()) : null;
  const target = thing && !('err' in thing) ? thing.list[0]!.o : null;
  if (!k && !target) return say(tw.length ? 'There is nothing like that here to throw it at.' : creaturesHere(c).length ? 'Throw it at what?' : 'There is nothing here to throw it at.');
  if (!c.transfer(o.id, c.invKey, 'used')) return say('The ' + o.name + ' is gone.');
  recordDeed(c, 'throw-brew', an(o.name));
  c.player.turn += 1;
  const out: Line[] = [];
  if (target) {
    if (c.store.prop(target.id, 'locked') === false || !c.world.kindDef(target.kind).lock) return say('The acid hisses over the ' + target.name + ' and runs off. There was no lock to eat.');
    c.record({ op: 'set', id: target.id, prop: 'locked', value: false });
    return say('The acid hisses into the lock of the ' + target.name + ' and eats it away. It opens.');
  }
  const C = k!;
  if (e.throw === 'flee' || e.throw === 'sleep') {
    const sleep = e.throw === 'sleep';
    const lair = C.lair.slice(3).split(':')[0]!;
    c.record({ op: 'set', id: C.id, prop: 'angry', value: null });
    c.record({ op: 'set', id: C.id, prop: 'held', value: { at: sleep ? c.key() : lair, until: c.clock.now() + realMsFor(sleep ? 6 * 60 : 2 * 60) } });
    if (sleep) c.record({ op: 'set', id: C.id, prop: 'calm', value: c.clock.now() + realMsFor(6 * 60) });
    out.push({ t: 'text', s: sleep ? 'The fumes roll over the ' + C.def.word + '. It sways, folds up and sleeps.' : 'The ' + o.name + ' bursts in a blinding flash. The ' + C.def.word + ' bolts.' });
    return out;
  }
  out.push({ t: 'text', s: 'The ' + o.name + ' bursts over the ' + C.def.word + '.' });
  return out.concat(strike(c, C, e.damage ?? 5, e.throw === 'melt' ? 'poison' : 'fire', 'reflex', 'ranged', 'throw:' + o.id, 2));
}

// ---------------------------------------------------------------- sharing what you found

function scribe(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('You have nothing worth writing down.');
  ensureLife(c);
  const words = i.text.toLowerCase().split(/\s+/).filter((w) => w && !c.parser.filler.has(w) && w !== 'recipe' && w !== 'for' && w !== 'how' && w !== 'make');
  const mine = known(c).map((id) => c.registry.get<BrewDef>('brews', id)).filter((B): B is NonNullable<typeof B> => !!B);
  if (!mine.length) return say('You know no brews to write down.');
  const B = words.length ? mine.find((x) => matches(x, words)) : mine.length === 1 ? mine[0] : null;
  if (!B) return say('Which brew? You know ' + list(mine.map((x) => nameOf(c, x))) + '.');
  const paper = c.inventory().find((o) => o.tags.includes('paper') && !o.tags.includes('recipe') && !o.tags.includes('spellbook') && !o.tags.includes('quest'));
  if (!paper) return say('You need something to write on.');
  if (!c.transfer(paper.id, c.invKey, 'used')) return say('The ' + paper.name + ' is gone.');
  const n = (c.player.tally?.scribed ?? 0) + 1;
  (c.player.tally ??= {}).scribed = n;
  const id = 'scribe:' + c.player.id + ':' + n;
  c.record({ op: 'spawn', id, kind: 'recipe card', at: c.key(), v: c.version, source: 'craft' });
  c.transfer(id, c.key(), c.invKey);
  c.record({ op: 'set', id, prop: 'teaches-brew', value: B.id });
  c.player.last = id;
  return say('You write out how to make ' + an(nameOf(c, B)) + ' on the ' + paper.name + '. Anyone who learns from the card can brew it, and shops will buy it.');
}

/** Studying a recipe card teaches its brew (the study verb asks this first). */
function studyCard(c: GameContext, o: Thing): Line[] | null {
  const id = c.store.prop(o.id, 'teaches-brew') as string | undefined;
  if (!id) return o.tags.includes('recipe') ? say('The ink has run; you can\'t make it out.') : null;
  const B = c.registry.get<BrewDef>('brews', id);
  if (!B) return null;
  if (known(c).includes(B.id)) return say('You already know how to brew ' + an(nameOf(c, B)) + '.');
  ensureLife(c);
  (c.player.brews ??= []).push(B.id);
  return [{ t: 'text', s: 'You read the card until you have it by heart: ' + needsText(B) + ' make ' + an(nameOf(c, B)) + '.' }, ...journalAdd(c, 'learn', 'Learned to brew ' + an(nameOf(c, B)) + ' from a card.')];
}

// ---------------------------------------------------------------- cures by prayer and patch

function prayed(c: GameContext, god: { id: string; name: string; domains: string[] }, favour: number): Line[] {
  const blessing = bless(c, god, favour);
  const D = playerIllness(c);
  if (!D) return blessing;
  if (!D.cure.some((t) => t === 'holy' || t === 'warded') && favour < PRAYER_CURE_FAVOUR) return blessing;
  c.player.sick = undefined;
  return [{ t: 'text' as const, s: 'As you pray, ' + theWord(D.word) + ' leaves you.' }, ...journalAdd(c, 'cure', 'Cured ' + theWord(D.word) + ' by prayer.'), ...blessing];
}
function hacked(c: GameContext): Line[] {
  const D = playerIllness(c);
  if (!D || !D.cure.includes('tech')) return [];
  c.player.sick = undefined;
  return [{ t: 'text', s: 'While you are in, you push a patch through to the implants in your own head. ' + cap(theWord(D.word)) + ' clears.' }, ...journalAdd(c, 'cure', 'Patched out ' + theWord(D.word) + '.')];
}

// ---------------------------------------------------------------- quarantine

/** The epidemic a realm has shut its towns against on a day, if any: one it started, raging at its seat for QUARANTINE_AFTER days, where its law holds. */
export function quarantineAt(c: GameContext, rx: number, ry: number, d: number) {
  const rs = c.world.society.regionSociety(rx, ry), R = rs.realm;
  if (R.v < 5 || !rs.laws.length) return null;
  const [sx, sy] = R.seat;
  return c.chronicle.epidemicsAt(sx, sy, d).find((e) => e.outbreak.realm === R.id && d >= e.since + QUARANTINE_AFTER) ?? null;
}
const sickNow = (c: GameContext) => !!playerIllness(c);
/** Version 46 (round 16, #126): coming into a town under quarantine while sick says plainly that you are in, and fined. */
export const KEPT_OUT_V = 46;

function quarantineExit(c: GameContext, _dir: string, e: import('../engine/world.js').Exit | undefined) {
  if (!e?.to || !sickNow(c) || e.to[2] !== 0) return null;
  const [x, y] = e.to, here = c.world.room(...c.pos()), there = c.world.room(x, y, 0);
  if (!there.settlement || here.settlement?.id === there.settlement.id || c.world.regionOf(x, y).v < 5) return null;
  const [rx, ry] = c.world.regionCoords(x, y);
  const q = quarantineAt(c, rx, ry, day(c));
  if (!q || c.player.sneaking) return null;
  // version 40: a whole sentence (the game used to add "blocks the way west." to "A way through")
  if (c.version >= FLOW_V) return { blocked: 'A guard at the edge of ' + there.settlement.name + ' turns you back: the town is shut against the ' + q.outbreak.disease.word + ', and you are sick. Get well first, or slip past unseen.' };
  return { blocked: 'A guard at the edge of ' + there.settlement.name + ' turns you back: the town is shut against the ' + q.outbreak.disease.word + ', and you are sick. A way through' };
}
/** #452 (version 51): while sick, the rooms of a town shut against the sickness (unless the player is in that town
 * already, or slipping past unseen) are barred, so no way leads into one and no journey there is offered. Worked out once
 * a turn and place; only reads. */
const barredSeen = new WeakMap<object, { at: string; turn: number; test: ((to: [number, number, number]) => boolean) | null }>();
barredHooks.push((c) => {
  if (!sickNow(c) || c.player.sneaking) return null;
  const at = c.key(), turn = c.player.turn ?? 0, seen = barredSeen.get(c.player);
  if (seen && seen.at === at && seen.turn === turn) return seen.test;
  const here = c.world.room(...c.pos()).settlement?.id, d = day(c), byRegion = new Map<string, boolean>();
  const test = (to: [number, number, number]) => {
    if (to[2] !== 0) return false;
    const there = c.world.room(to[0], to[1], 0).settlement;
    if (!there || there.id === here || c.world.regionOf(to[0], to[1]).v < 5) return false;
    const [rx, ry] = c.world.regionCoords(to[0], to[1]), k = rx + ',' + ry;
    let q = byRegion.get(k);
    if (q === undefined) byRegion.set(k, q = !!quarantineAt(c, rx, ry, d));
    return q;
  };
  barredSeen.set(c.player, { at, turn, test });
  return test;
});
function quarantineAfter(c: GameContext, _dir: string, from: [number, number, number]): Line[] {
  const [x, y, z] = c.pos(), rm = c.world.room(x, y, z), was = c.world.room(...from);
  if (z !== 0 || !rm.settlement || was.settlement?.id === rm.settlement.id || !sickNow(c) || c.world.regionOf(x, y).v < 5) return [];
  const [rx, ry] = c.world.regionCoords(x, y);
  const q = quarantineAt(c, rx, ry, day(c));
  if (!q) return [];
  const r = check(c.world.S, c.player.id, 'quarantine:' + rm.settlement.id, c.player.turn, skillLevel(c.registry, c.player, 'stealth'), 6);
  if (r.ok) return [{ t: 'dim', s: 'You slip past the guards into ' + rm.settlement.name + ' unseen.' }];
  // version 46 (round 16, #126): said plainly that you are in, and fined for it
  if (c.version >= KEPT_OUT_V) return levyFine(c, QUARANTINE_FINE, 'break-quarantine', 'the quarantine', 'Guards see you come into ' + rm.settlement.name + ' sick. You may stay, but the town is shut to the sick while the ' + q.outbreak.disease.word + ' rages.');
  return levyFine(c, QUARANTINE_FINE, 'break-quarantine', 'the quarantine', 'The sick are kept out of town while the ' + q.outbreak.disease.word + ' rages.');
}
function quarantineLaws(c: GameContext): Line[] {
  const [x, y] = c.pos();
  if (c.world.regionOf(x, y).v < 5) return [];
  const [rx, ry] = c.world.regionCoords(x, y);
  const q = quarantineAt(c, rx, ry, day(c));
  return q ? [{ t: 'text', s: 'For as long as the ' + q.outbreak.disease.word + ' rages, the sick may not enter any town. (Passed on day ' + (q.since + QUARANTINE_AFTER) + '.)' }] : [];
}

// ---------------------------------------------------------------- the system

export const alchemySystem: System = {
  id: 'alchemy',
  description: 'Alchemy by properties, side effects and habits, recipe cards, cures by brew, prayer and patch, and quarantine (stage 5).',
  actions: { throw: throwVerb, scribe, brews: (c) => brewsVerb(c) },
  tick(c) {
    if (!v5(c) || !c.player.habits) return [];
    const out: Line[] = [];
    const b = ensureLife(c), now = c.clock.now();
    for (const [id, h] of Object.entries(c.player.habits)) {
      const days = (now - h.last) / realMsFor(1440);
      if (days >= FADE_DAYS) { delete c.player.habits[id]; if (h.n >= HABIT_AT) out.push({ t: 'dim', s: 'The craving that dogged you has finally gone.' }); continue; }
      if (h.n < HABIT_AT || days < CRAVE_DAYS) continue;
      b.stamina = Math.min(b.stamina, Math.floor(limits(c).stamina / 2));
      const B = c.registry.get<BrewDef>('brews', id);
      if (B && draw(c.world.S, 'crave', c.player.id, 'turn:' + c.player.turn) < 0.12) out.push({ t: 'dim', s: 'You crave ' + nameOf(c, B) + '. Everything is harder without it.' });
    }
    return out;
  },
  present(c) {
    const [x, y, z] = c.pos(), rm = c.world.room(x, y, z);
    if (!v5(c) || z !== 0 || !rm.settlement || c.world.regionOf(x, y).v < 5) return [];
    const [rx, ry] = c.world.regionCoords(x, y);
    const q = quarantineAt(c, rx, ry, day(c));
    return q ? [{ t: 'dim', s: rm.settlement.name + ' is under quarantine against the ' + q.outbreak.disease.word + '. Guards keep the sick out.' }] : [];
  },
};

makeHooks.push({ make: makeBrew, recipes: recipesHook });
brewHooks.quaff = quaff;
brewHooks.find = findBrew;
powerHooks.prayed = prayed;
powerHooks.hacked = (c) => hacked(c);
powerHooks.study = studyCard;
moveHooks.exit.push(quarantineExit);
moveHooks.after.push(quarantineAfter);
lawHooks.push(quarantineLaws);
