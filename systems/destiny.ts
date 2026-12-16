/**
 * Destinies (generator v35): what a player has set their heart on.
 *
 * `destiny` names the six (Power, Skill, Lineage, Wealth, Renown, Artistry) and how far you are along each;
 * `destiny <name>` sets your heart on one, and you may change it whenever you like. Nothing in the world changes
 * for it: every step is something anyone can do (work, lessons, honours, courting, songs, making), and the
 * destiny only decides which of those the game offers you to tap when nothing more pressing is on. Taps never
 * offer the `destiny` command itself.
 *
 * Steps are marked on the player as they are first reached, for every destiny (`player.destiny.marks`), so a
 * player who changes their mind keeps what they did, and a run can be measured. Reaching your own destiny is a
 * journal entry and changes nothing else: the game goes on, and what was won can still be lost.
 *
 * Reads only fights' absence: nothing here counts a kill (Nemesis rules), and adventurers have destinies of their
 * own only if they choose them.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { bountyHere, huntNow } from './earn.js';
import { odds } from './combat.js';
import type { Creature } from '../engine/creatures.js';
import type { Intent } from '../engine/grammar.js';
import type { Actor } from '../engine/world.js';
import { worldDay } from '../engine/calendar.js';
import { YEAR_DAYS } from '../engine/chronicle.js';
import { realMsFor } from '../engine/clock.js';
import { journalAdd, ensureLife } from '../engine/life.js';
import { skillLevel } from '../engine/body.js';
import { deedsOf } from '../engine/rumours.js';
import { RUMOUR_RANGE } from '../engine/rumours.js';
import { REGION_SIZE } from '../engine/world.js';
import { localCurrency, worthIn, playerAccount } from '../engine/economy.js';
import { opinion } from '../engine/opinion.js';
import { whereabouts, isIn } from '../engine/schedule.js';
import { FLOW_V, TIDY_V, nextHooks, offerToward, readyHooks, type Offer } from '../engine/next.js';
import { cap, list } from '../engine/text.js';
import { personNow } from '../engine/generations.js';
import { SONG_DAYS, SONG_HOP_DAYS, SONG_REACH } from './legends.js';
import { honourOf, rankIn, standingIn, serviceIn, STAND_RANK, PROPOSE_RANK, tradeRank } from './honours.js';
import { courtHere, rulerNow } from './throne.js';
import { heartOf } from './lore.js';
import { teaches, tenderFor, SKILL_FEE, TRAIN_FEE } from './town.js';
import { hireWay, HOUSE_PRICE, type JobDef } from './society.js';
import { forSale } from './transport.js';
import { spouseOf, WOO_DAYS, MARRY_OPINION, type Household } from './household.js';

export const DESTINY_V = 35;
/** Steps are looked at once a world hour (six turns), and songs once a world day. */
const CHECK_TURNS = 6;

export const DESTINIES = ['power', 'skill', 'lineage', 'wealth', 'renown', 'artistry'] as const;
export type DestinyId = (typeof DESTINIES)[number];
export interface DestinyState { id?: DestinyId; chose?: number; marks: Record<string, Record<string, number>>; reached?: Record<string, number>; checked?: number; seen?: number; songs?: { day: number; realms: number } }

interface Step { id: string; word: string; test: (c: GameContext, m: Facts) => boolean }
interface Facts { worth: number; journal: { kind: string; text: string }[]; realms: () => number; h: Household; trades: number; ranks: number }

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const on = (c: GameContext) => c.version >= DESTINY_V;
const today = (c: GameContext) => Math.floor(worldDay(c.clock.now()));
const me = (c: GameContext): DestinyState => ((c.player as { destiny?: DestinyState }).destiny ??= { marks: {} });
const has = (f: Facts, kind: string, re?: RegExp) => f.journal.some((j) => j.kind === kind && (!re || re.test(j.text)));

