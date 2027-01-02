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
import { bountyHere, huntNow, NEAREST_QUARRY_V, QUARRY_FAIR_V } from './earn.js';
import { odds } from './combat.js';
import type { Creature } from '../engine/creatures.js';
import type { Intent } from '../engine/grammar.js';
import type { Actor } from '../engine/world.js';
import { SEASON_DAYS, worldDay } from '../engine/calendar.js';
import { YEAR_DAYS } from '../engine/chronicle.js';
import { realMsFor } from '../engine/clock.js';
import { journalAdd, ensureLife, limits } from '../engine/life.js';
import { practise, skillLevel } from '../engine/body.js';
import { deedsOf, standings, wordsOf, recordDeed, rumoursAt, FORM_V, type DeedDef, type DeedDelta } from '../engine/rumours.js';
import { RUMOUR_RANGE } from '../engine/rumours.js';
import { REGION_SIZE } from '../engine/world.js';
import { REALM_SIZE } from '../engine/society.js';
import { actorAccount, localCurrency, money, pay, worthIn, playerAccount, priceHooks } from '../engine/economy.js';
import { opinion, like } from '../engine/opinion.js';
import { draw, int, stream } from '../engine/streams.js';
import { whereabouts, isIn } from '../engine/schedule.js';
import { FLOW_V, TIDY_V, MIDDLE_TURNS, aimHooks, earnHooks, nextHooks, offerToward, readyHooks, acceptable, type Offer } from '../engine/next.js';
import { STALL, actOf, lets, noteBeat, aimHook, stallHook, storyOn } from '../engine/story.js';
import { cap, list, an, compass, distWord } from '../engine/text.js';
import { followHooks, walkHooks, wayFor } from '../engine/game.js';
import { personNow } from '../engine/generations.js';
import { SONG_DAYS, SONG_HOP_DAYS, SONG_REACH, TALES_V, freshTale, singable, songAt, songBegins } from './legends.js';
import { honourOf, rankIn, standingIn, serviceIn, weightOf, STAND_RANK, PROPOSE_RANK, RULE_V, REIGN_V, tradeRank } from './honours.js';
import { courtHere, courtSpot, rulerNow } from './throne.js';
import { formsLeft, heartOf, madeWorks, materialFor, WORKS_V, CHOOSE_V, workOffer, spoiledBy, WEATHER_V, PLAN_V, planWords } from './lore.js';
import { canTrade, keepCoinHooks, shopOf, teaches, tenderFor, SKILL_FEE, TRAIN_FEE } from './town.js';
import { ARRIVE_WORK_V, atWorkBy, hireWay, HOUSE_PRICE, playerIllness, type JobDef } from './society.js';
import { needOf, takeableNeed, needNear, DEED_FORMS, climbed, backToRealm, anchorHooks, handInDue, jobPlaces, bountyWorth, MEND_V } from './quests.js';
import { roleHere } from './events.js';
import { forSale, WALK_REACH, type TransportDef } from './transport.js';
import { plan } from './craft.js';
import type { RecipeDef } from '../engine/types.js';
import { spouseOf, WOO_DAYS, MARRY_OPINION, HOME_V, HEARTH_V, regard, homeCall, untilAge, type Household } from './household.js';

export const DESTINY_V = 35;
/** Steps are looked at once a world hour (six turns), and songs once a world day. */
const CHECK_TURNS = 6;

export const DESTINIES = ['power', 'skill', 'lineage', 'wealth', 'renown', 'artistry'] as const;
export type DestinyId = (typeof DESTINIES)[number];
export interface DestinyState { id?: DestinyId; chose?: number; marks: Record<string, Record<string, number>>; reached?: Record<string, number>; checked?: number; seen?: number; songs?: { day: number; realms: number }; craft?: number; trade?: string; road?: DestinyId; /** Version 51 (#454): the turn the road last took a step, and whether more of its steps wait. */ paced?: number; backlog?: boolean }

interface Step { id: string; word: string; test: (c: GameContext, m: Facts) => boolean }
interface Facts { worth: number; journal: { kind: string; text: string }[]; realms: () => number; h: Household; trades: number; ranks: number }

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const on = (c: GameContext) => c.version >= DESTINY_V;
const today = (c: GameContext) => Math.floor(worldDay(c.clock.now()));
export const destinyState = (c: GameContext): DestinyState => me(c);
const me = (c: GameContext): DestinyState => ((c.player as { destiny?: DestinyState }).destiny ??= { marks: {} });
/** Version 45 (#150): a fulfilled destiny opens a road. The destiny whose steps the player's deeds have gone furthest along
 * (of those not reached yet) is the one the game points toward next, until the player types destiny and chooses. */
export const ROAD_V = 45;
function road(c: GameContext): DestinyId | undefined {
  const s = me(c), left = DESTINIES.filter((d) => s.reached?.[d] === undefined);
  if (!left.length) return undefined;
  const done = (d: DestinyId) => Object.keys(s.marks[d] ?? {}).length / stepsFor(c.version)[d].steps.length;
  return left.reduce((a, b) => (done(b) > done(a) ? b : a));
}
/** The destiny the game offers steps toward: the one chosen, or, once it is fulfilled (version 45), the road it opened. */
export function aimOf(c: GameContext): DestinyId | undefined {
  const s = me(c);
  if (!s.id || c.version < ROAD_V || s.reached?.[s.id] === undefined) return s.id;
  if (s.road && s.reached?.[s.road] === undefined) return s.road;
  return (s.road = road(c));
}
const has = (f: Facts, kind: string, re?: RegExp) => f.journal.some((j) => j.kind === kind && (!re || re.test(j.text)));