/** What each destiny asks, step by step; the last step is the destiny itself. */
export const STEPS: Record<DestinyId, { goal: string; steps: Step[] }> = {
  power: { goal: 'rule a realm', steps: [
    { id: 'rank1', word: 'a first rank of honour', test: (_c, f) => f.ranks >= 1 },
    { id: 'rank2', word: 'a second rank', test: (_c, f) => f.ranks >= 2 },
    { id: 'rank3', word: 'a third rank', test: (_c, f) => f.ranks >= 3 },
    { id: 'forward', word: 'your name put forward, or the heir\'s hand', test: (c) => !!(c.player as { stood?: unknown }).stood || !!(c.player as { wed?: unknown }).wed },
    { id: 'rule', word: 'rule a realm', test: (c, f) => !!c.player.rules || has(f, 'rule') },
  ] },
  skill: { goal: 'become a master of a trade', steps: [
    { id: 'way', word: 'learn a way', test: (c) => !!c.player.role && c.player.role !== 'drifter' },
    { id: 'work', word: 'a day\'s work', test: (c) => c.player.workedOn !== undefined },
    { id: 'apprentice', word: 'apprentice', test: (_c, f) => f.trades >= 1 },
    { id: 'journeyman', word: 'journeyman', test: (_c, f) => f.trades >= 2 },
    { id: 'master', word: 'master of a trade', test: (_c, f) => f.trades >= 3 },
  ] },
  lineage: { goal: 'found a household with an heir', steps: [
    { id: 'courting', word: 'court someone', test: (_c, f) => Object.keys(f.h.wooed ?? {}).length > 0 || !!f.h.spouse },
    { id: 'married', word: 'marry', test: (_c, f) => !!f.h.spouse },
    { id: 'child', word: 'a child', test: (_c, f) => (f.h.children ?? []).length > 0 },
    { id: 'heir', word: 'name an heir', test: (_c, f) => !!f.h.heir },
  ] },
  wealth: { goal: 'a home, a mount and 250 coin besides', steps: [
    { id: 'hundred', word: '100 coin', test: (_c, f) => f.worth >= 100 },
    { id: 'mount', word: 'a mount or vehicle', test: (_c, f) => has(f, 'property', /^Bought (?!a house)/) },
    { id: 'home', word: 'a home', test: (_c, f) => has(f, 'property', /house/) || has(f, 'build') || !!f.h.spouse },
    { id: 'rich', word: '250 coin besides', test: (c, f) => f.worth >= 250 && !!me(c).marks.wealth?.mount && !!me(c).marks.wealth?.home },
  ] },
  renown: { goal: 'be sung of in three realms', steps: [
    { id: 'talked', word: 'a deed people talk about', test: (c) => myDeeds(c).length > 0 },
    { id: 'song', word: 'a song of you', test: (_c, f) => f.realms() >= 1 },
    { id: 'two', word: 'sung in two realms', test: (_c, f) => f.realms() >= 2 },
    { id: 'three', word: 'sung in three realms', test: (_c, f) => f.realms() >= 3 },
  ] },
  artistry: { goal: 'a named masterwork', steps: [
    { id: 'made', word: 'make something', test: (_c, f) => has(f, 'art') || has(f, 'craft') || has(f, 'masterwork') },
    { id: 'fine', word: 'a fine piece', test: (_c, f) => has(f, 'art', /^Made a fine/) || has(f, 'masterwork') },
    { id: 'skill4', word: 'a sure hand (craft 4)', test: (c) => skillLevel(c.registry, c.player, 'craft') >= 4 },
    { id: 'masterwork', word: 'a named masterwork', test: (_c, f) => has(f, 'masterwork') },
  ] },
};

/** Version 36: renown asks for songs of four different deeds (where one deed's song could carry far by itself), and the
 * other destinies get more ways to their next step (a way to learn, a teacher to seek, an empty house to buy). */
export const RENOWN_V = 36;
/** The kinds of deed people sing of the player for (a song starts SONG_DAYS after the deed). */
export function sungActs(c: GameContext): number {
  const now = c.clock.now(), DAY = realMsFor(24 * 60);
  return new Set(myDeeds(c).filter((d) => (now - d.t) / DAY >= SONG_DAYS).map((d) => d.act)).size;
}
// (round 12: three kinds were sung of by about turn 1,000 in every run, and five by none in 5,000, so it asks for four; the step ids stay)
export const STEPS_36: typeof STEPS = { ...STEPS, renown: { goal: 'be sung of for four different deeds', steps: [
  { id: 'talked', word: 'a deed people talk about', test: (c) => myDeeds(c).length > 0 },
  { id: 'song', word: 'a song of you', test: (c) => sungActs(c) >= 1 },
  { id: 'two', word: 'songs of two different deeds', test: (c) => sungActs(c) >= 2 },
  { id: 'three', word: 'songs of four different deeds', test: (c) => sungActs(c) >= 4 },
] } };
/** The steps of every destiny as a game at this version asks them. */
// version 36: 250 besides a home and a mount was more than a month of wages, needs and bounties could make
STEPS_36.wealth = { goal: 'a home, a mount and 100 coin besides', steps: STEPS.wealth.steps.map((s) => (s.id === 'rich'
  ? { id: 'rich', word: '100 coin besides', test: (c: GameContext, f: Facts) => f.worth >= 100 && !!me(c).marks.wealth?.mount && !!me(c).marks.wealth?.home } : s)) };
/** Version 37 (round 13): four destinies came too easily once a tapping player stopped dying so often (Skill 80%, Lineage
 * 60%, Renown 75%, Artistry 100% of runs in a week), so each asks for one more step, the same for everyone who reaches
 * it: a name in your trade, an heir come of age, songs of a fifth kind of deed, and a master's hand. Step ids before it stay. */
export const HARDER_V = 37;
/** The level a trade's master must reach to be named in it (a trade's master rank is level 6). */
export const NAMED_LEVEL = 8;
/** The craft a master's hand has. */
export const HAND_LEVEL = 7;
/** Different deeds sung of (songs reach every realm near within a few days, so realms tell nothing apart). */
export const SUNG_DEEDS = 5, SUNG_DEEDS_WORD = 'five';
const tradeLevel = (c: GameContext) => { const sk = tradeSkill(c); return sk ? skillLevel(c.registry, c.player, sk) : 0; };
export const STEPS_37: typeof STEPS = {
  ...STEPS_36,
  skill: { goal: 'make a name in a trade', steps: [...STEPS_36.skill.steps,
    { id: 'named', word: 'a name in your trade (level ' + NAMED_LEVEL + ')', test: (c, f) => f.trades >= 3 && tradeLevel(c) >= NAMED_LEVEL }] },
  lineage: { goal: 'found a household with an heir come of age', steps: STEPS_36.lineage.steps.map((s) => (s.id === 'heir'
    ? { id: 'heir', word: 'an heir come of age', test: (_c: GameContext, f: Facts) => !!f.h.heir && (f.h.children ?? []).some((k) => k.grown) } : s)) },
  renown: { goal: 'be sung of for ' + SUNG_DEEDS_WORD + ' different deeds', steps: [...STEPS_36.renown.steps,
    { id: 'five', word: 'songs of ' + SUNG_DEEDS_WORD + ' different deeds', test: (c) => sungActs(c) >= SUNG_DEEDS }] },
  artistry: { goal: 'a named masterwork, and a master\'s hand', steps: [...STEPS_36.artistry.steps,
    { id: 'hand', word: 'a master\'s hand (craft ' + HAND_LEVEL + ')', test: (c, f) => has(f, 'masterwork') && skillLevel(c.registry, c.player, 'craft') >= HAND_LEVEL }] },
};
/** Version 38 (round 14): every goal reads as something done in the fulfilment line ("you gain a home…"). The bar for
 * skill and wealth stays as round 13 set it (raising it was tried, and round 14 measures the dire changes alone). */
export const GOALS_V = 38;
export const NAMED_LEVEL_38 = 8, RICH_38 = 100;
export const STEPS_38: typeof STEPS = {
  ...STEPS_37,
  skill: { goal: STEPS_37.skill.goal, steps: STEPS_37.skill.steps.map((s) => (s.id === 'named'
    ? { id: 'named', word: 'a name in your trade (level ' + NAMED_LEVEL_38 + ')', test: (c: GameContext, f: Facts) => f.trades >= 3 && tradeLevel(c) >= NAMED_LEVEL_38 } : s)) },
  wealth: { goal: 'gain a home, a mount and ' + RICH_38 + ' coin besides', steps: STEPS_37.wealth.steps.map((s) => (s.id === 'rich'
    ? { id: 'rich', word: RICH_38 + ' coin besides', test: (c: GameContext, f: Facts) => f.worth >= RICH_38 && !!me(c).marks.wealth?.mount && !!me(c).marks.wealth?.home } : s)) },
  artistry: { goal: 'make a named masterwork with a master\'s hand', steps: STEPS_37.artistry.steps },
};
/** Version 39 (round 14, try 6): with fights common, skill and renown still came to 85% of runs in a week and artistry's
 * master's hand to 10%, so skill asks for a second trade mastered, renown for songs of a sixth kind of deed, and a
 * master's hand is craft 6 (a trade's master rank). Step ids before them stay. */
export const GOALS_39 = 39;
export const SECOND_LEVEL = 6, SUNG_DEEDS_39 = 6, HAND_LEVEL_39 = 6;
/** The best job skill besides the trade you work most. */
export function secondTrade(c: GameContext): { skill: string; level: number } | null {
  const top = tradeSkill(c), jobs = [...new Set(c.registry.all<JobDef>('jobs').map((j) => j.skill))].filter((k) => k !== top);
  return jobs.map((k) => ({ skill: k, level: skillLevel(c.registry, c.player, k), pts: (c.player.skills ?? {})[k] ?? 0 })).sort((a, b) => b.level - a.level || b.pts - a.pts)[0] ?? null;
}
export const STEPS_39: typeof STEPS = {
  ...STEPS_38,
  skill: { goal: 'make a name in a trade and master a second', steps: [...STEPS_38.skill.steps,
    { id: 'second', word: 'master a second trade (level ' + SECOND_LEVEL + ')', test: (c) => (secondTrade(c)?.level ?? 0) >= SECOND_LEVEL && me(c).marks.skill?.named !== undefined }] },
  renown: { goal: 'be sung of for six different deeds', steps: [...STEPS_38.renown.steps,
    { id: 'six', word: 'songs of six different deeds', test: (c) => sungActs(c) >= SUNG_DEEDS_39 }] },
  artistry: { goal: STEPS_38.artistry.goal, steps: STEPS_38.artistry.steps.map((s) => (s.id === 'hand'
    ? { id: 'hand', word: 'a master\'s hand (craft ' + HAND_LEVEL_39 + ')', test: (c: GameContext, f: Facts) => has(f, 'masterwork') && skillLevel(c.registry, c.player, 'craft') >= HAND_LEVEL_39 } : s)) },
};
export const stepsFor = (v: number): typeof STEPS => (v >= GOALS_39 ? STEPS_39 : v >= GOALS_V ? STEPS_38 : v >= HARDER_V ? STEPS_37 : v >= RENOWN_V ? STEPS_36 : STEPS);

/** The player's own deeds that people sing of (not in a mask or under another name). */
function myDeeds(c: GameContext) {
  return deedsOf(c).filter((d) => d.who === c.player.id && !d.mask && !d.as && d.act !== 'plant' && !!c.registry.get<{ id: string; spreads?: boolean }>('deeds', d.act)?.spreads);
}
const span = (lo: number, hi: number) => { const o: number[] = []; for (let v = lo; v < hi; v += 2) o.push(v); o.push(hi); return o; };
/** Realms where a song of the player is sung now (legends.ts: a song starts SONG_DAYS after the deed and goes a region every
 * SONG_HOP_DAYS, as far as the news and a little further each year). */