/** What each destiny asks, step by step; the last step is the destiny itself. */
export const STEPS: Record<DestinyId, { goal: string; done?: string; steps: Step[] }> = {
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
/** A deed's kind for renown: its form from version 44 (a rescue and a watch kept are two kinds), else its act. */
const kindOf = (c: GameContext, d: { act: string; form?: string }) => (c.version >= FORM_V && d.form ? d.form : d.act);
/** Version 44: a law broken unawares (a blade worn in town, out after curfew) is talked of, but renown doesn't count it. */
const UNSUNG = new Set(['break-law']);
// version 47 (#258): a deed no song tells (a harmless kill) counts for nothing; a song's own start says when it is sung
const counts = (c: GameContext, d: DeedDelta) => (c.version < FORM_V || !UNSUNG.has(d.act)) && (c.version < TALES_V || singable(c, d));
const sungYet = (c: GameContext, d: DeedDelta, now: number) => {
  if (c.version < TALES_V) return (now - d.t) / realMsFor(24 * 60) >= SONG_DAYS;
  const [rx, ry] = c.world.regionCoords(...(d.at.split(',').map(Number) as [number, number]));
  return songBegins(c, d, rx, ry, now) <= now;
};
/** The kinds of deed people sing of the player for (a song starts SONG_DAYS after the deed). */
export function sungActs(c: GameContext): number {
  const now = c.clock.now(), DAY = realMsFor(24 * 60);
  // version 44: each form counts as a kind of its own (a rescue, a watch kept, a child found)
  return new Set(myDeeds(c).filter((d) => (c.version >= TALES_V ? sungYet(c, d, now) : (now - d.t) / DAY >= SONG_DAYS) && counts(c, d)).map((d) => kindOf(c, d))).size;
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
const tradeLevel = (c: GameContext) => { const sk = c.version >= TRADE_V ? nameTrade(c) : tradeSkill(c); return sk ? skillLevel(c.registry, c.player, sk) : 0; };
/** Version 44 (#112): the trade a name is made in is one the player holds a master's rank in (the best of them), not
 * whichever skill has the most practice (a fighter's close fighting outgrew the shooting they worked at). */
function nameTrade(c: GameContext): string | null {
  const trades = (c.player as { trades?: Record<string, number> }).trades ?? {};
  return Object.keys(trades).filter((k) => trades[k]! >= 3).map((k) => [k, skillLevel(c.registry, c.player, k)] as const).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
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
  const top = (c.version >= TRADE_V ? nameTrade(c) : null) ?? tradeSkill(c), jobs = [...new Set(c.registry.all<JobDef>('jobs').map((j) => j.skill))].filter((k) => k !== top);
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
/** Version 44 (round 17): renown counts one step for each kind of deed sung of, one to six, so the steps read as the
 * count ("songs of three different deeds" is never skipped), and each is told with the song that made it. */
export const SUNG_V = 44;
const COUNT_WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
export const STEPS_44: typeof STEPS = {
  ...STEPS_39,
  renown: { goal: 'be sung of for six different deeds', done: 'are sung of for six different deeds', steps: [1, 2, 3, 4, 5, 6].map((n) => ({
    id: n === 1 ? 'song' : COUNT_WORDS[n]!, word: n === 1 ? 'a song of one of your deeds' : 'songs of ' + COUNT_WORDS[n] + ' different deeds', test: (c: GameContext) => sungActs(c) >= n,
  })) },
};
/** Version 44 (round 17): the mount is something that carries you over land or through the air; a boat bought in a town
 * by a heath was dragged along for thousands of turns and counted. Read from what the purchase bought. */
const carries = (c: GameContext, f: Facts) => f.journal.some((j) => {
  if (j.kind !== 'property') return false;
  const m = /^Bought an? (.+?)[.,]/.exec(j.text);
  const T = m ? c.registry.get<{ ability: string[] } & import('../engine/packs.js').Entry>('transports', m[1]!) : undefined;
  return !!T && T.ability.some((a) => a !== 'water');
});
// (and three steps for its three goals: "100 coin" was a step of its own beside "100 coin besides", #114)
STEPS_44.wealth = { goal: STEPS_39.wealth.goal, steps: STEPS_39.wealth.steps.filter((s) => s.id !== 'hundred').map((s) => (s.id === 'mount' ? { id: 'mount', word: 'a mount or vehicle that carries you over land', test: carries } : s)) };
/** Version 44 (round 17, #113): an heir come of age counts once the player has met them at home (word comes when they
 * come of age, and the way home is shown), so the household's last step happens there and not mid-chat elsewhere. */
STEPS_44.lineage = { ...STEPS_39.lineage, steps: STEPS_39.lineage.steps.map((s) => (s.id === 'heir'
  ? { id: 'heir', word: 'an heir come of age, met at home', test: (_c: GameContext, f: Facts) => !!f.h.heir && (f.h.children ?? []).some((k) => k.grown && k.met !== false) } : s)) };
export const stepsFor = (v: number): typeof STEPS => (v >= SUNG_V ? STEPS_44 : v >= GOALS_39 ? STEPS_39 : v >= GOALS_V ? STEPS_38 : v >= HARDER_V ? STEPS_37 : v >= RENOWN_V ? STEPS_36 : STEPS);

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
  // version 44: every turn, so a step is told on the turn it is reached, not on some later tap
  if (!force && s.checked !== undefined && t - s.checked < (c.version >= SUNG_V ? 1 : CHECK_TURNS)) return [];
  s.checked = t;
  const songs = !s.songs || s.songs.day !== today(c);
  const f = facts(c, songs);
  const out: Line[] = [];
  // version 45: steps are told for the road a fulfilled destiny opened, as for the one chosen
  const aim0 = c.version >= ROAD_V ? aimOf(c) : s.id;
  // (version 51, #454: a step held back by its pace keeps what the journal says in sight until it is taken)
  let held = false, pacedNow = false;
  for (const id of DESTINIES) {
    const m = (s.marks[id] ??= {});
    const { steps, goal, done: fulfilled } = stepsFor(c.version)[id];
    for (const st of steps) {
      if (m[st.id] !== undefined || !st.test(c, f)) continue;
      // (fun across 5,000 turns, #454: the destiny aimed at takes its steps one at a time, PACE_TURNS apart, each told on its
      // own: met by the way, ten of the road's steps came in twenty turns and none for the next 3,500)
      // (only a road's steps, met by the way before it was aimed at, are paced: one a check, then PACE_TURNS apart while
      // more wait; a step earned on the road itself comes at once)
      // (the fix: a road is paced even once it is chosen, since tap play chooses the next road at each fulfilment;
      // a step comes at once unless another came in the same check or a held step still waits, so steps earned one by one
      // are never held)
      const road = aim0 === id && c.version >= PACE_V && (s.id !== id || Object.keys(s.reached ?? {}).some((d) => d !== id));
      if (road && (pacedNow || (s.backlog && t - (s.paced ?? -1e9) < PACE_TURNS))) { held = true; s.backlog = true; break; }
      if (road) { s.paced = t; pacedNow = true; }
      m[st.id] = t;
      const last = st === steps[steps.length - 1];
      if (last) (s.reached ??= {})[id] = t;
      if (s.id !== id && aim0 !== id) continue;
      const why = c.version >= SUNG_V ? stepWhy(c, id, steps.indexOf(st)) : '';
      const g = c.version >= SUNG_V ? fulfilled ?? goal : goal;
      if (last && c.version >= ROAD_V) { out.push(...fulfilled45(c, id, st, g, why)); continue; }
      if (last && c.version >= TRADE_V) {
        // version 44: the step that reached it, and where to turn next (the offers toward this one stop)
        const others = unreached(c);
        out.push({ t: 'event', s: 'Your destiny is fulfilled (' + steps.length + ' of ' + steps.length + '): ' + wordOf(c, id, st) + '. You ' + g + '.' + why + ' The world goes on, and so do you.' },
          ...(others.length ? [{ t: 'dim' as const, s: (c.registry.get<{ id: string; options: string[] }>('phrases', 'destiny.other')?.options[0] ?? '{list}').replace('{list}', list(others.map(cap))) }] : []),
          ...journalAdd(c, 'destiny', 'Fulfilled my destiny: ' + g + '.'));
      }
      else if (last) out.push({ t: 'event', s: 'Your destiny is fulfilled: you ' + g + '.' + why + ' The world goes on, and so do you.' }, ...journalAdd(c, 'destiny', 'Fulfilled my destiny: ' + g + '.'));
      else if (c.version >= TIDY_V) {
        // version 41: how far, and what comes next, so the player can see the way
        const done = steps.filter((x) => m[x.id] !== undefined).length, next = openStep(c, id, steps, m);
        // version 44: and what brought it, and what the next step asks
        const ask = next && c.version >= SUNG_V ? nextAsk(c, id) : '';
        const w = wordOf(c, id, st);
        out.push({ t: 'event', s: 'A step toward your destiny (' + done + ' of ' + steps.length + '): ' + w + '.' + why + (next ? ' Next: ' + wordOf(c, id, next) + ask + '.' : '') }, ...journalAdd(c, 'destiny', 'A step toward my destiny: ' + w + '.'));
      }
      else out.push({ t: 'dim', s: 'A step toward your destiny: ' + st.word + '.' });
    }
  }
  const aim = c.version >= ROAD_V ? aimOf(c) : s.id;
  if (c.version >= ART_V && aim === 'artistry') out.push(...craftLadder(c));
  if (c.version >= TRADE_V && aim === 'skill') out.push(...tradeLadder(c));
  if (!held) { s.seen = t; if (s.backlog && t - (s.paced ?? -1e9) >= PACE_TURNS) s.backlog = false; }
  return out;
}

/** Version 45 (#150): a destiny fulfilled is a scene, not one line: the moment, how the world takes it, and the road it
 * opens (the destiny the player's deeds have gone furthest along), with the others named to choose instead. */
function fulfilled45(c: GameContext, id: DestinyId, st: Step, g: string, why: string): Line[] {
  const s = me(c), n = stepsFor(c.version)[id].steps.length;
  const ph = (k: string) => c.registry.get<{ id: string; options: string[] }>('phrases', k)?.options ?? [];
  const pick = (k: string) => { const o = ph(k); return o.length ? o[((c.player.turn ?? 0) + id.length) % o.length]! : ''; };
  const out: Line[] = [{ t: 'event', s: 'Your destiny is fulfilled (' + n + ' of ' + n + '): ' + wordOf(c, id, st) + '. You ' + g + '.' + why }];
  const scene = pick('destiny.scene.' + id);
  if (scene) out.push({ t: 'text', s: scene });
  const after = pick('destiny.after');
  if (after) out.push({ t: 'text', s: after });
  out.push(...journalAdd(c, 'destiny', 'Fulfilled my destiny: ' + g + '.'));
  const next = (s.road = road(c));
  if (!next) { const all = pick('destiny.all'); if (all) out.push({ t: 'event', s: all }); return out; }
  const steps = stepsFor(c.version)[next].steps, m = s.marks[next] ?? {};
  const done = steps.filter((x) => m[x.id] !== undefined).length, step = openStep(c, next, steps, m);
  const others = DESTINIES.filter((d) => d !== next && s.reached?.[d] === undefined).map(cap);
  out.push({ t: 'event', s: (pick(done ? 'destiny.road' : 'destiny.road.new') || '{name}')
    .replace('{name}', cap(next)).replace('{goal}', stepsFor(c.version)[next].goal).replace('{done}', String(done)).replace('{n}', String(steps.length))
    .replace('{next}', step ? wordOf(c, next, step) : '') });
  if (others.length) out.push({ t: 'dim', s: (pick('destiny.choose') || '{list}').replace('{list}', list(others)) });
  return out;
}

/** Version 44: artistry's craft, told whenever it rises or falls ("craft 5 of 6"), until a master's hand is reached. */
export const ART_V = 44;
function craftLadder(c: GameContext): Line[] {
  const s = me(c), lvl = skillLevel(c.registry, c.player, 'craft'), was = s.craft;
  s.craft = lvl;
  if (was === undefined || was === lvl || s.marks.artistry?.hand !== undefined) return [];
  const of = ' of ' + HAND_LEVEL_39 + ' for a master\'s hand';
  return [{ t: 'dim', s: lvl > was ? 'Your craft rises to ' + lvl + of + '.' : 'Your craft falls to ' + lvl + of + '.' }];
}

/** Version 44 (round 17, #111 #105): skill names its trade and shows its level as it rises toward the next step; a
 * destiny reached says the step that reached it, stops offering steps, and points to the others. */
export const TRADE_V = 44;
const skillWord = (c: GameContext, sk: string) => c.registry.get<{ word: string } & import('../engine/packs.js').Entry>('skills', sk)?.word ?? sk;
/** The trade a skill destiny is working at now and the level its next step asks ([skill, level]), or null. */
function tradeAim(c: GameContext): [string, number] | null {
  const m = me(c).marks.skill ?? {};
  if (m.second !== undefined) return null;
  if (m.named !== undefined) { const sec = secondTrade(c); return sec ? [sec.skill, SECOND_LEVEL] : null; }
  const top = nameTrade(c) ?? keptTrade(c) ?? tradeSkill(c);
  return top ? [top, NAMED_LEVEL_38] : null;
}
/** A step's words, naming the trade where the step is about one ("a name in smithing (level 8)"). */
function wordOf(c: GameContext, id: DestinyId, st: Step): string {
  if (c.version < TRADE_V || id !== 'skill') return st.word;
  const trades = (c.player as { trades?: Record<string, number> }).trades ?? {};
  if (st.id === 'master') { const sk = Object.entries(trades).find(([, r]) => r >= 3)?.[0]; return sk ? 'master of a trade, ' + skillWord(c, sk) : st.word; }
  if (st.id === 'named') { const top = me(c).marks.skill?.named !== undefined ? nameTrade(c) ?? tradeSkill(c) : tradeAim(c)?.[0] ?? null; return top ? 'a name in ' + skillWord(c, top) + ' (level ' + NAMED_LEVEL_38 + ')' : st.word; }
  if (st.id === 'second' && me(c).marks.skill?.named !== undefined) { const sec = secondTrade(c); return sec ? 'master a second trade, ' + skillWord(c, sec.skill) + ' (level ' + SECOND_LEVEL + ')' : st.word; }
  return st.word;
}
/** Version 44: the trade's level, told whenever it rises or falls, for the skill destiny's chooser ("Your smithing rises to
 * 5 of 8 for a name in your trade."). */
function tradeLadder(c: GameContext): Line[] {
  const s = me(c), aim = tradeAim(c);
  if (!aim) { delete s.trade; return []; }
  const lvl = skillLevel(c.registry, c.player, aim[0]), key = aim[0] + ':' + aim[1], was = s.trade;
  s.trade = key + ':' + lvl;
  if (!was || !was.startsWith(key + ':')) return [];
  const before = Number(was.slice(key.length + 1));
  if (before === lvl) return [];
  const goal = aim[1] === SECOND_LEVEL && s.marks.skill?.named !== undefined ? ' to master it as a second trade' : ' for a name in your trade';
  return [{ t: 'dim', s: 'Your ' + skillWord(c, aim[0]) + (lvl > before ? ' rises to ' : ' falls to ') + lvl + ' of ' + aim[1] + goal + '.' }];
}
/** Version 51 (#402): the next open step of a destiny as said ("Next: ..."). For wealth, a home before a mount while
 * neither is had, since a home is what its offers save for first (round 30 said "Next: a mount" while saving for a house). */
export const HOME_NEXT_V = 51;
function openStep<T extends { id: string }>(c: GameContext, id: string, steps: T[], m: Record<string, number>): T | undefined {
  if (c.version >= HOME_NEXT_V && id === 'wealth' && m.home === undefined) { const h = steps.find((x) => x.id === 'home'); if (h) return h; }
  return steps.find((x) => m[x.id] === undefined);
}
/** The destinies not reached yet, for the line that says one is fulfilled. */
const unreached = (c: GameContext) => DESTINIES.filter((d) => me(c).reached?.[d] === undefined);

/** Version 44: the player's deeds that are sung of, the first of each kind, oldest first. */
/** Version 51 (#408): of each kind, the deed whose song began first; and a step names the kind whose song began last, so
 * each step tells the deed that brought it (round 30 quoted one ballad of a boar for four steps running). */
export const SONG_NAMED_V = 51;
const begun = (c: GameContext, d: DeedDelta, now: number) => { const [rx, ry] = c.world.regionCoords(...(d.at.split(',').map(Number) as [number, number])); return songBegins(c, d, rx, ry, now); };
export function sungDeeds(c: GameContext): ReturnType<typeof myDeeds> {
  const now = c.clock.now(), DAY = realMsFor(24 * 60), seen = new Set<string>(), out: ReturnType<typeof myDeeds> = [];
  if (c.version >= SONG_NAMED_V) {
    const at = new Map<DeedDelta, number>();
    for (const d of myDeeds(c)) if (counts(c, d)) { const b = begun(c, d, now); if (b <= now) at.set(d, b); }
    for (const d of [...at.keys()].sort((a, b) => at.get(a)! - at.get(b)! || a.t - b.t)) if (!seen.has(kindOf(c, d))) { seen.add(kindOf(c, d)); out.push(d); }
    return out;
  }
  for (const d of [...myDeeds(c)].sort((a, b) => a.t - b.t)) if ((c.version >= TALES_V ? sungYet(c, d, now) : (now - d.t) / DAY >= SONG_DAYS) && counts(c, d) && !seen.has(kindOf(c, d))) { seen.add(kindOf(c, d)); out.push(d); }
  return out;
}
/** A deed in a few words, as a song would first tell it ("rescued Belo", "killed a boar"). */
export function deedWords(c: GameContext, d: ReturnType<typeof myDeeds>[number]): string {
  const D = c.registry.get<DeedDef>('deeds', d.act);
  if (!D) return d.act;
  const def = wordsOf(c, d, D);
  const v = def.verbs[0]!, place = / (in|of|through)$/.test(v);
  return v + ' ' + def.sizes[0]!.replace('{what}', place ? d.place : d.what);
}
/** Version 44: what brought a step about, told with it (the song that made it, the skill that rose). */
function stepWhy(c: GameContext, id: DestinyId, n = -1): string {
  if (id === 'renown') {
    // (version 51: sungDeeds is in the order the songs began, so the last is the one that brought this step)
    // (and when two steps come at once, the step for the nth song names the nth kind sung)
    const sung = sungDeeds(c), d = c.version >= SONG_NAMED_V ? (n >= 0 && n < sung.length ? sung[n] : sung.at(-1)) : sung.sort((a, b) => b.t - a.t)[0];
    if (!d) return '';
    const [rx, ry] = c.world.regionCoords(...(d.at.split(',').map(Number) as [number, number]));
    const song = songAt(c, d, rx, ry);
    // told where it is sung, wherever the player is now ("In Sabawbrook, there is a ballad sung of how ...")
    const t = song ? song.text.replace(/ here\b/, '').replace(/\.$/, '') : '';
    return ' ' + (t ? 'In ' + c.world.regionName(rx, ry) + ', ' + t.charAt(0).toLowerCase() + t.slice(1) + '.' : 'They have begun to sing of how you ' + deedWords(c, d) + '.');
  }
  return '';
}
/** Version 51 (#341): at the top rank, the choosing that decides is said with its day. */
export const CHOOSING_SAID_V = 51;
/** Version 44: what the next step asks, in numbers the player can watch (craft, a trade's level, a court's terms). */
export function nextAsk(c: GameContext, id: DestinyId): string {
  if (id === 'power') {
    const [x, y, z] = c.pos();
    if (z !== 0) return '';
    const here = c.world.society.realmOf(...c.world.regionCoords(x, y));
    // version 49: the realm climbed (where the highest rank is held), with standing as its court weighs it
    const k = c.version >= COURT_GAIN_V ? climbed(c) : undefined;
    const R = k && k !== here.id ? (() => { const [bx, by] = k.split(',').map(Number) as [number, number]; return c.world.society.realmOf(bx * REALM_SIZE, by * REALM_SIZE); })() : here;
    const H = R.v >= 5 ? honourOf(c, R) : undefined, next = H?.ranks[rankIn(c, R)];
    // version 51 (#341): at the top rank of a realm that chooses its ruler, the choosing decides, and is said with its day
    // (round bugs-1229 reached steward of the commons at 762 and was told only "Next: rule a realm" for 240 turns)
    if (H && !next && c.version >= CHOOSING_SAID_V && H.succession !== 'heredity' && !c.player.rules) {
      const nx = c.chronicle.nextElection(R, today(c) + 1);
      if (!nx) return '';
      const stood = (c.player as { stood?: { realm: string; k: number } }).stood, days = Math.max(1, Math.ceil(nx.day - today(c)));
      return ' (' + phraseOf(c, stood?.realm === R.id && stood.k === nx.k ? 'power.choosing.stood' : 'power.choosing.stand', { realm: R.name, days: days === 1 ? 'a day' : days + ' days' }) + ')';
    }
    if (!H || !next) return '';
    if (c.version >= COURT_GAIN_V) return ' (' + next.title + ' of ' + R.name + ' needs standing ' + next.standing + ' and service ' + next.service + '; you have ' + courtStanding(c, R) + ' and ' + serviceIn(c, R, H) + ': needs met ' + (R.id === here.id ? 'here' : 'in ' + R.name) + ' are service)';
    return ' (' + next.title + ' of ' + R.name + ' needs standing ' + next.standing + ' and service ' + next.service + '; you have ' + standingIn(c, R) + ' and ' + serviceIn(c, R, H) + ': needs met here are service)';
  }
  if (id === 'wealth' && c.version >= COUNT_V) return mountCount(c);
  if (id === 'renown') return sungDeeds(c).length ? ' (a kind of deed not sung of yet: each kind counts once)' : '';
  if (id === 'skill' && c.version >= TRADE_V) {
    const aim = tradeAim(c);
    if (!aim) return '';
    const lvl = skillLevel(c.registry, c.player, aim[0]);
    return lvl >= aim[1] ? '' : '. Your ' + skillWord(c, aim[0]) + ' is ' + lvl + ' of ' + aim[1] + ': a day\'s work and lessons raise it';
  }
  if (id === 'artistry') {
    // version 47 (#261): the masterwork's plan, while it is the step to come
    if (c.version >= PLAN_V && me(c).marks.artistry?.masterwork === undefined) return '. ' + planWords(c).replace(/\.$/, '');
    const lvl = skillLevel(c.registry, c.player, 'craft');
    if (lvl >= HAND_LEVEL_39) return '';
    // a sentence of its own, after the step's word (which may itself say "(craft 4)")
    return '. Your craft is ' + lvl + ' of ' + HAND_LEVEL_39 + ': a lesson in making raises it, and so does each work you make';
  }
  return '';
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
    const next = openStep(c, d, steps, m);
    out.push({ t: 'text', s: (s.id === d ? '> ' : '') + cap(d) + ': ' + stepsFor(c.version)[d].goal + '. ' + (next ? done + ' of ' + steps.length + ' steps; next, ' + wordOf(c, d, next) + '.' : 'Fulfilled.') });
  }
  // version 44: the deeds already sung of, so renown can be aimed at a kind not yet sung
  if (c.version >= ART_V && s.id === 'artistry') out.push({ t: 'dim', s: 'Your craft is ' + skillLevel(c.registry, c.player, 'craft') + ' of the ' + HAND_LEVEL_39 + ' a master\'s hand needs. Lessons in making and each work you make raise it; a death costs some of it.' });
  if (c.version >= TRADE_V && s.id === 'skill') { const aim = tradeAim(c); if (aim) out.push({ t: 'dim', s: 'Your ' + skillWord(c, aim[0]) + ' is ' + skillLevel(c.registry, c.player, aim[0]) + ' of the ' + aim[1] + (s.marks.skill?.named !== undefined ? ' a second trade mastered needs' : ' a name in your trade needs') + '. A day\'s work and lessons raise it.' }); }
  if (c.version >= HOME_V && s.id === 'lineage') {
    const k = ((c.player as { household?: Household }).household?.children ?? []).filter((x) => !x.grown).sort((a, b) => a.born - b.born)[0];
    if (k) out.push({ t: 'dim', s: k.name + ' comes of age ' + untilAge(c, k) + '.' });
  }
  if (c.version >= SUNG_V) { const sung = sungDeeds(c); if (sung.length) out.push({ t: 'dim', s: 'Songs are sung of how you ' + list(sung.map((d) => deedWords(c, d))) + '. Each kind of deed counts once toward Renown.' }); }
  const rd = c.version >= ROAD_V ? aimOf(c) : undefined;
  if (rd && rd !== s.id) out.push({ t: 'dim', s: cap(s.id!) + ' is fulfilled, and your deeds lead on toward ' + cap(rd) + ', so I point you that way.' });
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
function workHere(c: GameContext, why: string, skills?: string[]): Offer | null {
  const a = c.actorHere(), J = jobOf(c, a);
  if (!a || !J || (skills && !skills.includes(J.skill)) || worked(c) || whereabouts(c.registry, a.person!, c.phase()) !== 'work' || opinion(c, a.id) <= -25) return null;
  const b = ensureLife(c);
  if (b.fatigue + J.fatigue > 90) return null;
  return { cmd: 'work', say: why + ' You could try: work.' };
}
/** Version 44 (round 17, #112): the trade a skill destiny keeps to, so its ranks come from one chosen craft and not
 * from whatever work is nearest (seven of fifteen days were wall watches): the second trade once a name is made, else
 * the trade a rank was earned in, else the job skill of the way learned. Null for a drifter with no rank yet. */
export function keptTrade(c: GameContext): string | null {
  const jobs = jobSkills(c);
  if (me(c).marks.skill?.named !== undefined) return secondTrade(c)?.skill ?? null;
  const ranked = Object.entries((c.player as { trades?: Record<string, number> }).trades ?? {}).filter(([k, r]) => r > 0 && jobs.includes(k)).sort((a, b) => b[1] - a[1])[0];
  if (ranked) return ranked[0];
  const R = c.player.role && c.player.role !== 'drifter' ? c.registry.get<{ skills?: Record<string, number> } & import('../engine/packs.js').Entry>('roles', c.player.role) : undefined;
  // (version 45, #156: of the way's skills, the one most work is given in, so a hunter's trade is fieldcraft and not
  // shooting, which only a marshal's posse pays for)
  const given = (k: string) => c.version >= WORKED_V ? c.registry.all<JobDef>('jobs').filter((j) => j.skill === k).length : 0;
  const fromWay = Object.entries(R?.skills ?? {}).filter(([k]) => jobs.includes(k)).sort((a, b) => given(b[0]) - given(a[0]) || b[1] - a[1])[0];
  return fromWay?.[0] ?? null;
}
/** Version 45 (round 18, #156): the skill destiny went quiet after its first two steps; the way it learned chose a trade
 * nobody in town paid for, and out of town nothing was offered. Now a first rank can come from any work, the nearest
 * known town where the trade's work is given is offered, and out in the wild the way to a town. */
export const WORKED_V = 45;
/** Version 45: the nearest town seen, other than this one, where someone gives work in one of these skills. */
function tradeTown(c: GameContext, skills: string[], why: (name: string) => string): Offer | null {
  const [x, y, z] = c.pos();
  if (z !== 0 || worked(c)) return null;
  // (only rooms of the town's own region, which seeing the town has already drawn)
  // (version 51, #399: away from here, only where they will be at work when the player gets there)
  const gives = (st: import('../engine/places.js').Settlement, sx: number, sy: number, d = -1) => {
    const reg = c.world.regionCoords(sx, sy).join(',');
    return st.cells.some((cell) => {
      const [cx, cy] = cell.split(',').map(Number) as [number, number];
      if (c.world.regionCoords(cx, cy).join(',') !== reg) return false;
      const a = c.world.room(cx, cy, 0).actor, J = jobOf(c, a);
      return !!J && skills.includes(J.skill) && (d < 0 || c.version < ARRIVE_WORK_V || !!a?.person && atWorkBy(c, a.person, d));
    });
  };
  // in a town where the trade's work is given (whether or not today), nowhere else is offered
  const here = c.world.places.settlementAt(x, y)?.s;
  if (here && gives(here, here.x, here.y)) return null;
  let best: (import('../engine/places.js').IndexEntry & { d: number }) | null = null;
  for (const p of c.world.places.near(x, y, 1)) {
    if (p.type !== 'settlement' || p.d <= 0 || p.d > 24 || (best && p.d >= best.d) || !(c.player.known?.[p.id] || c.player.seen[p.x + ',' + p.y + ',0'])) continue;
    const st = c.world.places.settlementAt(p.x, p.y)?.s;
    if (st && st.id !== here?.id && gives(st, p.x, p.y, p.d)) best = p;
  }
  return best ? offerToward(c, best, why(best.name)) : null;
}
/** Version 44: the nearest person in town who gives work in one of these skills today. */
function towardWork(c: GameContext, skills: string[], why: string): Offer | null {
  if (worked(c)) return null;
  return towardPerson(c, (a) => { const J = jobOf(c, a); return !!J && skills.includes(J.skill) && whereabouts(c.registry, a.person!, c.phase()) === 'work' && opinion(c, a.id) > -25; },
    (a) => cap(a.name.split(/[ ,]/)[0]!) + ' gives work in ' + list(skills.map((k) => skillWord(c, k))) + '. ' + why);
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
export function toEmployer(c: GameContext): Offer | null {
  if (worked(c)) return null;
  // version 44: too tired for the work here means too tired for the next employer's too (the wealth destiny walked back
  // and forth between two employers in one town, each sending the player to the other)
  if (c.version >= TRADE_V) { const a = c.actorHere(), J = jobOf(c, a); if (a && J && ensureLife(c).fatigue + J.fatigue > 90) return null; }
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
/** Version 45 (round 24, #186): the way back to the one courted was said 14 times in 684 turns, outranked by sights and
 * dropped as offered too often, so the wedding came too late for a child. Now it is kept (offered however often) and
 * taken before talking to strangers or sightseeing, once a day (a day already spent with them offers nothing). */
/** Version 51: a day spent with the one courted calls nobody back from another town of the home country. */
const COURT_CALL_V = 51;
function courting(c: GameContext, o: Offer | null): Offer | null {
  return o && c.version >= HEARTH_V ? { ...o, keep: true, court: true } as Offer : o;
}
/** Version 40: back to the one being courted, where they were courted, on a day not spent with them yet (or any day,
 * once they would say yes). Null while they are out, or on a day already spent with them. */
function toCourted(c: GameContext, id: string, w: { days: number; last: number; at?: string }): Offer | null {
  if (!w.at) return null;
  const [x, y, z] = w.at.split(',').map(Number) as [number, number, number];
  const rm = c.world.room(x, y, z), a = rm.actor;
  if (!a || a.id !== id || !wooable(c, a)) return null;
  const ready = w.days >= WOO_DAYS && regard(c, id) >= MARRY_OPINION;
  const [px, py, pz] = c.pos(), here = c.world.places.settlementAt(px, py)?.s, st = c.world.places.settlementAt(x, y)?.s;
  const far = Math.max(Math.abs(x - px), Math.abs(y - py));
  // version 46 (#198): on a day already spent with them, the courtship still calls back a player who has wandered far
  // version 51: with a home country of towns (the circuit), a day already spent with them calls nobody back: they come to you
  const kept = c.version >= COURT_CALL_V && !!(c.player as { circuit?: unknown }).circuit;
  if (!ready && w.last === today(c) && (kept || !(c.version >= LEGS_V && st && here?.id !== st.id && far > COURT_NEAR))) return null;
  const first = cap(a.name.split(/[ ,]/)[0]!);
  const why = first + (ready ? ' would say yes if you asked.' : ' would be glad to see you again.') + (st ? ' They live in ' + st.name + '.' : '');
  // version 46: from afar, a journey to their town in legs (the walk takes it as far as it goes), saying how far
  if (c.version >= LEGS_V && st && here?.id !== st.id && pz === 0 && Math.abs(x - px) + Math.abs(y - py) >= 3) {
    const cmd = 'travel to ' + st.name.toLowerCase();
    if ((c.player.recent ?? []).slice(-1)[0] !== cmd || far > WALK_REACH) return { cmd, about: st.id, to: st.name, say: why + ' ' + phraseOf(c, 'court.way', { place: st.name, far: distWord(far), dir: compass(x - px, y - py) }) + ' You could try: ' + cmd + '.' };
  }
  // away from their town: travel to the town; in it: to their door, when they are in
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

/** Version 44 (round 17): the court the player is seeking, kept until it is reached, the rank comes, or the way there
 * stops getting shorter: one court, named, with its town and how far, and `travel to` it (walkHooks), never a fresh court
 * from a new bearing each time the player crosses into another realm. */
export const COURT_V = 44;
/** Journeys toward a sought court that may fail to bring it nearer before it is given up as out of reach, and turns
 * before a court given up is sought again. */
export const COURT_TRIES = 4, COURT_RETRY = 600;
interface CourtAim { realm: string; name: string; town?: string; x: number; y: number; rank: number; best: number; tried: number; last?: number }
type Courting = { court?: CourtAim; courtsTried?: Record<string, number>; courtFar?: Record<string, number> };
/** Version 49 (round 28, #302): a journey toward the court counts as no nearer only when it gained nothing on the
 * distance it set out from (not on the nearest the player ever stood, which a job far off can leave behind); a court
 * given up is sought again once the player stands a good deal nearer than where it was given up (COURT_NEARER of that
 * distance); a sought court is kept only while it would still see the player; and the next step's terms are told for
 * the realm climbed, with standing as its court weighs it. */
export const COURT_GAIN_V = 49;
export const COURT_NEARER = 0.75;
/** Where a realm's court sits: its seat town's square, or the heart of its seat region. */
/** The court being sought (version 44); null once it is reached, the rank has come, or the player rules. */
function soughtCourt(c: GameContext): CourtAim | null {
  const p = c.player as Courting, a = p.court;
  if (!a) return null;
  const ranks = (c.player as { honours?: Record<string, number> }).honours ?? {};
  if ((ranks[a.realm] ?? 0) > a.rank || c.player.rules || courtHere(c)?.id === a.realm) { delete p.court; return null; }
  return a;
}
/** Version 44, each turn: a journey toward the sought court that brought it no nearer counts against it, and after
 * COURT_TRIES of them the court is given up for a while, and the player is told. */
export function courtProgress(c: GameContext): Line[] {
  const a = soughtCourt(c), p = c.player as Courting;
  if (!a || c.pos()[2] !== 0) return [];
  const [x, y] = c.pos(), d = Math.abs(a.x - x) + Math.abs(a.y - y);
  const gain = c.version >= COURT_GAIN_V, from = a.last ?? a.best;
  if (gain) a.last = d;
  if (d < a.best) { a.best = d; a.tried = 0; return []; }
  if ((c.player.recent ?? []).slice(-1)[0] !== 'travel to the court of ' + a.name.toLowerCase()) return [];
  // version 49: a journey that closed in on the court is progress, however far off a job once took the player
  if (gain && d < from) { a.tried = 0; return []; }
  if (++a.tried < COURT_TRIES) return [];
  (p.courtsTried ??= {})[a.realm] = c.player.turn ?? 0;
  if (gain) (p.courtFar ??= {})[a.realm] = d;
  delete p.court;
  const ph = c.registry.get<{ id: string; options: string[] }>('phrases', 'court.far')?.options[0];
  return ph ? [{ t: 'dim', s: ph.replace('{realm}', a.name) }] : [];
}
/** Standing with a realm as its court weighs it: in the court's own region (version 47), else the seat's. */
function courtStanding(c: GameContext, R: ReturnType<GameContext['world']['society']['realmOf']>, spot = c.version >= COURT_TRUE_V ? courtSpot(c, R) : undefined): number {
  const [sx, sy] = spot ? c.world.regionCoords(spot.x, spot.y) : R.seat;
  return standings(c, sx, sy).find((f) => f.id === R.faction)?.standing ?? 0;
}
/** Version 44: why a realm's court would see the player now (it would raise them, or take their name for the next
 * choosing), or '' if it wouldn't. Standing is as the seat's own region sees it, wherever the player stands. */
function courtWhy(c: GameContext, R: ReturnType<GameContext['world']['society']['realmOf']>, H: NonNullable<ReturnType<typeof honourOf>>): string {
  const rank = rankIn(c, R), next = H.ranks[rank], r = rulerNow(c, R);
  // version 47 (#154): standing as the court itself will weigh it (the court sits in a town, not always in the seat's
  // region), and the fee paid, so a summons never leads to a court that then can't raise the player
  const spot = c.version >= COURT_TRUE_V ? courtSpot(c, R) : undefined;
  const standing = courtStanding(c, R, spot);
  const fee = !spot || !next?.fee || !!tenderFor(c, next.fee, localCurrency(c));
  if (next && standing >= next.standing && serviceIn(c, R, H) >= next.service && fee) return 'The court of ' + R.name + ' can raise you to ' + next.title + ' now.';
  const stood = (c.player as { stood?: { realm: string; k: number } }).stood;
  const nx = H.succession !== 'heredity' && rank >= STAND_RANK && !r.vacant ? c.chronicle.nextElection(R, today(c) + 1) : null;
  if (nx && !(stood?.realm === R.id && stood.k === nx.k)) return 'The court of ' + R.name + ' will take your name for the next choosing.';
  if (nx && c.version >= RULE_V && campaignGain(c, R, H, nx.k, standing) >= CAMPAIGN_GAIN) return 'You stand better with ' + R.name + ' than when you put your name forward: at court, what you have done since will count.';
  return '';
}
/** Version 44 (#107): weight gained since standing that is worth a journey back to court to stand again. */
export const CAMPAIGN_GAIN = 2;
/** Version 44 (#107): how much more the player would bring to a choosing they stood at than the name they put forward
 * (0 when they haven't stood, or bring no more). Standing as the seat sees it unless given. */
function campaignGain(c: GameContext, R: ReturnType<GameContext['world']['society']['realmOf']>, H: NonNullable<ReturnType<typeof honourOf>>, k: number, standing?: number): number {
  const v = c.store.prop('throne:' + R.id, 'stand:' + k + ':' + c.player.id) as { score?: number; pledged?: number } | undefined;
  if (!v) return 0;
  // version 47: a pledge is not part of what the name brought (it is kept when the name goes forward again)
  if (v.pledged) return Math.max(0, weightOf(c, R, H, standing ?? standings(c, R.seat[0], R.seat[1]).find((f) => f.id === R.faction)?.standing ?? 0) - (v.score ?? 0) + v.pledged);
  const now = weightOf(c, R, H, standing ?? standings(c, R.seat[0], R.seat[1]).find((f) => f.id === R.faction)?.standing ?? 0);
  return Math.max(0, now - (v.score ?? 0));
}
/** The content round's first check (generator v51): expeditions took a player far from home, where the power road opened
 * at a court on an errand; ranks taken there held the destiny to a realm the home country's days never reach (no step for
 * about 2,950 turns). With a home country, the first rank is sought in the realm it lies in, where its work counts. */
export const HOME_COURT_V = 51;
function homeRealm(c: GameContext): ReturnType<GameContext['world']['society']['realmOf']> | undefined {
  if (c.version < HOME_COURT_V) return undefined;
  const C = (c.player as { circuit?: { home: string; towns: { id: string; x: number; y: number }[] } }).circuit;
  const T = C?.towns.find((t) => t.id === C.home) ?? C?.towns[0];
  if (!T) return undefined;
  const R = c.world.society.realmOf(...c.world.regionCoords(T.x, T.y));
  // (fun recovery: a realm whose throne passes by birth can't be ruled by someone already married, so a realm of the home
  // country that chooses its rulers comes first for them; a run took three ranks at home and then had nowhere to go)
  const wed = !!(c.player as { household?: Household }).household?.spouse || !!(c.player as { wed?: unknown }).wed;
  if (wed && C) for (const t of [T, ...C.towns]) {
    const Q = c.world.society.realmOf(...c.world.regionCoords(t.x, t.y)), H = Q.v >= 5 ? honourOf(c, Q) : undefined;
    if (H && H.succession !== 'heredity') return Q;
  }
  return R.v >= 5 && honourOf(c, R) ? R : undefined;
}
/** Version 51: the way to mend standing with a court that wants better of the player: a bounty, in a realm that values
 *  one, said as the court's reason. Only for a realm whose service the next rank already has. */
function mendWay(c: GameContext, realms: ReturnType<GameContext['world']['society']['realmOf']>[]): Offer | null {
  if (c.version < MEND_V) return null;
  for (const R of realms) {
    const H = R.v >= 5 ? honourOf(c, R) : undefined;
    const next = H?.ranks[rankIn(c, R)];
    if (!H || !next || serviceIn(c, R, H) < next.service || courtStanding(c, R) >= next.standing || bountyWorth(c, R) <= 0) continue;
    const o = bountyWay(c);
    if (o) return { ...o, say: phraseOf(c, 'court.mend', { realm: R.name }) + ' ' + o.say };
  }
  return null;
}
/** Version 44: the way to the court being sought: one journey when it is far, a step when it is near. */
function toCourt(c: GameContext, a: CourtAim, why: string): Offer | null {
  // version 47 (#206): with someone walking with the player (an escort under way), the court waits until they are home
  if (c.version >= COURT_TRUE_V && followHooks.some((h) => h(c).length > 0)) return null;
  const o = toCourt44(c, a, why);
  // version 46 (#152): the way to court is kept, so a walk cut short is taken up again rather than given up for sights
  return o && c.version >= REIGN_V ? { ...o, keep: true } : o;
}
function toCourt44(c: GameContext, a: CourtAim, why: string): Offer | null {
  const [x, y, z] = c.pos();
  if (z !== 0) return null;
  const d = Math.abs(a.x - x) + Math.abs(a.y - y), name = 'the court of ' + a.name;
  const where = (a.town ? ' It sits in ' + a.town + ', ' : ' It lies ') + distWord(Math.max(Math.abs(a.x - x), Math.abs(a.y - y))) + ' to the ' + compass(a.x - x, a.y - y) + '.';
  const cmd = 'travel to ' + name.toLowerCase();
  // again after a journey that brought it nearer; a step after one that didn't
  if (d >= 3 && ((c.player.recent ?? []).slice(-1)[0] !== cmd || a.tried === 0)) return { cmd, say: why + where + ' You could try: ' + cmd + '.' };
  return offerToward(c, { id: 'court:' + a.realm, name, x: a.x, y: a.y, type: 'settlement' }, why);
}
/** Version 46 (round 25, #198): the way back to the one courted was 170 bare steps from 70 rooms off. Their town is a
 * place to travel to while a courtship is under way, however far (in legs), and a player more than COURT_NEAR rooms off
 * is called back even on a day already spent with them. */
export const LEGS_V = 46, COURT_NEAR = 24;
/** A phrase, filled ({key} for each value). */
const phraseOf = (c: GameContext, id: string, fill: Record<string, string>) => Object.entries(fill).reduce((t, [k, v]) => t.split('{' + k + '}').join(v), c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? '');
/** The town of the courtship under way (the one courted on most days, where they were courted), if any. */
function courtedTown(c: GameContext): { name: string; at: string } | null {
  const h = (c.player as { household?: Household }).household;
  if (c.version < LEGS_V || !h || h.spouse) return null;
  const fav = Object.entries(h.wooed ?? {}).sort((x, y) => y[1].days - x[1].days)[0];
  if (!fav?.[1].at) return null;
  // version 51 (#409): on a day already spent with them, their town is no aim to go on toward (unless they would say yes)
  // (as toCourted: only with a home country of towns, where the one courted comes to the player instead)
  if (c.version >= COURT_CALL_V && !!(c.player as { circuit?: unknown }).circuit && fav[1].last === today(c) && !(fav[1].days >= WOO_DAYS && regard(c, fav[0]) >= MARRY_OPINION)) return null;
  const [x, y] = fav[1].at.split(',').map(Number) as [number, number];
  const st = c.world.places.settlementAt(x, y)?.s;
  return st ? { name: st.name, at: fav[1].at } : null;
}
walkHooks.push((c) => { const t = courtedTown(c); return t ? [t] : []; });
walkHooks.push((c) => {
  const a = c.version >= COURT_V && (c.version >= ROAD_V ? aimOf(c) : me(c).id) === 'power' ? (c.player as Courting).court : undefined;
  return a ? [{ name: 'the court of ' + a.name, at: a.x + ',' + a.y + ',0' }] : [];
});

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
/** Version 47 (#212): the nearest town seen, within a walk's reach, with an empty house nobody owns, as a journey. Reads
 * only towns' own rooms, which seeing them drew. */
function houseTown(c: GameContext): Offer | null {
  for (const { e, s } of knownTowns(c).filter((t) => c.player.seen[t.e.x + ',' + t.e.y + ',0']).sort((a, b) => a.e.d - b.e.d)) {
    const free = s.cells.some((cell) => c.roomThings(cell + ',0').some((o) => o.kind === 'empty house' && !c.store.prop(o.id, 'owner')));
    if (!free) continue;
    const cmd = 'travel to ' + e.name.toLowerCase();
    return { cmd, keep: true, say: 'You could buy a house of your own now: ' + e.name + ' has one standing empty. You could try: ' + cmd + '.' };
  }
  return null;
}
/** Version 50 (#351): after the house, wealth says how far the purse is from a mount and RICH_38 besides (the cheapest
 * mount sold in the nearest town seen that sells one), and once it is there, the way to that town. Reads only: a town's
 * mounts come from its genre, as the stable's own `forSale` does. */
export const COUNT_V = 50;
function stableTown(c: GameContext): { name: string; x: number; y: number; price: number; mount: string } | null {
  // (this town and the towns seen near: the cheapest mount, then the nearest town that sells it, so the sum holds still)
  const [x, y] = c.pos(), rm = c.world.room(x, y, 0), here = rm.settlement && c.pos()[2] === 0 ? [{ name: rm.settlement.name, x, y, d: 0 }] : [];
  let best: { name: string; x: number; y: number; price: number; mount: string; d: number } | null = null;
  for (const e of [...here, ...knownTowns(c).filter((t) => c.player.seen[t.e.x + ',' + t.e.y + ',0']).map((t) => t.e)]) {
    if (c.world.regionOf(e.x, e.y).v < 5) continue;
    const g = c.world.room(e.x, e.y, 0).genre ?? 'wild';
    const T = c.registry.all<TransportDef>('transports').filter((t) => t.genres.includes(g) && t.ability.some((a) => a !== 'water'))
      .sort((a, b) => Number(!a.ability.includes('land')) - Number(!b.ability.includes('land')) || a.price - b.price)[0];
    if (T && (!best || T.price < best.price || T.price === best.price && e.d < best.d)) best = { name: e.name, x: e.x, y: e.y, price: T.price, mount: T.id, d: e.d };
  }
  return best;
}
type Stable = { name: string; x: number; y: number; price: number; mount: string };
/** Version 51 (#402): the count goes on after the mount (the hundred besides), and the buy offer keeps to the count's price. */
export const RICH_COUNT_V = 51;
/** In a town that sells a mount, the cheapest one is noted (the tick writes; offers read), so the sum holds still as
 * the player moves on: the nearest towns seen change, the town remembered doesn't. */
function noteStable(c: GameContext): Line[] {
  const s = me(c) as DestinyState & { stable?: Stable }, m = s.marks.wealth ?? {};
  if (c.version < COUNT_V || aimOf(c) !== 'wealth' || m.home === undefined || m.mount !== undefined) return [];
  const st = stableTown(c);
  if (st && (!s.stable || st.price < s.stable.price)) s.stable = { name: st.name, x: st.x, y: st.y, price: st.price, mount: st.mount };
  return [];
}
const stableOf = (c: GameContext): Stable | null => (me(c) as { stable?: Stable }).stable ?? stableTown(c);
/** The count toward a mount and RICH_38 besides, said with a destiny's next step. */
function mountCount(c: GameContext): string {
  const m = me(c).marks.wealth ?? {};
  // version 51 (#402): after the mount, how far the purse is from the hundred besides
  if (c.version >= RICH_COUNT_V && m.home !== undefined && m.mount !== undefined && m.rich === undefined)
    return '. ' + phraseOf(c, 'wealth.rich.count', { have: String(worthIn(c, playerAccount(c.player.id), localCurrency(c))), rich: String(RICH_38) }).replace(/\.$/, '');
  if (c.version < COUNT_V || m.home === undefined || m.mount !== undefined) return '';
  const st = stableOf(c);
  if (!st) return '';
  const f = worthIn(c, playerAccount(c.player.id), localCurrency(c)), want = st.price + RICH_38;
  return f >= want ? '. ' + phraseOf(c, 'wealth.mount.go', { mount: an(st.mount), town: st.name, rich: String(RICH_38) }).replace(/\.$/, '')
    : '. ' + phraseOf(c, 'wealth.mount.count', { have: String(f), want: String(want), rich: String(RICH_38) }).replace(/\.$/, '');
}
function towardStable(c: GameContext, st: Stable): Offer | null {
  if (c.world.room(...c.pos()).settlement?.name === st.name) return null;
  const o = offerToward(c, { id: 'stable:' + st.x + ',' + st.y, name: st.name, x: st.x, y: st.y, type: 'settlement' }, phraseOf(c, 'wealth.mount.go', { mount: an(st.mount), town: st.name, rich: String(RICH_38) }));
  return o ? { ...o, keep: true } : null;
}
// a wealth destiny with no home yet keeps the price of a house (taps to buy other things leave it alone)
keepCoinHooks.push((c) => (c.version >= HOME_FIRST_V && on(c) && aimOf(c) === 'wealth' && me(c).marks.wealth?.home === undefined && me(c).reached?.wealth === undefined ? HOUSE_PRICE : 0));

/** Version 36: a bounty as a way to wealth: collect one that is owed, go after one you were told of while the
 * fight is fair, back to whoever pays it once it is dead, or ask a poster here what this week's is. */
function bountyWay(c: GameContext): Offer | null {
  if (c.version < RENOWN_V) return null;
  const here = bountyHere(c);
  if (here?.killed && !here.paid) return { cmd: 'collect bounty', keep: true, say: 'The bounty is yours to collect. You could try: collect bounty.' };
  const fair = (alive: Creature[]) => alive.some((k) => (odds(c, k) ?? 1) >= 0.5);
  // version 50 (#349): a job only left to hand in comes before a bounty, and the way goes to a quarry it is fair to fight
  if (c.version >= QUARRY_FAIR_V && handInDue(c)) return null;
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
    // (version 51, #299: one of its kind here, fair to fight, is fought first, not walked away from)
    else if (c.version >= NEAREST_QUARRY_V && c.creatures.creaturesAt(...c.pos(), c.clock.now()).some((k) => k.def.word === n.h.word && !c.store.prop(k.id, 'dead') && (odds(c, k) ?? 1) >= 0.5)) return null;
    else if (fair(n.alive)) { const [kx, ky, kz] = (c.version >= QUARRY_FAIR_V ? n.alive.find((k) => (odds(c, k) ?? 1) >= 0.5)! : n.alive[0]!).at.split(',').map(Number) as [number, number, number]; const o = kz === 0 ? go('the ' + n.h.word, kx, ky, 'The bounty is on the ' + n.h.word + '.') : null; if (o) return o; }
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
  return (p.age ?? 18) >= 18 && !spouseOf(c, a.id) && regard(c, a.id) > -5 && (c.version < 5 || rulerNow(c, c.world.society.realmOf(...c.world.regionCoords(c.pos()[0], c.pos()[1]))).name !== p.name);
};

const OFFERS: Record<DestinyId, (c: GameContext) => Offer | null> = {
  skill: (c) => {
    if (c.version >= WORKED_V) {
      const keep = keptTrade(c), want = keep ? [keep] : jobSkills(c), ranked = tradeRank(c) > 0;
      const why = keep ? 'Your trade is ' + skillWord(c, keep) + '.' : 'A way of your own makes a trade come easier.';
      return wayHere(c, want, 'A way of your own makes a trade come easier.') ?? workHere(c, 'A day\'s work in your trade keeps your hands learning.', keep ? want : undefined)
        ?? lessonHere(c, keep ?? tradeSkill(c), 'Lessons make a master sooner.')
        ?? (keep ? towardWork(c, want, why) ?? towardTeacher(c, want, 'Lessons make a master sooner.') : towardTeacher(c, want, why) ?? toEmployer(c))
        // a first rank in any work makes a trade of it
        ?? (!ranked ? workHere(c, 'Nobody here pays for ' + (keep ? skillWord(c, keep) : 'your trade') + ', but any day\'s work earns a first rank in a trade.') ?? toEmployer(c) : null)
        ?? (keep ? tradeTown(c, want, (n) => 'Work in ' + skillWord(c, keep) + ' is given in ' + n + '.') : null)
        ?? toTown(c, 'There is work and teaching in town.');
    }
    if (c.version >= TRADE_V) {
      // version 44: one trade kept to (#112); a drifter first learns a way, which chooses it
      const keep = keptTrade(c), want = keep ? [keep] : jobSkills(c);
      const why = keep ? 'Your trade is ' + skillWord(c, keep) + '.' : 'A way of your own makes a trade come easier.';
      return wayHere(c, want, 'A way of your own makes a trade come easier.') ?? workHere(c, 'A day\'s work in your trade keeps your hands learning.', keep ? want : undefined)
        ?? lessonHere(c, keep ?? tradeSkill(c), 'Lessons make a master sooner.')
        ?? (keep ? towardWork(c, want, why) ?? towardTeacher(c, want, 'Lessons make a master sooner.') : towardTeacher(c, want, why) ?? toEmployer(c));
    }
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
      // (version 47, #212: with no home yet, only while the house stays in reach after it: the mount had eaten the savings)
      const keep = c.version >= HOME_FIRST_V && m.home === undefined ? HOUSE_PRICE : 0;
      // (version 51, #402: after the house, none dearer than the cheapest mount the count names, and the offer says what
      // it leaves toward the hundred besides)
      const st = c.version >= RICH_COUNT_V && m.home !== undefined ? stableOf(c) : null;
      const T = forSale(c).filter((t) => t.price + 20 + keep <= f && (c.version < SUNG_V || t.ability.some((a) => a !== 'water')) && (!st || t.price <= st.price)).sort((a, b) => Number(!a.ability.includes('land')) - Number(!b.ability.includes('land')) || a.price - b.price)[0];
      const left = st && T ? ' ' + phraseOf(c, 'wealth.mount.left', { left: String(Math.max(0, f - T.price)), rich: String(RICH_38) }) : '';
      if (T) return { cmd: 'buy ' + T.id, note: 'it costs ' + T.price, keep: true, say: 'You can afford ' + (/^[aeiou]/.test(T.id) ? 'an ' : 'a ') + T.id + ' here for ' + T.price + '.' + left + ' You could try: buy ' + T.id + '.' };
    }
    if (m.home === undefined && f >= HOUSE_PRICE && c.roomThings(c.key()).some((o) => o.kind === 'empty house') && !c.store.prop(c.roomThings(c.key()).find((o) => o.kind === 'empty house')!.id, 'owner')) {
      return { cmd: 'buy house', note: 'it costs ' + HOUSE_PRICE, keep: true, say: 'This house stands empty, and you can afford it. You could try: buy house.' };
    }
    if (m.home === undefined && f >= HOUSE_PRICE) {
      const h = towardHouse(c, 'You could buy a house of your own now.');
      // version 47 (#212): the way to the house is kept, so a sight or a find doesn't take the purse elsewhere, and with
      // no empty house in this town, the journey to the nearest town seen that has one
      if (h) return c.version >= HOME_FIRST_V ? { ...h, keep: true } : h;
      if (c.version >= HOME_FIRST_V) { const t = houseTown(c); if (t) return t; }
    }
    // version 47: how far the purse is from a house, while one is still to come
    let saving = c.version >= HOME_FIRST_V && m.home === undefined && f < HOUSE_PRICE ? ' You have ' + f + ' of the ' + HOUSE_PRICE + ' a house costs.' : '';
    // version 50 (#351): after the house, how far it is from a mount and RICH besides, and once it is there, the way to a
    // town seen that sells one
    if (c.version >= COUNT_V && m.home !== undefined && m.mount === undefined) {
      const st = stableOf(c);
      if (st) {
        const want = st.price + RICH_38;
        if (f >= want) {
          const t = towardStable(c, st);
          if (t) return t;
        } else saving = ' ' + phraseOf(c, 'wealth.mount.count', { have: String(f), want: String(want), rich: String(RICH_38) });
      }
    }
    // version 51 (#402): and after the mount, how far it is from the hundred besides
    if (c.version >= RICH_COUNT_V && m.home !== undefined && m.mount !== undefined) saving = ' ' + phraseOf(c, 'wealth.rich.count', { have: String(f), rich: String(RICH_38) });
    return bountyWay(c) ?? workHere(c, 'A day\'s wage adds up.' + saving) ?? toEmployer(c) ?? toTown(c, 'There is paid work in town.' + saving);
  },
  power: (c) => {
    const R = courtHere(c);
    if (R && c.version >= COURT_V) soughtCourt(c);
    if (R) {
      const H = honourOf(c, R);
      if (!H) return null;
      const rank = rankIn(c, R), next = H.ranks[rank], r = rulerNow(c, R);
      // (the content round's first check: a first rank is taken at home, not at a court far off on an errand)
      const home = homeRealm(c);
      if (home && home.id !== R.id && rank === 0) return null;
      if (r.player === c.player.id || r.consort === c.player.id) return null;
      if (next && standingIn(c, R) >= next.standing && serviceIn(c, R, H) >= next.service && (!next.fee || tenderFor(c, next.fee, localCurrency(c)))) return { cmd: 'seek advancement', note: next.fee ? 'the fee is ' + next.fee : undefined, keep: true, say: 'The court would raise you to ' + next.title + ' now. You could try: seek advancement.' };
      const stood = (c.player as { stood?: { realm: string; k: number } }).stood;
      if (H.succession !== 'heredity' && rank >= STAND_RANK && !r.vacant && !c.player.rules) {
        const nx = c.chronicle.nextElection(R, today(c) + 1);
        if (nx && !(stood?.realm === R.id && stood.k === nx.k)) return { cmd: 'stand for election', keep: true, say: 'You have the rank to stand at the next choosing. You could try: stand for election.' };
        // version 44 (#107): what was done since putting the name forward counts once it is put forward again
        if (nx && c.version >= RULE_V && campaignGain(c, R, H, nx.k) >= CAMPAIGN_GAIN) return { cmd: 'stand for election', keep: true, say: 'You stand better with ' + R.name + ' than when you put your name forward. Put it forward again, and what you have done since counts. You could try: stand for election.' };
      }
      // (round 33: never to someone already married; a run was offered it 32 times as the first tap, and refused each time)
      if (H.succession === 'heredity' && rank >= PROPOSE_RANK && !r.vacant && !(c.player as { wed?: unknown }).wed && !(c.version >= WED_ONCE_V && (c.player as { household?: Household }).household?.spouse)) {
        const season = Math.floor(today(c) / 12);
        if (c.store.prop('throne:' + R.id, 'suit:' + r.n + ':' + c.player.id) !== season && !c.store.prop('throne:' + R.id, 'wed:' + r.n)) return { cmd: 'propose', keep: true, say: 'You have the rank to ask for the heir\'s hand. You could try: propose.' };
      }
      // version 37: waiting for a choosing already stood at: work and errands raise standing meanwhile, and you can go
      if (c.version >= HARDER_V && stood?.realm === R.id) return workHere(c, 'The choosing is days off; work here raises your standing, and you will hear the count wherever you are.') ?? toEmployer(c);
      return null;
    }
    // ready for the next rank, or to stand: go to court (service comes from needs, which are offered anyway)
    const [x, y] = c.pos(), Rh = c.world.society.realmOf(...c.world.regionCoords(x, y)), H = Rh.v >= 5 ? honourOf(c, Rh) : undefined;
    if (c.version >= COURT_V) {
      // version 44: one court, sought until reached; nobody who rules is summoned
      const a = soughtCourt(c);
      if (c.player.rules) return null;
      if (a && c.version < COURT_GAIN_V) return toCourt(c, a, 'The court of ' + a.name + ' can raise you now.');
      // version 49: the court sought is kept only while it would still see the player, and said as it would
      if (a) {
        const [bx, by] = a.realm.split(',').map(Number) as [number, number], RA = c.world.society.realmOf(bx * REALM_SIZE, by * REALM_SIZE);
        const HA = RA.v >= 5 ? honourOf(c, RA) : undefined, why = HA ? courtWhy(c, RA, HA) : '';
        if (why) return toCourt(c, a, why);
        delete (c.player as Courting).court;
      }
      // the realm to climb in: where the player already holds their highest rank (a first rank in a second realm is no
      // step), or, with none yet, the realm they stand in; the court is sought only when it would raise them or take
      // their name for a choosing
      const tried = (c.player as Courting).courtsTried ?? {}, t = c.player.turn ?? 0;
      const ranks = (c.player as { honours?: Record<string, number> }).honours ?? {}, top = Math.max(0, ...Object.values(ranks));
      const home = homeRealm(c);
      const realms = top === 0 && home ? [home] : top > 0 ? Object.keys(ranks).filter((id) => ranks[id] === top).map((id) => { const [bx, by] = id.split(',').map(Number) as [number, number]; return c.world.society.realmOf(bx * REALM_SIZE, by * REALM_SIZE); }) : H ? [Rh] : [];
      let best: { aim: CourtAim; why: string; d: number } | null = null;
      const distTo = (p: { x: number; y: number }) => Math.abs(p.x - x) + Math.abs(p.y - y);
      for (const R of realms) {
        const HR = R.v >= 5 ? honourOf(c, R) : undefined;
        if (!HR || R.id !== Rh.id && top === 0 && R.id !== home?.id) continue;
        // version 49: a court given up is sought again from a good deal nearer than where it was given up
        const far = c.version >= COURT_GAIN_V ? (c.player as Courting).courtFar?.[R.id] : undefined;
        if (tried[R.id] !== undefined && t - tried[R.id]! < COURT_RETRY && !(far !== undefined && distTo(courtSpot(c, R)) < far * COURT_NEARER)) continue;
        const why = courtWhy(c, R, HR);
        if (!why) continue;
        const spot = courtSpot(c, R), d = distTo(spot);
        if (!best || d < best.d) best = { aim: { realm: R.id, name: R.name, town: spot.town, x: spot.x, y: spot.y, rank: rankIn(c, R), best: d, tried: 0 }, why, d };
      }
      // version 51: a court that would raise the player but for what its people think of them: a bounty, where the
      // realm values one (a run's standing sat frozen below what its court asked for 2,800 turns, with nothing offered)
      if (!best) { const m = mendWay(c, realms); if (m) return m; }
      // version 47 (#204): no court to seek yet: outside the realm climbed, the way back to it, where service counts
      if (!best) { const k = c.version >= BEATS_V ? climbed(c) : undefined; return k && Rh.id !== k ? backToRealm(c, k) : null; }
      (c.player as Courting).court = best.aim;
      return toCourt(c, best.aim, best.why);
    }
    if (!H) return null;
    const rank = rankIn(c, Rh), next = H.ranks[rank];
    const ready = next && standingIn(c, Rh) >= next.standing && serviceIn(c, Rh, H) >= next.service;
    return ready || rank >= STAND_RANK ? towardCourt(c, 'The court of ' + Rh.name + ' would hear you now.') : null;
  },
  lineage: (c) => {
    const h = (c.player as { household?: Household }).household ?? {};
    const kids = h.children ?? [];
    // version 44: word from home first
    const home = homeCall(c);
    if (home) return home;
    if (kids.length && !h.heir) return { cmd: 'heir ' + kids[0]!.name.toLowerCase(), say: 'You could name ' + kids[0]!.name + ' your heir. You could try: heir ' + kids[0]!.name.toLowerCase() + '.' };
    if (h.spouse) return null;
    const a = c.actorHere();
    // version 40: one courtship, carried through: once someone has been courted, the others met on the road are only
    // passed by, and the courtship goes back to them (round 15 courted about 200 people for a day each and never wed)
    const fav = Object.entries(h.wooed ?? {}).sort((x, y) => y[1].days - x[1].days)[0];
    if (c.version >= FLOW_V && fav?.[1].at && a?.id !== fav[0]) return courting(c, toCourted(c, fav[0], fav[1]));
    if (a?.person && wooable(c, a)) {
      const w = h.wooed?.[a.id];
      if (w && w.days >= WOO_DAYS && regard(c, a.id) >= MARRY_OPINION) return { cmd: 'marry', keep: true, say: cap(a.name.split(/[ ,]/)[0]!) + ' would say yes. You could try: marry.' };
      if (!w || w.last !== today(c)) return { cmd: 'woo', keep: true, say: 'You could spend some time with ' + a.name.split(/[ ,]/)[0] + '. You could try: woo.' };
    }
    // the one you have been courting, if they are in town; else anyone you might court
    if (c.version >= HEARTH_V && fav) return courting(c, towardPerson(c, (b) => b.id === fav[0] && h.wooed?.[b.id]?.last !== today(c), (b) => cap(b.name.split(/[ ,]/)[0]!) + ' would be glad to see you again.'));
    return towardPerson(c, (b) => (fav ? b.id === fav[0] : wooable(c, b)) && h.wooed?.[b.id]?.last !== today(c), (b) => cap(b.name.split(/[ ,]/)[0]!) + (fav ? ' would be glad to see you again.' : ' is in town, and unwed.'));
  },
  renown: (c) => {
    if (c.version >= FORM_V) return renownKinds(c);
    // a work in a town square is a deed people talk about; needs and bounties are offered anyway
    const rm = c.world.room(...c.pos());
    if (rm.settlement?.square && c.player.composedOn !== today(c)) return { cmd: 'compose a song about ' + rm.settlement.name.toLowerCase(), say: 'People would sing about a song made here. You could try: compose a song about ' + rm.settlement.name.toLowerCase() + '.' };
    return null;
  },
  artistry: (c) => {
    if (c.version >= ART_V) return artistryRoad(c);
    const rm = c.world.room(...c.pos());
    if (rm.settlement?.square && c.player.composedOn !== today(c)) return { cmd: 'compose a mural about ' + rm.settlement.name.toLowerCase(), say: 'The square has room for a mural. You could try: compose a mural about ' + rm.settlement.name.toLowerCase() + '.' };
    return wayHere(c, ['craft'], 'A way that knows making steadies your hand.') ?? lessonHere(c, 'craft', 'A surer hand makes finer work.')
      ?? towardTeacher(c, ['craft'], 'A surer hand makes finer work.') ?? (c.version >= RENOWN_V ? workHere(c, 'A day\'s wage pays for lessons.') ?? toEmployer(c) : null);
  },
};

// ------------------------------------------------------------------ version 44: renown's kinds of deed

/** How a kind of deed is named in an offer ("No one sings yet of you finding someone lost"). */
const KIND_WORDS: Record<string, string> = { judge: 'settling a quarrel', 'find-lost': 'finding someone lost', rescue: 'rescuing someone', escort: 'seeing someone safely on their way', 'keep-watch': 'keeping watch for someone', help: 'helping someone in need', compose: 'making a song' };
/** Version 44 (round 17): a work of your own in the square while no song of one is sung; else someone in town whose need
 * is a kind of deed not yet sung of you, and the way to them. Needs here and bounties are offered anyway. */
function renownKinds(c: GameContext): Offer | null {
  const kinds = new Set(sungDeeds(c).map((d) => kindOf(c, d))), mine = new Set(myDeeds(c).map((d) => kindOf(c, d)));
  const rm = c.world.room(...c.pos()), name = rm.settlement?.name;
  if (rm.settlement?.square && name && c.player.composedOn !== today(c) && !mine.has('compose') && !paintedHere(c, rm.key)) return { cmd: 'compose a song about ' + name, say: 'No one sings yet of you ' + KIND_WORDS.compose + '. You could try: compose a song about ' + name + '.' };
  const taken = new Set((c.player.quests ?? []).filter((q) => q.state === 'open').map((q) => q.actor));
  // (check 51f: only a need that could be taken on now: one the rival has taken was asked of, refused and asked again)
  const fresh = (a: Actor) => { const n = c.version >= OPEN_NEED_V ? takeableNeed(c, a) : needOf(c, a); const f = n && !n.met && !n.failed ? DEED_FORMS[n.N.type]?.form ?? 'help' : null; return f && !kinds.has(f) && !mine.has(f) && !taken.has(a.id) ? f : null; };
  const here = c.actorHere();
  if (here && fresh(here)) {
    if (c.version < COURT_TRUE_V) return null;
    // version 47 (#173): at their door, the lever ends in talking to them and taking the job on, not a walk elsewhere
    const first = here.name.split(/[ ,]/)[0]!.toLowerCase(), talk = 'talk to ' + first;
    const spoke = (c.player.recent ?? []).slice(-3).includes(talk);
    const cmd = spoke ? 'accept' : talk;
    return { cmd, keep: true, say: 'No one sings yet of you ' + (KIND_WORDS[fresh(here)!] ?? 'helping someone') + ', and ' + cap(first) + ' needs help. You could try: ' + cmd + '.' };
  }
  return towardPerson(c, (a) => !!fresh(a), (a) => 'No one sings yet of you ' + (KIND_WORDS[fresh(a)!] ?? 'helping someone') + ': ' + cap(a.name.split(/[ ,]/)[0]!) + ' needs help.');
}

/** Check 51f: renown's offer is only someone whose need could be taken on now (`takeableNeed`). */
export const OPEN_NEED_V = 51;

// ------------------------------------------------------------------ version 44: artistry's road

/** The player has a work of their own on this square. */
// version 47: a work the weather spoiled leaves room for another (#222)
const paintedHere = (c: GameContext, key: string) => madeWorks(c, key).some((w) => w.by === c.player.id && !(c.version >= WEATHER_V && spoiledBy(c, key, w)));
/** Kinds of thing kept back from making: what feeds, waters, lights, heals, arms or pays. */
const KEEP = ['food', 'drink', 'light-source', 'weapon', 'armour', 'armor', 'cure', 'currency', 'container', 'vessel'];
/** Settlements known or seen within a walk's reach (this region and the next), nearest first, but this one. */
function knownTowns(c: GameContext): { e: ReturnType<GameContext['world']['places']['near']>[number]; s: NonNullable<ReturnType<GameContext['world']['places']['settlementAt']>>['s'] }[] {
  const [x, y] = c.pos(), here = c.world.room(x, y, 0).settlement?.id, out = [];
  for (const e of c.world.places.near(x, y, 1)) {
    if (e.type !== 'settlement' || e.d > 24 || !(c.player.known?.[e.id] || c.player.seen[e.x + ',' + e.y + ',0'])) continue;
    const st = c.world.places.settlementAt(e.x, e.y)?.s;
    if (st && st.id !== here) out.push({ e, s: st });
  }
  return out;
}
/** A teacher of making in another town known, who would give a lesson today: the way there. */
function teacherTown(c: GameContext, why: string): Offer | null {
  if (!tenderFor(c, SKILL_FEE, localCurrency(c))) return null;
  const day = today(c);
  for (const { e, s } of knownTowns(c)) {
    for (const cell of s.cells) {
      const [cx, cy] = cell.split(',').map(Number) as [number, number];
      const a = c.world.room(cx, cy, 0).actor;
      if (!a?.person || (c.player.lessons ?? {})[a.id] === day || opinion(c, a.id) < -5) continue;
      if (!teaches(c, a).some((r) => Object.keys(r.skills ?? {}).includes('craft'))) continue;
      return offerToward(c, { id: e.id, name: e.name, x: e.x, y: e.y, type: 'settlement' }, cap(a.name.split(/[ ,]/)[0]!) + ' teaches making in ' + s.name + '. ' + why);
    }
  }
  return null;
}
/** A square in another known town without a work of the player's: the way there. */
function squareTown(c: GameContext): Offer | null {
  for (const { e, s } of knownTowns(c)) {
    if (!s.cells[0] || paintedHere(c, s.cells[0] + ',0')) continue;
    return offerToward(c, { id: e.id, name: e.name, x: e.x, y: e.y, type: 'settlement' }, 'The square of ' + s.name + ' has no work of yours yet.');
  }
  return null;
}
/** Something the player could make now from what they carry, without using up anything they need. */
function makeNow(c: GameContext): Offer | null {
  for (const R of c.registry.at<RecipeDef>('recipes', c.version)) {
    const p = plan(c, R);
    if (p.missing.length || p.inputs.some((o) => o.tags.some((t) => KEEP.includes(t)))) continue;
    const cmd = 'make ' + R.makes.replace(/-/g, ' ');
    return { cmd, say: 'You carry what it takes to make ' + an(R.makes.replace(/-/g, ' ')) + ', and making steadies your hand. You could try: ' + cmd + '.' };
  }
  return null;
}
/** Version 44 (round 17): a work on every square once, never twice; then the craft that a master's hand needs: a teacher
 * here or in a town known, a square not yet worked, something to make from what is carried, and work to pay for lessons. */
function artistryRoad(c: GameContext): Offer | null {
  const [x, y, z] = c.pos(), rm = c.world.room(x, y, z), fresh = c.player.composedOn !== today(c);
  const st = z === 0 && rm.settlement ? c.world.places.settlementAt(x, y)?.s : undefined;
  const sq = st?.cells[0];
  // (the town's name as it is written, so the work and its songs name it so: round 17 sang of "sabawbrook")
  // version 44 (#109): the form and subject go round, and something carried that suits a form is offered for it
  if (c.version >= WORKS_V && rm.settlement?.square) { const w = workOffer(c); if (w) return { cmd: w.cmd, say: w.say + ' You could try: ' + w.cmd + '.' }; }
  else if (rm.settlement?.square && fresh && !paintedHere(c, rm.key)) return { cmd: 'compose a mural about ' + rm.settlement.name, say: 'The square has room for a mural. You could try: compose a mural about ' + rm.settlement.name + '.' };
  const room = (k: string) => !paintedHere(c, k) || c.version >= WORKS_V && formsLeft(c, k).some((f) => (f.kinds?.length || f.tags?.length) && materialFor(c, f));
  if (sq && fresh && !rm.settlement?.square && room(sq + ',0')) {
    const [sx, sy] = sq.split(',').map(Number) as [number, number];
    const o = offerToward(c, { id: 'square:' + sq, name: 'the square of ' + st!.name, x: sx, y: sy, type: 'settlement' }, 'The square of ' + st!.name + ' has no work of yours yet.');
    if (o) return o;
  }
  const short = skillLevel(c.registry, c.player, 'craft') < HAND_LEVEL_39 || me(c).marks.artistry?.masterwork === undefined;
  const why = 'A surer hand makes finer work.';
  return wayHere(c, ['craft'], 'A way that knows making steadies your hand.') ?? lessonHere(c, 'craft', why) ?? towardTeacher(c, ['craft'], why)
    ?? (short ? teacherTown(c, why) : null) ?? (fresh ? squareTown(c) : null) ?? (short ? makeNow(c) : null)
    ?? workHere(c, tenderFor(c, SKILL_FEE, localCurrency(c)) ? 'A day\'s wage keeps your purse full.' : 'A day\'s wage pays for lessons.') ?? toEmployer(c);
}

// version 37: a step that can be taken now (the court would raise you, you can stand, you can afford the house here, the
// one you court would say yes) comes before someone new to talk to
readyHooks.push((c) => {
  if (!on(c) || c.version < HARDER_V) return null;
  const b = c.player.body;
  if (b && (b.thirst >= 50 || b.hunger >= 50 || b.fatigue >= 70)) return null;
  const id = c.version >= ROAD_V ? aimOf(c) : me(c).id;
  if (id && c.version >= TRADE_V && me(c).reached?.[id] !== undefined) return null;
  const o = id ? OFFERS[id](c) : null;
  return o && (READY.test(o.cmd) || (o as { court?: boolean }).court || (id === 'power' && /would hear you now|can raise you|will take your name/.test(o.say ?? ''))) ? o : null;
});
const READY = /^(seek advancement|stand for election|propose|marry|buy house|heir |buy )/;

/** Version 49 (round 28, #319, step 1): one stated aim. In the middle game, after DRIFT_TURNS turns with no step toward
 * the destiny aimed at, its offer is the turn's one way on, said with the goal and its reason, before the jobs, sights and
 * journeys the systems offer. It presses at most PRESS_MAX times in one drift, then keeps quiet until a step comes or
 * DRIFT_TURNS more have passed, so an aim that isn't coming nearer never takes over a run. */
export const DRIFT_V = 49, DRIFT_TURNS = 80, PRESS_MAX = 24;
/** Version 50 (#340): the director holds one place until it is reached, and stands down at night and while a job is
 * within a day of running out (round 29: its way and a job's took turns between two rooms, named a new town each time,
 * and led to work at night and off a job about to run out). */
export const HOLD_AIM_V = 50;
type Pressed = { from: number; n: number; to?: string; at?: string };
const jobDue = (c: GameContext) => (c.player.quests ?? []).some((q) => q.state === 'open' && (q.warned || q.until - c.clock.now() <= realMsFor(24 * 60)));
/** The storyteller (Part 5): with it on, the drift is pressed from STALL turns and MOVER_PRESS times, and each place it
 * leads to is a beat that serves the act (engine/story.ts). */
export const MOVER_PRESS = 40;
/** The storyteller (Part 5): when the destiny itself has nothing to offer now, the way to earn or to do work for
 * others that would move it: coin for wealth (a house, a mount), practice for skill, service for power, deeds for renown,
 * coin for lessons for artistry, good will near home for lineage. It only picks among the ways to earn normal play
 * offers (`earnHooks`): a day's work here, someone near with a job, someone hiring in this town or a town within a walk. */
const EARNS: Partial<Record<DestinyId, boolean>> = { wealth: true, skill: true, power: true, renown: true, artistry: true };
function mover(c: GameContext, id: DestinyId): Offer | null {
  if (!EARNS[id]) return null;
  // (power's service and renown's deeds come from the work taken on: its way first; coin and practice from a day's work)
  if (id === 'power' || id === 'renown') { const w = workWay(c); if (w) return w; }
  for (const h of earnHooks) { const o = h(c); if (o && acceptable(c, o)) return o; }
  return workWay(c);
}
/** Version 51 (#299): the way to work taken on goes only to work taken on. */
const JOB_WAY_V = 51;
/** The way to work taken on, if any (reads only). */
function workWay(c: GameContext): Offer | null {
  if ((c.player.quests ?? []).some((q) => q.state === 'open') && c.pos()[2] === 0) {
    // (version 51, #299: only the places of work taken on, not every place a walk can go: "the work you have taken on for
    // my house"; and none while a job's own way is here, its way down)
    const places = c.version >= JOB_WAY_V ? jobPlaces(c) : walkHooks.flatMap((h) => h(c));
    if (c.version >= JOB_WAY_V && places.some((w) => w.at === c.key())) return null;
    for (const w of places) {
      const [x, y] = w.at.split(',').map(Number) as [number, number];
      const o = offerToward(c, { id: 'quest:' + w.at, name: w.name, x, y, type: 'quest' }, 'The work you have taken on for ' + w.name + ' would bring it nearer.');
      if (o && acceptable(c, o)) return o;
    }
  }
  return null;
}
/** Turns since the last step of the destiny aimed at (or since it was chosen). Reads only. */
function sinceStep(c: GameContext): number {
  const s = me(c), id = aimOf(c);
  if (!id) return 0;
  const m = s.marks[id] ?? {};
  return (c.player.turn ?? 0) - Math.max(s.chose ?? 0, ...Object.values(m));
}
stallHook((c) => (on(c) ? sinceStep(c) : 0));
aimHook((c) => (on(c) ? aimOf(c) ?? undefined : undefined));
export function driftOffer(c: GameContext): Offer | null {
  if (!on(c) || c.version < DRIFT_V || (c.player.turn ?? 0) < MIDDLE_TURNS) return null;
  const story = storyOn(c), drift = story ? STALL : DRIFT_TURNS, most = story ? MOVER_PRESS : PRESS_MAX;
  // the body first, and no aim pressed on someone hurt or ill (a hunt for a bounty would be a fight)
  const b = c.player.body;
  if (b && (b.thirst >= 50 || b.hunger >= 50 || b.fatigue >= 70 || b.hp * 3 < limits(c).hp * 2 || playerIllness(c))) return null;
  const s = me(c) as DestinyState & { pressed?: Pressed }, id = aimOf(c), t = c.player.turn ?? 0;
  if (!id || s.reached?.[id] !== undefined) return null;
  // version 50 (#340): never at night, when work and teaching are shut, nor against a job about to run out
  if (c.version >= HOLD_AIM_V && (c.phase() === 'night' || jobDue(c))) return null;
  const m = s.marks[id] ?? {}, last = Math.max(s.chose ?? 0, ...Object.values(m));
  let p = s.pressed;
  if (!p || p.from < last) p = s.pressed = { from: last, n: 0 };
  if (t - p.from < drift) return null;
  // pressed enough in this drift: quiet for a while, then a fresh drift is counted from here
  if (p.n >= most) { p.from = t; p.n = 0; delete p.to; delete p.at; return null; }
  // version 49 (#319 step 2): with nothing the destiny itself can offer now, a set piece near that serves it
  const o = OFFERS[id](c) ?? (c.version >= PIECE_V ? pieceFor(c, id) : null) ?? (story ? mover(c, id) : null);
  // (with the storyteller, the destiny's own step that spends is pressed too: buying the house is the step itself)
  if (!o || (o.note && !(story && READY.test(o.cmd))) || /^(?:attack|hunt)\b/.test(o.cmd)) return null;
  // version 50 (#340): one place held until it is reached: an offer toward somewhere else isn't pressed meanwhile
  if (c.version >= HOLD_AIM_V) {
    const here = c.world.room(...c.pos()).settlement?.name;
    // (version 50: a person held is reached at their room)
    if (p.to && (p.to === here || p.at === c.key())) { delete p.to; delete p.at; }
    // (a held place spends the drift's presses while it waits, so a place never reached is let go with the drift)
    if (p.to && o.to && o.to !== p.to) { p.n++; return null; }
    if (o.to && !p.to) { p.to = o.to; if (c.version >= FAMILY_V && o.about?.startsWith('person:actor@')) p.at = o.about.slice('person:actor@'.length); }
  }
  p.n++;
  // (the storyteller: a new place pressed toward is a beat that serves the act)
  if (story && (p.n === 1 || (o.to && (p as Pressed & { noted?: string }).noted !== o.to)) && lets(c, 'build', 'mover', true)) { (p as Pressed & { noted?: string }).noted = o.to ?? o.cmd; noteBeat(c, 'mover', 'build', actOf(c)); }
  const lead = p.n === 1 ? 'It has been a while since anything brought you nearer to your aim, to ' + stepsFor(c.version)[id].goal + '. ' : '';
  return { ...o, say: lead + (o.say ?? 'You could try: ' + o.cmd + '.') };
}
aimHooks.push(driftOffer);

/** Version 49 (round 28, #319, step 2): beats that act. The beat (every BEAT_TURNS quiet turns) no longer only speaks of
 * the aim: for power and renown, on its turn it offers one set piece the world already has here or near, before walks
 * elsewhere. A world event's role here comes first (relief, the sick, a feast); then, with no job open, someone near with
 * work (`needNear`): the beat points the player to them (`player.aim`, as someone who points the way does, so the way
 * stays shown and a walk can reach them), said with what the work brings the aim (service, a tale told). A
 * drift whose destiny has nothing to offer falls back on the same piece. Everything offered is open to anyone who comes
 * by: nothing is made for the chooser. */
export const PIECE_V = 49;
// (only for the aims a set piece brings nearer: help told of, and service a court counts. A role or a job only delayed
// skill's trade and wealth's purchases in 1,000-turn runs, and wealth's jobs are offered already, as work that pays)
const PIECE_WHY: Partial<Record<DestinyId, string>> = { power: 'beat.piece.power', renown: 'beat.piece.renown' };
const pieceKey = (a: Actor) => a.id.slice('actor@'.length);
/** Someone near with work that would bring the aim nearer, if the player is free to take it on. Reads only. */
function workNear(c: GameContext, id: DestinyId) {
  if (!PIECE_WHY[id] || (c.player.quests ?? []).some((q) => q.state === 'open')) return null;
  const n = needNear(c, c.key());
  return n && pieceKey(n.a) !== c.key() ? n : null;
}
export function pieceFor(c: GameContext, id: DestinyId): Offer | null {
  if (id === 'lineage' && c.version >= FAMILY_V) return familyPiece(c);
  if (c.version < PIECE_V || !PIECE_WHY[id] || c.pos()[2] !== 0 || c.lightHere() === 'dark') return null;
  // version 51 (#408): renown's piece is first a tale of a kind not sung of yet, told in a town where it isn't sung yet:
  // the one lever that brings a song within a day (round 30's four presses all went to jobs, a few days slower)
  if (id === 'renown' && c.version >= TALE_PIECE_V) { const t = talePiece(c); if (t) return t; }
  const r = roleHere(c);
  if (r) return { cmd: 'lend a hand', say: phraseOf(c, 'role.' + r.kind + '.offer', { what: r.what, town: r.town }) + ' You could try: lend a hand.' };
  const n = workNear(c, id);
  if (!n) return null;
  const at = pieceKey(n.a), [x, y] = at.split(',').map(Number) as [number, number], [hx, hy, hz] = c.pos();
  const why = phraseOf(c, PIECE_WHY[id]!, { who: n.name.split(/[ ,]/)[0]! });
  // pointed to them by the beat: one journey there, where a walk can find its way
  const aim = c.player.aim, label = aim?.name.split(' ')[0];
  if (aim?.at === at && label && Math.max(Math.abs(x - hx), Math.abs(y - hy)) >= 3 && wayFor(c.version, c.world, hx, hy, hz, x, y)) {
    const cmd = 'travel to ' + label.toLowerCase();
    return { cmd, about: 'person:' + n.a.id, to: n.name, say: why + ' You could try: ' + cmd + '.' };
  }
  const t = offerToward(c, { id: 'person:' + n.a.id, name: n.name, x, y, type: 'person' }, why);
  // a step when they are close (never a room at a time toward someone far off)
  return t && /^go /.test(t.cmd) && Math.abs(x - hx) + Math.abs(y - hy) >= 3 ? null : t;
}
/** Version 51 (#408): the director's renown piece is a tale told where no song of its kind is sung yet. */
export const TALE_PIECE_V = 51;
function talePiece(c: GameContext): Offer | null {
  const [x, y, z] = c.pos(), rm = c.world.room(x, y, z);
  if (rm.settlement && c.actorHere()?.person) {
    const t = freshTale(c, ...c.world.regionCoords(x, y));
    return t ? { cmd: 'boast', keep: true, say: phraseOf(c, 'tale.piece.here', { deed: t, town: rm.settlement.name }) + ' You could try: boast.' } : null;
  }
  for (const { e, s } of knownTowns(c)) {
    const t = freshTale(c, ...c.world.regionCoords(e.x, e.y));
    if (!t) continue;
    const cmd = 'travel to ' + s.name.toLowerCase();
    const o: Offer = { cmd, to: s.name, about: 'settlement:' + s.id, say: phraseOf(c, 'tale.piece.there', { deed: t, town: s.name }) + ' You could try: ' + cmd + '.' };
    if (c.parser.parse(cmd).some((p) => !('error' in p) && p.verb === 'travel') && acceptable(c, o)) return o;
  }
  return null;
}
/** The beat points the way to someone near with work (it writes, as being told the way does). */
function pointPiece(c: GameContext, id: DestinyId): void {
  if (c.version < PIECE_V || (c.player.turn ?? 0) < MIDDLE_TURNS || c.pos()[2] !== 0 || c.lightHere() === 'dark' || roleHere(c)) return;
  const n = id === 'lineage' && c.version >= FAMILY_V ? neighbourNear(c) : workNear(c, id);
  if (n) c.player.aim = { name: n.name + ' the ' + n.a.role, at: pieceKey(n.a) };
}
/** On the beat's own turn, its set piece. */
export function beatPiece(c: GameContext): Offer | null {
  // (not in the opening, which the guide leads)
  if (!on(c) || c.version < PIECE_V || (c.player.turn ?? 0) < MIDDLE_TURNS) return null;
  const s = me(c) as DestinyState & { beat?: number }, id = aimOf(c);
  if (!id || s.reached?.[id] !== undefined || s.beat !== c.player.turn) return null;
  const b = c.player.body;
  if (b && (b.hp * 3 < limits(c).hp * 2 || playerIllness(c))) return null;
  return pieceFor(c, id);
}
aimHooks.push(beatPiece);

/** Version 50 (round 29, lineage after the wedding): a married player whose aim is a household keeps near home. Their jobs
 * keep near it (`anchorHooks` in systems/quests.ts), home is a place to travel to, and the director's piece is a family
 * aim: the way home from afar; near home, a neighbour with work (the home region's cast first, as anyone's pointing is),
 * else a role in a world event in the home town. Everything offered is open to anyone who comes by. Round 29: after the
 * wedding at turn 255 the player drifted up to 134 rooms from home for 745 turns, and the director had nothing to offer. */
export const FAMILY_V = 50, HOME_NEAR = 6;
/** Check 51d: home a while ago, the director doesn't pull the player home again by day (it pulled home, out and home). */
export const BACK_HOME_V = 51, HOME_AGAIN = 60;
/** The home of a married player whose aim is a household, and its town's name. */
function familyHome(c: GameContext): { at: string; name: string; spouse: string } | undefined {
  if (!on(c) || c.version < FAMILY_V || aimOf(c) !== 'lineage' || me(c).reached?.lineage !== undefined) return undefined;
  const s = (c.player as { household?: Household }).household?.spouse;
  if (!s) return undefined;
  const [x, y] = s.at.split(',').map(Number) as [number, number];
  return { at: s.at, name: c.world.room(x, y, 0).settlement?.name ?? 'home', spouse: s.name.split(/[ ,]/)[0]! };
}
const homeOff = (c: GameContext, at: string) => { const [x, y] = at.split(',').map(Number) as [number, number], [px, py] = c.pos(); return Math.max(Math.abs(x - px), Math.abs(y - py)); };
anchorHooks.push((c) => { const h = familyHome(c); return h ? { at: h.at, name: h.name } : undefined; });
// (home is a place to travel to while it is the aim; word from home names it already)
walkHooks.push((c) => { const h = familyHome(c); return h && !(c.player as { household?: Household }).household?.call ? [{ name: 'home', at: h.at }] : []; });
/** A neighbour near home with work, while no job is open (reads only). */
function neighbourNear(c: GameContext) {
  const h = familyHome(c);
  if (!h || homeOff(c, h.at) > HOME_NEAR || (c.player.quests ?? []).some((q) => q.state === 'open')) return null;
  const n = needNear(c, h.at);
  return n && pieceKey(n.a) !== c.key() ? n : null;
}
function familyPiece(c: GameContext): Offer | null {
  const h = familyHome(c);
  if (!h || c.pos()[2] !== 0 || c.lightHere() === 'dark') return null;
  const seen = (c.player as { household?: { homeSeen?: number } }).household?.homeSeen;
  if (homeOff(c, h.at) > HOME_NEAR && !(c.version >= BACK_HOME_V && seen !== undefined && (c.player.turn ?? 0) - seen < HOME_AGAIN)) {
    if (!c.parser.parse('travel to home').some((p) => !('error' in p) && p.verb === 'travel')) return null;
    return { cmd: 'travel to home', about: 'home', to: h.name, say: phraseOf(c, 'beat.piece.lineage.home', { spouse: h.spouse, home: h.name }) + ' You could try: travel to home.' };
  }
  const r = roleHere(c);
  if (r) return { cmd: 'lend a hand', say: phraseOf(c, 'role.' + r.kind + '.offer', { what: r.what, town: r.town }) + ' You could try: lend a hand.' };
  const n = neighbourNear(c);
  if (!n) return null;
  const at = pieceKey(n.a), [x, y] = at.split(',').map(Number) as [number, number];
  return offerToward(c, { id: 'person:' + n.a.id, name: n.name, x, y, type: 'person' }, phraseOf(c, 'beat.piece.lineage', { who: n.name.split(/[ ,]/)[0]!, spouse: h.spouse }));
}

nextHooks.unshift((c) => {
  if (!on(c)) return null;
  // version 36: the body first (thirst, hunger, sleep): a destiny waits for nothing more pressing
  const b = c.player.body;
  if (c.version >= RENOWN_V && b && (b.thirst >= 50 || b.hunger >= 50 || b.fatigue >= 70)) return null;
  const id = c.version >= ROAD_V ? aimOf(c) : me(c).id;
  // version 44: a destiny fulfilled offers no more steps (lessons were bought after a trade was already mastered)
  if (id && c.version >= TRADE_V && me(c).reached?.[id] !== undefined) return null;
  return id ? OFFERS[id](c) : null;
});

// version 46 (#165): anyone who has made a work before is offered one in a square with none of theirs, with or without a
// destiny (craft 6 used to end the offers)
nextHooks.push((c) => (c.version >= CHOOSE_V && ((c.player.tally?.art ?? 0) + (c.player.tally?.masterwork ?? 0)) > 0 ? workOffer(c) : null));

/** Version 47 (round 26, #222): a destiny went 437 turns between story beats. After BEAT_TURNS turns with no step and no
 * beat, the destiny is spoken of: someone here asks about it, or the one you married comes to mind, or you turn it over
 * on the road; each says the next step and what it asks, so the aim is never lost in the middle. */
export const BEATS_V = 47, BEAT_TURNS = 40;
/** Fun across 5,000 turns (#454): a road's steps met by the way are marked one at a time, PACE_TURNS turns apart. */
export const PACE_V = 51, PACE_TURNS = 60;
/** Fun across 5,000 turns (#453): someone who knows you asks after your aim as one who knows it. */
export const KNOWN_AIM_V = 51;
/** Version 47 (round 26, #212): wealth saves for the house first: a mount is bought before a home only while the house
 * stays in reach after it, and the way to work says how far the purse is from a house. */
export const HOME_FIRST_V = 47;
/**
 * Version 47 (round 26, #222): setbacks drawn from the world, never from a fight, told once each to whoever is aiming at
 * the destiny they touch. Lineage: the spouse falls ill in an outbreak at home (the chronicle's `illness`), and word comes
 * to go home. Renown: the news of a deed of the player's reached here with the name lost in the telling (a rumour that
 * says "a stranger"). Wealth and skill: an outbreak in the region here, during which food and cures cost SICK_PRICE times
 * as much in its markets (a price hook anyone meets). All pure from the seed, the day and the deeds.
 */
export const SETBACK_V = 47, SICK_PRICE = 1.25, SETBACK_GAP = 300;
const sickMemo = new Map<string, string | null>();
/** The disease of an outbreak in a region today, if any (kept by region and day). */
function outbreakIn(c: GameContext, rx: number, ry: number): string | null {
  const day = today(c), k = rx + ',' + ry + ':' + day;
  if (sickMemo.has(k)) return sickMemo.get(k)!;
  const e = c.chronicle.epidemicsAt(rx, ry, day)[0];
  const w = e ? e.outbreak.disease.word : null;
  if (sickMemo.size > 256) sickMemo.clear();
  sickMemo.set(k, w);
  return w;
}
const outbreakId = (c: GameContext, rx: number, ry: number) => c.chronicle.epidemicsAt(rx, ry, today(c))[0]?.outbreak.id;
priceHooks.push((c, K) => {
  if (c.version < SETBACK_V || !(K.tags ?? []).some((t) => t === 'food' || t === 'cure')) return 1;
  const [x, y] = c.pos(), [rx, ry] = c.world.regionCoords(x, y);
  return outbreakIn(c, rx, ry) ? SICK_PRICE : 1;
});
function setbacks(c: GameContext): Line[] {
  const s = me(c) as DestinyState & { setbacks?: string[]; setback?: number }, id = aimOf(c), t = c.player.turn ?? 0;
  // one setback in SETBACK_GAP turns at most, so a setback stays an act of the story and not a refrain
  if (!id || s.reached?.[id] !== undefined || t % 5 || t - (s.setback ?? -SETBACK_GAP) < SETBACK_GAP) return [];
  const told = (s.setbacks ??= []), say = (key: string, phraseId: string, fill: Record<string, string>): Line[] => {
    if (told.includes(key)) return [];
    told.push(key);
    s.setback = t;
    if (told.length > 40) told.shift();
    return [{ t: 'event', s: phraseOf(c, phraseId, fill) }];
  };
  const [x, y] = c.pos(), [rx, ry] = c.world.regionCoords(x, y);
  if (id === 'lineage') {
    const h = (c.player as { household?: Household }).household, sp = h?.spouse;
    if (!sp) return [];
    const [hx, hy] = sp.at.split(',').map(Number) as [number, number], [hrx, hry] = c.world.regionCoords(hx, hy);
    const ill = c.chronicle.illness(sp.actor, hrx, hry, today(c));
    if (!ill) return [];
    const key = 'ill:' + sp.actor + ':' + ill.id + ':' + Math.floor(today(c) / SEASON_DAYS);
    const out = say(key, 'setback.lineage', { spouse: sp.name, illness: ill.word, town: c.world.room(hx, hy, 0).settlement?.name ?? c.world.regionName(hrx, hry) });
    if (out.length && !h!.call) h!.call = { kind: 'visit', name: sp.name };
    return out;
  }
  if (id === 'renown') {
    const r = rumoursAt(c, rx, ry).find((r) => r.deed.by === c.player.id && !r.deed.mask && !r.deed.as && counts(c, r.deed) && / a stranger /.test(r.text));
    return r ? say('blur:' + r.deed.did, 'setback.renown', { region: c.world.regionName(rx, ry), tale: r.text }) : [];
  }
  if (id === 'wealth' || id === 'skill') {
    const w = outbreakIn(c, rx, ry);
    return w ? say('sick:' + outbreakId(c, rx, ry), 'setback.' + id, { illness: cap(w), region: c.world.regionName(rx, ry) }) : [];
  }
  return [];
}

function beat(c: GameContext): Line[] {
  const s = me(c) as DestinyState & { beat?: number; beats?: number }, id = aimOf(c), t = c.player.turn ?? 0;
  if (!id || s.reached?.[id] !== undefined) return [];
  const { steps, goal } = stepsFor(c.version)[id], m = s.marks[id] ?? {};
  const next = openStep(c, id, steps, m);
  if (!next) return [];
  const last = Math.max(s.chose ?? 0, s.beat ?? 0, ...Object.values(m));
  if (t - last < BEAT_TURNS) return [];
  const b = c.player.body;
  if (b && (b.thirst >= 50 || b.hunger >= 50 || b.fatigue >= 70)) return [];
  s.beat = t; s.beats = (s.beats ?? 0) + 1;
  // version 49 (#319 step 2): and the beat acts: someone near with work that serves the aim is pointed to
  const hurt = !!b && (b.hp * 3 < limits(c).hp * 2 || !!playerIllness(c));
  if (!hurt) pointPiece(c, id);
  const a = c.actorHere(), wed = (c.player as { household?: Household }).household?.spouse;
  const what = wordOf(c, id, next) + nextAsk(c, id);
  const pick = (k: string, fill: Record<string, string>) => {
    const o = c.registry.get<{ id: string; options: string[] }>('phrases', k)?.options ?? [''];
    return Object.entries(fill).reduce((x, [kk, v]) => x.split('{' + kk + '}').join(v), o[(s.beats ?? 0) % o.length]!);
  };
  // (fun across 5,000 turns, #453: the one you married, and anyone you have talked with before, speak as people who know
  // your aim, not as strangers who have only heard of it)
  const known = !!a && c.version >= KNOWN_AIM_V && (a.id === wed?.actor || (c.player.talked ?? []).includes(a.id));
  const said = a?.person && c.lightHere() !== 'dark' ? pick(known ? (a.id === wed?.actor ? 'beat.asked.spouse' : 'beat.asked.known') : 'beat.asked', { who: cap(a.name.split(/[ ,]/)[0]!), goal, next: what })
    : wed && (s.beats ?? 0) % 3 === 0 ? pick('beat.spouse', { spouse: wed.name, next: what })
    : pick('beat.road', { goal, next: what });
  return [{ t: 'event', s: said }];
}

/**
 * Version 47 (round 26, #222): renown's costly last choice. In a town square, once a day, `give alms` gives ALMS_COIN to
 * the town's poor (`sink:largesse`), told as the `alms` form of the `give` deed, a kind of deed sung of in its own right.
 * Renown offers it (kept) when the last kind it asks for is still missing and nothing kinder is at hand. Anyone may give.
 */
export const ALMS_V = 47, ALMS_COIN = 15;
function alms(c: GameContext): Line[] {
  if (c.version < ALMS_V) return [{ t: 'text', s: 'There is nobody here to give to.' }];
  const rm = c.world.room(...c.pos());
  if (!rm.settlement?.square) return [{ t: 'text', s: 'Alms are given in a town square, where the poor gather.' }];
  const p = c.player as { almsOn?: number };
  if (p.almsOn === today(c)) return [{ t: 'text', s: 'You gave alms here today already; the poor of the town thank you still.' }];
  const cur = localCurrency(c);
  if (!pay(c, playerAccount(c.player.id), 'sink:largesse', ALMS_COIN, cur, 'alms ' + rm.key + ' ' + today(c))) return [{ t: 'text', s: 'Alms of ' + money(ALMS_COIN, cur) + ' are more than you have.' }];
  p.almsOn = today(c);
  c.player.turn += 1;
  recordDeed(c, 'give', 'the poor of ' + rm.settlement.name, undefined, 'alms');
  return [{ t: 'event', s: phraseFill(c, 'alms.given', { coin: money(ALMS_COIN, cur), town: rm.settlement.name }) }];
}
function almsOffer(c: GameContext): Offer | null {
  if (c.version < ALMS_V || aimOf(c) !== 'renown' || me(c).reached?.renown !== undefined) return null;
  const rm = c.world.room(...c.pos());
  if (!rm.settlement?.square || (c.player as { almsOn?: number }).almsOn === today(c)) return null;
  const { steps } = stepsFor(c.version).renown, m = me(c).marks.renown ?? {};
  // only for the last step, and only while no song of alms is to come
  if (steps.filter((x) => m[x.id] === undefined).length !== 1 || myDeeds(c).some((d) => kindOf(c, d) === 'alms')) return null;
  if (worthIn(c, playerAccount(c.player.id), localCurrency(c)) < ALMS_COIN * 2) return null;
  return { cmd: 'give alms', keep: true, say: phraseFill(c, 'alms.offer', { coin: money(ALMS_COIN, localCurrency(c)), town: rm.settlement.name }) + ' You could try: give alms.' };
}
readyHooks.push((c) => almsOffer(c));

/**
 * Version 47 (round 26, #222): the costly last choices of lineage, skill and wealth, each a world action anyone may take,
 * offered (kept) only when its destiny's last step is the one left.
 * - Lineage: `apprentice <child>` at home sends a child not yet grown away to learn a trade, for FOSTER_COIN; they come
 *   home grown (`early` on the child, read by the household tick), and the childhood is given up.
 * - Skill: `study under the master` with a teacher of the trade, once per skill, for MASTERCLASS_COIN: practice enough
 *   for the next level.
 * - Wealth: `venture` with a shopkeeper at work, once at a time: VENTURE_COIN goes into a caravan, and VENTURE_DAYS
 *   later it comes back as VENTURE_BACK, or is lost (a draw on the `venture` stream by player and day, VENTURE_ODDS).
 */
export const COSTLY_V = 47, FOSTER_COIN = 40, MASTERCLASS_COIN = 60, VENTURE_COIN = 30, VENTURE_BACK = 70, VENTURE_DAYS = 2, VENTURE_ODDS = 0.7;
const lastStep0 = (c: GameContext, id: DestinyId) => {
  if (aimOf(c) !== id || me(c).reached?.[id] !== undefined) return false;
  const m = me(c).marks[id] ?? {};
  return stepsFor(c.version)[id].steps.filter((x) => m[x.id] === undefined).length === 1;
};
const purse = (c: GameContext) => worthIn(c, playerAccount(c.player.id), localCurrency(c));
const say1 = (s: string): Line[] => [{ t: 'text', s }];
/** Version 51 (bugs33, #7): a child is sent away to learn a trade only from APPRENTICE_AGE days old (a newborn was offered
 * for an apprenticeship as the top tap the turn it was born). */
export const APPRENTICE_AGE_V = 51, APPRENTICE_AGE = 3;
const oldEnough = (c: GameContext, k: { born: number }) => c.version < APPRENTICE_AGE_V || today(c) - k.born >= APPRENTICE_AGE;
function apprentice(c: GameContext, i: Intent): Line[] {
  if (c.version < COSTLY_V) return say1('There is nobody here to take an apprentice.');
  const h = (c.player as { household?: Household }).household;
  const home = (h?.children ?? []).filter((k) => !k.grown && !(k as { early?: number }).early);
  const kids = home.filter((k) => oldEnough(c, k));
  if (!kids.length && home.length) return say1(phraseFill(c, 'costly.apprentice.young', { child: home.sort((a, b) => a.born - b.born)[0]!.name }));
  if (!kids.length) return say1('You have no child still at home to send away to learn a trade.');
  if (!h?.spouse || !atHome(c)) return say1('A child is sent off from home, with the one you married there to see them go.');
  const w = i.text.toLowerCase(), k = kids.find((x) => w.includes(x.name.toLowerCase())) ?? kids.sort((a, b) => a.born - b.born)[0]!;
  const cur = localCurrency(c);
  if (!pay(c, playerAccount(c.player.id), 'sink:apprentice', FOSTER_COIN, cur, 'apprentice ' + k.name + ' ' + today(c))) return say1('Sending ' + k.name + ' to learn a trade costs ' + money(FOSTER_COIN, cur) + ', and you haven\'t got it.');
  (k as { early?: number }).early = today(c);
  c.player.turn += 1;
  return [{ t: 'event', s: phraseFill(c, 'costly.apprentice', { child: k.name, spouse: h.spouse.name, coin: money(FOSTER_COIN, cur) }) }];
}
function masterclass(c: GameContext): Line[] {
  if (c.version < COSTLY_V) return say1('There is nobody here to teach you.');
  const a = c.actorHere(), aim = tradeAim(c);
  if (!a || !aim) return say1('A master of your trade would have to be here to teach you.');
  const [sk] = aim, roles = teaches(c, a);
  if (!roles.some((R) => R.skills?.[sk] !== undefined)) return say1(a.name + ' does not teach ' + skillWord(c, sk) + '.');
  const p = c.player as { mastered?: string[] };
  if ((p.mastered ?? []).includes(sk)) return say1(a.name + ' has taught you all a master can in one season of ' + skillWord(c, sk) + '.');
  const cur = localCurrency(c, a.genre);
  if (!pay(c, playerAccount(c.player.id), actorAccount(a.id), MASTERCLASS_COIN, cur, 'masterclass ' + sk)) return say1(a.name + ' asks ' + money(MASTERCLASS_COIN, cur) + ' to take you on for a season, and you haven\'t got it.');
  const before = skillLevel(c.registry, c.player, sk);
  for (let n = 0; n < 400 && skillLevel(c.registry, c.player, sk) === before; n++) practise(c.registry, c.player, sk, 1);
  (p.mastered ??= []).push(sk);
  c.player.turn += 4;
  return [{ t: 'event', s: phraseFill(c, 'costly.master', { who: firstName(a), skill: skillWord(c, sk), level: String(skillLevel(c.registry, c.player, sk)), coin: money(MASTERCLASS_COIN, cur) }) }];
}
interface Venture { day: number; cur: string; who: string }
function venture(c: GameContext): Line[] {
  if (c.version < COSTLY_V) return say1('Nobody here is sending out a caravan.');
  const a = c.actorHere(), p = c.player as { venture?: Venture };
  if (!a || !shopOf(c, a) || !canTrade(c, a)) return say1('A trader at work could take your coin into a caravan; there is none here.');
  if (p.venture) return say1('Your coin is out with a caravan already; it comes back, or doesn\'t, before you send more.');
  const cur = localCurrency(c, a.genre);
  if (!pay(c, playerAccount(c.player.id), 'sink:venture', VENTURE_COIN, cur, 'venture ' + today(c))) return say1('A share in the caravan is ' + money(VENTURE_COIN, cur) + ', and you haven\'t got it.');
  p.venture = { day: today(c), cur, who: firstName(a) };
  c.player.turn += 1;
  return [{ t: 'event', s: phraseFill(c, 'costly.venture', { who: firstName(a), coin: money(VENTURE_COIN, cur), days: String(VENTURE_DAYS) }) }];
}
/** A venture comes home, or is lost: a pure draw by player and the day it went out, paid once by key. */
function ventureHome(c: GameContext): Line[] {
  const p = c.player as { venture?: Venture }, v = p.venture;
  if (c.version < COSTLY_V || !v || today(c) < v.day + VENTURE_DAYS) return [];
  delete p.venture;
  const why = 'venture ' + c.player.id + ' ' + v.day;
  if (draw(c.world.S, 'venture', c.player.id, 'day:' + v.day) >= VENTURE_ODDS) return [{ t: 'event', s: phraseFill(c, 'costly.venture.lost', { who: v.who }) }];
  if (c.store.paidOnce('faucet:venture', playerAccount(c.player.id), why)) return [];
  pay(c, 'faucet:venture', playerAccount(c.player.id), VENTURE_BACK, v.cur, why, 'world');
  return [{ t: 'event', s: phraseFill(c, 'costly.venture.back', { who: v.who, coin: money(VENTURE_BACK, v.cur) }) }];
}
/** Whether the player stands at their own home (where the one they married lives). */
function atHome(c: GameContext): boolean {
  const sp = (c.player as { household?: Household }).household?.spouse;
  return !!sp && sp.at === c.key();
}
readyHooks.push((c) => costly(c, false));
function costly(c: GameContext, early: boolean): Offer | null {
  if (c.version < COSTLY_V) return null;
  const lastStep = (c: GameContext, id: DestinyId) => early ? aimOf(c) === id && me(c).reached?.[id] === undefined : lastStep0(c, id);
  if (lastStep(c, 'lineage') && atHome(c) && purse(c) >= FOSTER_COIN + 20) {
    const k = ((c.player as { household?: Household }).household?.children ?? []).filter((x) => !x.grown && !(x as { early?: number }).early && oldEnough(c, x)).sort((a, b) => a.born - b.born)[0];
    if (k) return { cmd: 'apprentice ' + k.name.toLowerCase(), keep: true, say: phraseFill(c, 'costly.apprentice.offer', { child: k.name, coin: money(FOSTER_COIN, localCurrency(c)) }) + ' You could try: apprentice ' + k.name.toLowerCase() + '.' };
  }
  if (lastStep(c, 'skill') && purse(c) >= MASTERCLASS_COIN + 20) {
    const a = c.actorHere(), aim = tradeAim(c);
    if (a && aim && teaches(c, a).some((R) => R.skills?.[aim[0]] !== undefined) && !((c.player as { mastered?: string[] }).mastered ?? []).includes(aim[0])) {
      return { cmd: 'study under the master', keep: true, say: phraseFill(c, 'costly.master.offer', { who: firstName(a), skill: skillWord(c, aim[0]), coin: money(MASTERCLASS_COIN, localCurrency(c)) }) + ' You could try: study under the master.' };
    }
  }
  if (lastStep(c, 'wealth') && !(c.player as { venture?: Venture }).venture && purse(c) >= VENTURE_COIN + 20) {
    const a = c.actorHere();
    if (a && shopOf(c, a) && canTrade(c, a)) return { cmd: 'venture', keep: true, note: 'it costs ' + VENTURE_COIN, say: phraseFill(c, 'costly.venture.offer', { who: firstName(a), coin: money(VENTURE_COIN, localCurrency(c)), back: money(VENTURE_BACK, localCurrency(c)) }) + ' You could try: venture.' };
  }
  return null;
}

/** Version 47 (round 26, #225): rank changes what can be done. Someone of rank in a realm is asked, once a day in its
 * towns, to settle a quarrel between two townsfolk; judging is a need met (the `judge` form of finish-need), so it is
 * service to the realm and a deed people tell of. The quarrel and who is in it are drawn on the `polity` stream by town
 * and day, the same for anyone. Nothing about creatures or fights is read. */
export const JUDGE_V = 47, CASES = 4;
/** The content round, step 5 (Joseph: judging cases about ten times over): forty cases, each with a verdict of its own for
 * either side (`judge.case.<n>.for.a` and `.b`). A new case needs all three lines. */
export const CASES_V = 51, CASES_51 = 40;
/** Version 47 (round 18, #154): a court summons only when the court itself would raise the player. */
export const COURT_TRUE_V = 47;
interface Dispute { realm: string; title: string; realmName: string; a: Actor; b: Actor; n: number }
const phraseFill = (c: GameContext, id: string, fill: Record<string, string>) => Object.entries(fill).reduce((t, [k, v]) => t.split('{' + k + '}').join(v), c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? '');
/** Round 33: judging one's own spouse costs their regard (KIN_JUDGE), or the town's when they win. */
export const KIN_JUDGE_V = 51, KIN_JUDGE = 6;
/** Round 33: no offer to propose to a ruler's heir while married. */
export const WED_ONCE_V = 51;
function disputeFolk(c: GameContext): Actor[] {
  const [x, y] = c.pos(), st = c.world.places.settlementAt(x, y)?.s;
  if (!st) return [];
  const reg = c.world.regionCoords(x, y).join(',');
  return st.cells.map((k) => k.split(',').map(Number) as [number, number]).filter(([cx, cy]) => c.world.regionCoords(cx, cy).join(',') === reg)
    .map(([cx, cy]) => c.world.room(cx, cy, 0).actor).filter((a): a is Actor => !!a?.person && (a.age ?? 18) >= 18);
}
function disputeHere(c: GameContext): Dispute | null {
  const [x, y, z] = c.pos();
  if (c.version < JUDGE_V || z !== 0 || c.phase() === 'night') return null;
  const st = c.world.places.settlementAt(x, y)?.s;
  if (!st) return null;
  const R = c.world.society.realmOf(...c.world.regionCoords(x, y)), H = R.v >= 5 ? honourOf(c, R) : undefined, rank = H ? rankIn(c, R) : 0;
  if (!H || rank < 1 || ((c.player as { judged?: Record<string, number> }).judged ?? {})[R.id] === today(c)) return null;
  const reg = c.world.regionCoords(x, y).join(',');
  const folk = st.cells.map((k) => k.split(',').map(Number) as [number, number]).filter(([cx, cy]) => c.world.regionCoords(cx, cy).join(',') === reg)
    .map(([cx, cy]) => c.world.room(cx, cy, 0).actor).filter((a): a is Actor => !!a?.person && (a.age ?? 18) >= 18);
  if (folk.length < 2) return null;
  const key = st.id + ':' + today(c), i = int(stream(c.world.S, 'polity', key, 'quarrel-a'), 0, folk.length - 1);
  let j = int(stream(c.world.S, 'polity', key, 'quarrel-b'), 0, folk.length - 2);
  if (j >= i) j++;
  // (the content round, step 5: forty cases, drawn on their own stream so the day's case is new)
  const n = c.version >= CASES_V ? int(stream(c.world.S, 'polity', key, 'quarrel51'), 0, CASES_51 - 1) : int(stream(c.world.S, 'polity', key, 'quarrel'), 0, CASES - 1);
  return { realm: R.id, realmName: R.name, title: H.ranks[rank - 1]!.title, a: folk[i]!, b: folk[j]!, n };
}
const firstName = (a: Actor) => cap(a.name.split(/[ ,]/)[0]!);
function judge(c: GameContext, i: Intent): Line[] {
  const d = disputeHere(c);
  if (!d) {
    const [x, y] = c.pos(), R = c.world.society.realmOf(...c.world.regionCoords(x, y));
    if (c.version >= JUDGE_V && ((c.player as { judged?: Record<string, number> }).judged ?? {})[R.id] === today(c)) return say(phraseFill(c, 'judge.again', { realm: R.name }));
    return say(phraseFill(c, 'judge.none', {}));
  }
  const A = firstName(d.a), B = firstName(d.b), w = i.text.toLowerCase();
  const pick = w.includes(A.toLowerCase()) ? 'a' : w.includes(B.toLowerCase()) ? 'b' : null;
  if (!pick) return [{ t: 'text', s: phraseFill(c, 'judge.case.' + d.n, { a: A, b: B }) }, { t: 'suggest', s: 'You could try: judge for ' + A.toLowerCase() + ', or judge for ' + B.toLowerCase() + '.', opts: ['judge for ' + A.toLowerCase(), 'judge for ' + B.toLowerCase()] }];
  const win = pick === 'a' ? d.a : d.b, lose = pick === 'a' ? d.b : d.a;
  ((c.player as { judged?: Record<string, number> }).judged ??= {})[d.realm] = today(c);
  like(c, win.id, 5); like(c, lose.id, -2);
  recordDeed(c, 'finish-need', firstName(win), undefined, 'judge');
  c.player.turn += 1;
  // (round 33, consequences that land: judging your own spouse is no stranger's case. Against them, they feel it at home;
  // for them, the town sees a judge who favours their own)
  const sp = c.version >= KIN_JUDGE_V ? (c.player as { household?: Household }).household?.spouse : undefined;
  const kin: Line[] = [];
  if (sp && lose.id === sp.actor) { like(c, sp.actor, -KIN_JUDGE); ((c.player as { household?: Household & { slight?: number } }).household!).slight = today(c); kin.push({ t: 'dim', s: phraseFill(c, 'judge.spouse.lose', { spouse: firstName(lose) }) }); }
  if (sp && win.id === sp.actor) { for (const a of disputeFolk(c)) if (a.id !== win.id) like(c, a.id, -1); kin.push({ t: 'dim', s: phraseFill(c, 'judge.spouse.win', { spouse: firstName(win) }) }); }
  const verdict = c.version >= CASES_V && c.registry.get('phrases', 'judge.case.' + d.n + '.for.' + pick) ? phraseFill(c, 'judge.case.' + d.n + '.for.' + pick, { a: A, b: B }) : phraseFill(c, 'judge.done', { win: firstName(win), lose: firstName(lose) });
  return [{ t: 'event', s: verdict }, ...kin, ...journalAdd(c, 'judge', 'Settled a quarrel in ' + d.realmName + '.')];
}
/** The offer to settle today's quarrel, for anyone of rank in a town of their realm. */
function judgeOffer(c: GameContext): Offer | null {
  const d = disputeHere(c);
  return d ? { cmd: 'judge', keep: true, say: phraseFill(c, 'judge.offer', { title: d.title, realm: d.realmName, a: firstName(d.a), b: firstName(d.b) }) + ' You could try: judge.' } : null;
}
readyHooks.push((c) => judgeOffer(c));

/** What a destiny offers toward its next step now (for tests). */
export const offerFor = (c: GameContext, id: DestinyId) => OFFERS[id](c);
/** Version 51 (acts): the costly last choices, offered by the act they belong to (systems/acts.ts). */
export const costlyOffer = (c: GameContext) => costly(c, true);

export const destinySystem: System = {
  id: 'destiny',
  description: 'Destinies: what a player has set their heart on, and the next step toward it (generator v35).',
  actions: { destiny, judge, alms: (c) => alms(c), apprentice, masterclass: (c) => masterclass(c), venture: (c) => venture(c) },
  tick: (c) => (on(c) ? [...check(c), ...(c.version >= COURT_V ? courtProgress(c) : []), ...(c.version >= BEATS_V ? beat(c) : []), ...(c.version >= SETBACK_V ? setbacks(c) : []), ...ventureHome(c), ...noteStable(c)] : []),
};