export function songRealms(c: GameContext): number {
  const now = c.clock.now(), DAY = realMsFor(24 * 60), out = new Set<string>();
  for (const d of myDeeds(c)) {
    const e = (now - d.t) / DAY;
    if (e < SONG_DAYS) continue;
    const years = Math.floor(e / YEAR_DAYS);
    const h = Math.min(Math.floor((e - SONG_DAYS) / SONG_HOP_DAYS), RUMOUR_RANGE + Math.min(SONG_REACH, years));
    const [x, y] = d.at.split(',').map(Number) as [number, number];
    const dx = Math.floor(x / REGION_SIZE), dy = Math.floor(y / REGION_SIZE);
    // realms are blocks of regions: every other region across the square, and its far edge, finds them all
    for (const rx of span(dx - h, dx + h)) for (const ry of span(dy - h, dy + h)) out.add(c.world.society.realmOf(rx, ry).id);
    if (out.size >= 3) break;
  }
  return out.size;
}

function facts(c: GameContext, songs: boolean): Facts {
  const s = me(c);
  const acct = playerAccount(c.player.id), cur = localCurrency(c);
  let realms: number | null = null;
  return {
    worth: worthIn(c, acct, cur),
    journal: (c.player.journal ?? []).filter((j) => j.turn >= (s.seen ?? 0) - 1),
    realms: () => {
      if (realms !== null) return realms;
      if (!songs && s.songs) return (realms = s.songs.realms);
      realms = songRealms(c);
      s.songs = { day: today(c), realms };
      return realms;
    },
    h: ((c.player as { household?: Household }).household ?? {}),
    trades: tradeRank(c),
    ranks: Math.max(0, ...Object.values((c.player as { honours?: Record<string, number> }).honours ?? {})),
  };
}

/** Mark every step newly reached, for every destiny; say so for the player's own. */
function check(c: GameContext, force = false): Line[] {
  const s = me(c), t = c.player.turn ?? 0;
  if (!force && s.checked !== undefined && t - s.checked < CHECK_TURNS) return [];
  s.checked = t;
  const songs = !s.songs || s.songs.day !== today(c);
  const f = facts(c, songs);
  const out: Line[] = [];
  for (const id of DESTINIES) {
    const m = (s.marks[id] ??= {});
    const { steps, goal } = stepsFor(c.version)[id];
    for (const st of steps) {
      if (m[st.id] !== undefined || !st.test(c, f)) continue;
      m[st.id] = t;
      const last = st === steps[steps.length - 1];
      if (last) (s.reached ??= {})[id] = t;
      if (s.id !== id) continue;
      if (last) out.push({ t: 'event', s: 'Your destiny is fulfilled: you ' + goal + '. The world goes on, and so do you.' }, ...journalAdd(c, 'destiny', 'Fulfilled my destiny: ' + goal + '.'));
      else if (c.version >= TIDY_V) {
        // version 41: how far, and what comes next, so the player can see the way
        const done = steps.filter((x) => m[x.id] !== undefined).length, next = steps.find((x) => m[x.id] === undefined);
        out.push({ t: 'event', s: 'A step toward your destiny (' + done + ' of ' + steps.length + '): ' + st.word + '.' + (next ? ' Next: ' + next.word + '.' : '') }, ...journalAdd(c, 'destiny', 'A step toward my destiny: ' + st.word + '.'));
      }
      else out.push({ t: 'dim', s: 'A step toward your destiny: ' + st.word + '.' });
    }
  }
  s.seen = t;
  return out;
}

function destiny(c: GameContext, i: Intent): Line[] {
  if (!on(c)) return say('Your fate is your own business.');
  const s = me(c);
  check(c, true);
  const w = i.text.toLowerCase().trim().replace(/^(?:of |to )/, '');
  const pickId = DESTINIES.find((d) => w && (d.startsWith(w) || w.startsWith(d) || stepsFor(c.version)[d].goal.includes(w)));
  if (w && !pickId) return say('Destinies are ' + list(DESTINIES.map(cap)) + '. Type destiny and one of them.');
  if (pickId) {
    if (s.id === pickId) return say('Your heart is set on ' + cap(pickId) + ' already: ' + stepsFor(c.version)[pickId].goal + '.');
    s.id = pickId; s.chose = c.player.turn ?? 0;
    ensureLife(c);
    return [{ t: 'event', s: 'You set your heart on ' + cap(pickId) + ': to ' + stepsFor(c.version)[pickId].goal + '.' }, { t: 'dim', s: 'When nothing more pressing is on, I will offer you the next step toward it. Type destiny to see how far you are.' }];
  }
  const out: Line[] = [{ t: 'title', s: 'Destinies' }];
  for (const d of DESTINIES) {
    const m = s.marks[d] ?? {}, steps = stepsFor(c.version)[d].steps, done = steps.filter((x) => m[x.id] !== undefined).length;
    const next = steps.find((x) => m[x.id] === undefined);
    out.push({ t: 'text', s: (s.id === d ? '> ' : '') + cap(d) + ': ' + stepsFor(c.version)[d].goal + '. ' + (next ? done + ' of ' + steps.length + ' steps; next, ' + next.word + '.' : 'Fulfilled.') });
  }
  out.push({ t: 'dim', s: s.id ? 'Your heart is set on ' + cap(s.id) + '. Type destiny and another name to change it.' : 'Type destiny and a name to set your heart on one. Each only changes what I offer you to do.' });
  return out;
}

// ------------------------------------------------------------------ offers: the next step, when nothing more pressing is on

const worked = (c: GameContext) => c.player.workedOn === today(c);
const jobOf = (c: GameContext, a: Actor | null) => (a?.person ? c.registry.all<JobDef>('jobs').find((j) => j.people.includes(a.person!)) : undefined);
/** The skill of the work the player does most (or any job's skill they have practised most). */
function tradeSkill(c: GameContext): string | null {
  const jobs = new Set(c.registry.all<JobDef>('jobs').map((j) => j.skill));
  const best = Object.entries(c.player.skills ?? {}).filter(([k]) => jobs.has(k)).sort((a, b) => b[1] - a[1])[0];
  return best?.[0] ?? null;
}
function workHere(c: GameContext, why: string): Offer | null {
  const a = c.actorHere(), J = jobOf(c, a);
  if (!a || !J || worked(c) || whereabouts(c.registry, a.person!, c.phase()) !== 'work' || opinion(c, a.id) <= -25) return null;
  const b = ensureLife(c);
  if (b.fatigue + J.fatigue > 90) return null;
  return { cmd: 'work', say: why + ' You could try: work.' };
}
function lessonHere(c: GameContext, skill: string | null, why: string): Offer | null {
  const a = c.actorHere();
  if (!a || !skill || (c.player.lessons ?? {})[a.id] === today(c) || opinion(c, a.id) < -5) return null;
  const roles = teaches(c, a);
  if (!roles.some((R) => Object.keys(R.skills ?? {}).includes(skill))) return null;
  if (!tenderFor(c, SKILL_FEE, localCurrency(c, a.genre))) return null;
  const word = c.registry.get<{ word: string } & import('../engine/packs.js').Entry>('skills', skill)?.word ?? skill;
  return { cmd: 'train ' + word, note: 'a lesson costs ' + SKILL_FEE, keep: true, say: cap(a.name.split(/[ ,]/)[0]!) + ' could give you a lesson in ' + word + '. ' + why + ' You could try: train ' + word + '.' };
}
function toEmployer(c: GameContext): Offer | null {
  if (worked(c)) return null;
  const l = hireWay(c, c.actorHere());
  return l?.opts?.[0] ? { cmd: l.opts[0], say: l.s } : null;
}
/** The nearest person in this town for whom `want` holds, and the way there. */
function towardPerson(c: GameContext, want: (a: Actor) => boolean, why: (a: Actor) => string): Offer | null {
  const [x, y, z] = c.pos();
  const st = z === 0 && c.world.room(x, y, z).settlement ? c.world.places.settlementAt(x, y)?.s : undefined;
  if (!st) return null;
  let best: { a: Actor; d: number; cx: number; cy: number } | null = null;
  for (const cell of st.cells) {
    const [cx, cy] = cell.split(',').map(Number) as [number, number];
    const rm = c.world.room(cx, cy, 0), a = rm.actor;
    const d = Math.abs(cx - x) + Math.abs(cy - y);
    if (!a?.person || d === 0 || !isIn(c.registry, a, c.phase(), rm.v, c.version) || !want(a)) continue;
    if (!best || d < best.d) best = { a, d, cx, cy };
  }
  return best ? offerToward(c, { id: 'person:' + best.a.id, name: best.a.name, x: best.cx, y: best.cy, type: 'person' }, why(best.a)) : null;
}
/** Version 40: back to the one being courted, where they were courted, on a day not spent with them yet (or any day,
 * once they would say yes). Null while they are out, or on a day already spent with them. */
function toCourted(c: GameContext, id: string, w: { days: number; last: number; at?: string }): Offer | null {
  if (!w.at) return null;
  const [x, y, z] = w.at.split(',').map(Number) as [number, number, number];
  const rm = c.world.room(x, y, z), a = rm.actor;
  if (!a || a.id !== id || !wooable(c, a)) return null;
  const ready = w.days >= WOO_DAYS && opinion(c, id) >= MARRY_OPINION;
  if (!ready && w.last === today(c)) return null;
  const first = cap(a.name.split(/[ ,]/)[0]!), st = c.world.places.settlementAt(x, y)?.s;
  const why = first + (ready ? ' would say yes if you asked.' : ' would be glad to see you again.') + (st ? ' They live in ' + st.name + '.' : '');
  // away from their town: travel to the town; in it: to their door, when they are in
  const [px, py] = c.pos(), here = c.world.places.settlementAt(px, py)?.s;
  if (st && here?.id !== st.id) return offerToward(c, { id: st.id, name: st.name, x, y, type: 'settlement' }, why);
  if (!isIn(c.registry, a, c.phase(), rm.v, c.version)) return null;
  return offerToward(c, { id: 'person:' + a.id, name: a.name, x, y, type: 'person' }, why);
}
/** A realm's court, if its seat is near enough to walk toward. */
function towardCourt(c: GameContext, why: string): Offer | null {
  const [x, y, z] = c.pos();
  if (z !== 0) return null;
  const R = c.world.society.realmOf(...c.world.regionCoords(x, y));
  if (R.v < 5) return null;
  const [hx, hy] = heartOf(c, ...R.seat);
  const st = c.world.places.settlementAt(hx, hy)?.s;
  return offerToward(c, { id: st?.id ?? 'court:' + R.id, name: st?.name ?? R.name, x: hx, y: hy, type: 'settlement' }, why);
}

/** Version 36: a way (a role) to learn here that teaches one of these skills, for a drifter who can pay for it. */
function wayHere(c: GameContext, skills: string[], why: string): Offer | null {
  const a = c.actorHere();
  if (c.version < RENOWN_V || !a || (c.player.role && c.player.role !== 'drifter') || opinion(c, a.id) < -5) return null;
  const R = teaches(c, a).find((r) => Object.keys(r.skills ?? {}).some((k) => skills.includes(k)));
  if (!R || !tenderFor(c, TRAIN_FEE, localCurrency(c, a.genre))) return null;
  return { cmd: 'train ' + R.word, note: 'it costs ' + TRAIN_FEE, keep: true, say: cap(a.name.split(/[ ,]/)[0]!) + ' could teach you the ways of a ' + R.word + '. ' + why + ' You could try: train ' + R.word + '.' };
}
/** Version 36: the nearest teacher in town of a way (for a drifter) or a lesson (once a day each) in one of these skills. */
function towardTeacher(c: GameContext, skills: string[], why: string): Offer | null {
  if (c.version < RENOWN_V || !skills.length) return null;
  const drifter = !c.player.role || c.player.role === 'drifter', day = today(c);
  const fee = drifter ? TRAIN_FEE : SKILL_FEE;
  if (!tenderFor(c, fee, localCurrency(c))) return null;
  return towardPerson(c, (a) => opinion(c, a.id) >= -5 && (drifter || (c.player.lessons ?? {})[a.id] !== day) && teaches(c, a).some((r) => Object.keys(r.skills ?? {}).some((k) => skills.includes(k))),
    (a) => cap(a.name.split(/[ ,]/)[0]!) + ' teaches ' + (drifter ? 'a way' : 'lessons') + ' in this town. ' + why);
}
/** Version 36: the nearest empty house in this town nobody owns, for a player who can buy it. */
function towardHouse(c: GameContext, why: string): Offer | null {
  const [x, y, z] = c.pos();
  const st = c.version >= RENOWN_V && z === 0 && c.world.room(x, y, z).settlement ? c.world.places.settlementAt(x, y)?.s : undefined;
  if (!st) return null;
  let best: { d: number; cx: number; cy: number } | null = null;
  for (const cell of st.cells) {
    const [cx, cy] = cell.split(',').map(Number) as [number, number];
    const d = Math.abs(cx - x) + Math.abs(cy - y);
    if (d === 0 || (best && d >= best.d)) continue;
    const h = c.roomThings(cx + ',' + cy + ',0').find((o) => o.kind === 'empty house');
    if (h && !c.store.prop(h.id, 'owner')) best = { d, cx, cy };
  }
  return best ? offerToward(c, { id: 'house:' + best.cx + ',' + best.cy, name: 'an empty house', x: best.cx, y: best.cy, type: 'house' }, why) : null;
}
/** Version 36: a bounty as a way to wealth: collect one that is owed, go after one you were told of while the
 * fight is fair, back to whoever pays it once it is dead, or ask a poster here what this week's is. */
function bountyWay(c: GameContext): Offer | null {
  if (c.version < RENOWN_V) return null;
  const here = bountyHere(c);
  if (here?.killed && !here.paid) return { cmd: 'collect bounty', keep: true, say: 'The bounty is yours to collect. You could try: collect bounty.' };
  const fair = (alive: Creature[]) => alive.some((k) => (odds(c, k) ?? 1) >= 0.5);
  const n = huntNow(c);
  const go = (name: string, x: number, y: number, why: string): Offer | null => {
    const [px, py, pz] = c.pos();
    if (pz !== 0 || (px === x && py === y)) return null;
    const cmd = 'travel to ' + name.toLowerCase();
    if (Math.abs(x - px) + Math.abs(y - py) >= 3 && (c.player.recent ?? []).slice(-1)[0] !== cmd) return { cmd, say: why + ' You could try: ' + cmd + '.' };
    return offerToward(c, { id: 'hunt:' + x + ',' + y, name, x, y, type: 'lair' }, why);
  };
  if (n && !n.paid) {
    if (n.killed) { const [hx, hy] = n.h.at.split(',').map(Number) as [number, number]; const o = go(n.h.who, hx, hy, n.h.who + ' owes you the bounty.'); if (o) return o; }
    else if (fair(n.alive)) { const [kx, ky, kz] = n.alive[0]!.at.split(',').map(Number) as [number, number, number]; const o = kz === 0 ? go('the ' + n.h.word, kx, ky, 'The bounty is on the ' + n.h.word + '.') : null; if (o) return o; }
  }
  if (here && !here.told && !here.paid && !here.killed && fair(here.alive)) return { cmd: 'bounties', say: 'There may be a bounty to earn here. You could try: bounties.' };
  return null;
}

/** Version 36: out in the wild by day with the day's work still to do: the nearest town you know, where work is. */
function toTown(c: GameContext, why: string): Offer | null {
  const [x, y, z] = c.pos();
  if (c.version < RENOWN_V || z !== 0 || worked(c) || c.phase() === 'night' || c.world.room(x, y, z).settlement) return null;
  const e = c.world.places.near(x, y, 1).find((p) => p.type === 'settlement' && p.d > 0 && p.d <= 24 && (c.player.known?.[p.id] || c.player.seen[p.x + ',' + p.y + ',0']) && c.world.room(p.x, p.y, 0).exists);
  return e ? offerToward(c, e, why) : null;
}

/** The skills of the work people pay for by the day. */
const jobSkills = (c: GameContext) => [...new Set(c.registry.all<JobDef>('jobs').map((j) => j.skill))];

const wooable = (c: GameContext, a: Actor) => {
  const p = personNow(c, a);
  return (p.age ?? 18) >= 18 && !spouseOf(c, a.id) && opinion(c, a.id) > -5 && (c.version < 5 || rulerNow(c, c.world.society.realmOf(...c.world.regionCoords(c.pos()[0], c.pos()[1]))).name !== p.name);
};

const OFFERS: Record<DestinyId, (c: GameContext) => Offer | null> = {
  skill: (c) => {
    // version 39: once named in your trade, lessons go to the second trade
    const named = c.version >= GOALS_39 && me(c).marks.skill?.named !== undefined;
    const sk = named ? secondTrade(c)?.skill ?? tradeSkill(c) : tradeSkill(c), want = sk ? [sk] : jobSkills(c);
    return wayHere(c, want, 'A way of your own makes a trade come easier.') ?? workHere(c, 'A day\'s work keeps your hands learning.') ?? lessonHere(c, sk, 'Lessons make a master sooner.')
      ?? (c.player.role && c.player.role !== 'drifter' ? toEmployer(c) : towardTeacher(c, want, 'A way of your own makes a trade come easier.') ?? toEmployer(c))
      ?? towardTeacher(c, want, 'Lessons make a master sooner.');
  },
  wealth: (c) => {
    const m = me(c).marks.wealth ?? {}, f = worthIn(c, playerAccount(c.player.id), localCurrency(c));
    if (m.mount === undefined) {
      // something that carries you over land first (a boat in a heath town only waits to be dragged), and only with
      // a day's money besides, so a purchase never leaves you unable to eat
      const T = forSale(c).filter((t) => t.price + 20 <= f).sort((a, b) => Number(!a.ability.includes('land')) - Number(!b.ability.includes('land')) || a.price - b.price)[0];
      if (T) return { cmd: 'buy ' + T.id, note: 'it costs ' + T.price, keep: true, say: 'You can afford ' + (/^[aeiou]/.test(T.id) ? 'an ' : 'a ') + T.id + ' here for ' + T.price + '. You could try: buy ' + T.id + '.' };
    }
    if (m.home === undefined && f >= HOUSE_PRICE && c.roomThings(c.key()).some((o) => o.kind === 'empty house') && !c.store.prop(c.roomThings(c.key()).find((o) => o.kind === 'empty house')!.id, 'owner')) {
      return { cmd: 'buy house', note: 'it costs ' + HOUSE_PRICE, keep: true, say: 'This house stands empty, and you can afford it. You could try: buy house.' };
    }
    if (m.home === undefined && f >= HOUSE_PRICE) { const h = towardHouse(c, 'You could buy a house of your own now.'); if (h) return h; }
    return bountyWay(c) ?? workHere(c, 'A day\'s wage adds up.') ?? toEmployer(c) ?? toTown(c, 'There is paid work in town.');
  },
  power: (c) => {
    const R = courtHere(c);
    if (R) {
      const H = honourOf(c, R);
      if (!H) return null;
      const rank = rankIn(c, R), next = H.ranks[rank], r = rulerNow(c, R);
      if (r.player === c.player.id || r.consort === c.player.id) return null;
      if (next && standingIn(c, R) >= next.standing && serviceIn(c, R, H) >= next.service && (!next.fee || tenderFor(c, next.fee, localCurrency(c)))) return { cmd: 'seek advancement', note: next.fee ? 'the fee is ' + next.fee : undefined, keep: true, say: 'The court would raise you to ' + next.title + ' now. You could try: seek advancement.' };
      const stood = (c.player as { stood?: { realm: string; k: number } }).stood;
      if (H.succession !== 'heredity' && rank >= STAND_RANK && !r.vacant && !c.player.rules) {
        const nx = c.chronicle.nextElection(R, today(c) + 1);
        if (nx && !(stood?.realm === R.id && stood.k === nx.k)) return { cmd: 'stand for election', keep: true, say: 'You have the rank to stand at the next choosing. You could try: stand for election.' };
      }
      if (H.succession === 'heredity' && rank >= PROPOSE_RANK && !r.vacant && !(c.player as { wed?: unknown }).wed) {
        const season = Math.floor(today(c) / 12);
        if (c.store.prop('throne:' + R.id, 'suit:' + r.n + ':' + c.player.id) !== season && !c.store.prop('throne:' + R.id, 'wed:' + r.n)) return { cmd: 'propose', keep: true, say: 'You have the rank to ask for the heir\'s hand. You could try: propose.' };
      }
      // version 37: waiting for a choosing already stood at: work and errands raise standing meanwhile, and you can go
      if (c.version >= HARDER_V && stood?.realm === R.id) return workHere(c, 'The choosing is days off; work here raises your standing, and you will hear the count wherever you are.') ?? toEmployer(c);
      return null;
    }
    // ready for the next rank, or to stand: go to court (service comes from needs, which are offered anyway)
    const [x, y] = c.pos(), Rh = c.world.society.realmOf(...c.world.regionCoords(x, y)), H = Rh.v >= 5 ? honourOf(c, Rh) : undefined;
    if (!H) return null;
    const rank = rankIn(c, Rh), next = H.ranks[rank];
    const ready = next && standingIn(c, Rh) >= next.standing && serviceIn(c, Rh, H) >= next.service;
    return ready || rank >= STAND_RANK ? towardCourt(c, 'The court of ' + Rh.name + ' would hear you now.') : null;
  },
  lineage: (c) => {
    const h = (c.player as { household?: Household }).household ?? {};
    const kids = h.children ?? [];
    if (kids.length && !h.heir) return { cmd: 'heir ' + kids[0]!.name.toLowerCase(), say: 'You could name ' + kids[0]!.name + ' your heir. You could try: heir ' + kids[0]!.name.toLowerCase() + '.' };
    if (h.spouse) return null;
    const a = c.actorHere();
    // version 40: one courtship, carried through: once someone has been courted, the others met on the road are only
    // passed by, and the courtship goes back to them (round 15 courted about 200 people for a day each and never wed)
    const fav = Object.entries(h.wooed ?? {}).sort((x, y) => y[1].days - x[1].days)[0];
    if (c.version >= FLOW_V && fav?.[1].at && a?.id !== fav[0]) return toCourted(c, fav[0], fav[1]);
    if (a?.person && wooable(c, a)) {
      const w = h.wooed?.[a.id];
      if (w && w.days >= WOO_DAYS && opinion(c, a.id) >= MARRY_OPINION) return { cmd: 'marry', keep: true, say: cap(a.name.split(/[ ,]/)[0]!) + ' would say yes. You could try: marry.' };
      if (!w || w.last !== today(c)) return { cmd: 'woo', keep: true, say: 'You could spend some time with ' + a.name.split(/[ ,]/)[0] + '. You could try: woo.' };
    }
    // the one you have been courting, if they are in town; else anyone you might court
    return towardPerson(c, (b) => (fav ? b.id === fav[0] : wooable(c, b)) && h.wooed?.[b.id]?.last !== today(c), (b) => cap(b.name.split(/[ ,]/)[0]!) + (fav ? ' would be glad to see you again.' : ' is in town, and unwed.'));
  },
  renown: (c) => {
    // a work in a town square is a deed people talk about; needs and bounties are offered anyway
    const rm = c.world.room(...c.pos());
    if (rm.settlement?.square && c.player.composedOn !== today(c)) return { cmd: 'compose a song about ' + rm.settlement.name.toLowerCase(), say: 'People would sing about a song made here. You could try: compose a song about ' + rm.settlement.name.toLowerCase() + '.' };
    return null;
  },
  artistry: (c) => {
    const rm = c.world.room(...c.pos());
    if (rm.settlement?.square && c.player.composedOn !== today(c)) return { cmd: 'compose a mural about ' + rm.settlement.name.toLowerCase(), say: 'The square has room for a mural. You could try: compose a mural about ' + rm.settlement.name.toLowerCase() + '.' };
    return wayHere(c, ['craft'], 'A way that knows making steadies your hand.') ?? lessonHere(c, 'craft', 'A surer hand makes finer work.')
      ?? towardTeacher(c, ['craft'], 'A surer hand makes finer work.') ?? (c.version >= RENOWN_V ? workHere(c, 'A day\'s wage pays for lessons.') ?? toEmployer(c) : null);
  },
};

// version 37: a step that can be taken now (the court would raise you, you can stand, you can afford the house here, the
// one you court would say yes) comes before someone new to talk to
readyHooks.push((c) => {
  if (!on(c) || c.version < HARDER_V) return null;
  const b = c.player.body;
  if (b && (b.thirst >= 50 || b.hunger >= 50 || b.fatigue >= 70)) return null;
  const id = me(c).id;
  const o = id ? OFFERS[id](c) : null;
  return o && (READY.test(o.cmd) || (id === 'power' && /would hear you now/.test(o.say ?? ''))) ? o : null;
});
const READY = /^(seek advancement|stand for election|propose|marry|buy house|heir |buy )/;

nextHooks.unshift((c) => {
  if (!on(c)) return null;
  // version 36: the body first (thirst, hunger, sleep): a destiny waits for nothing more pressing
  const b = c.player.body;
  if (c.version >= RENOWN_V && b && (b.thirst >= 50 || b.hunger >= 50 || b.fatigue >= 70)) return null;
  const id = me(c).id;
  return id ? OFFERS[id](c) : null;
});

export const destinySystem: System = {
  id: 'destiny',
  description: 'Destinies: what a player has set their heart on, and the next step toward it (generator v35).',
  actions: { destiny },
  tick: (c) => (on(c) ? check(c) : []),
};
