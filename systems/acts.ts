/**
 * Destinies as acts (generator v51, docs/tap-curator.md, layer 3).
 *
 * A destiny's steps stay what they are: the `destiny` command, its marks, milestones and rounds still count them. What
 * changes is the time between them. Each destiny becomes a campaign of three or four acts, each with a goal the player
 * can see counting up, a set piece when it opens (drawn from the home circuit: its court, a workshop, the family, the
 * rival), a setback once in it (a word of the rival's doing, never a fight), a costly choice (the dear quicker ways that
 * already exist: pledge, masterclass, venture, alms), and an offer of its own that the curator ranks first after danger.
 * When an act ends the next one opens at once, so a milestone is never followed by nothing.
 *
 * Every act is reachable by manual play: acts only order what is offered and say how far the player has come. The one
 * new world action, `canvass` (power's campaign), is open to anyone who has put their name forward, chosen or not, and
 * counts in the stand itself, so the choosing stays a pure function of the props.
 *
 * After a destiny is fulfilled the player chooses the next road from two taps (`destiny <name>`): the only place the
 * destiny verb is offered as a tap.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { nextHooks, readyHooks, poolHooks, offerToward, type Offer, PARITY_V, lastVerb } from '../engine/next.js';
import { cap, fill, list } from '../engine/text.js';
import { worldDay } from '../engine/calendar.js';
import { localCurrency, playerAccount, worthIn } from '../engine/economy.js';
import { skillLevel } from '../engine/body.js';
import { like } from '../engine/opinion.js';
import type { Actor } from '../engine/world.js';
import { personNow } from '../engine/generations.js';
import { aimOf, costlyOffer, destinyState, DESTINIES, offerFor, stepsFor, sungActs, type DestinyId } from './destiny.js';
import { circuitOf, inCircuit, type Circuit, type CircuitTown } from './circuit.js';
import { leanOf, LEAN_V } from './cast.js';
import { HOUSE_PRICE } from './society.js';
import { rulerNow } from './throne.js';
import { honourOf, rankIn, serviceIn, STAND_RANK } from './honours.js';
import { soonerHooks, type Household } from './household.js';
import { climbed, owedHooks } from './quests.js';
import { beset } from './survival.js';
import { actHook, lets, storyOf, storyOn } from '../engine/story.js';

export const ACTS_V = 51;
/** Turns in an act before its setback is told; turns between two words of how far the act has come. */
export const SETBACK_TURNS = 120, GOAL_TURNS = 60, GOAL_GAP = 15;
/** The storyteller (Part 4): turns into an act before its setback may come. */
export const RISE_TURNS = 40;
/** The storyteller (Part 4): an act has its climax only after this many rising beats in it; one over before its trouble
 * built has none (its step's own scene stands). */
export const CLIMB_RISES = 2;
const risesIn = (c: GameContext, act: string) => (storyOf(c)?.log ?? []).filter((e) => e[4] === act && e[2] === 'build').length;
/** Towns canvassed for one choosing, at most (each adds a point to the stand, as a pledge does). */
export const CANVASS_MAX = 4, CANVASS_TURNS = 3;
/** Nights slept at home bring a child sooner, by a day each, up to this many (systems/household.ts). */
export const NIGHTS_MOST = 3;

interface ActState { d: DestinyId; i: number; at: number; n?: number; said?: number; setback?: number; extra?: number; road?: number }
interface Goal { n: number; of: number; what: string }
interface Act {
  id: string;
  /** The act is over (the next one opens). */
  done: (c: GameContext) => boolean;
  /** How far the act has come. */
  goal?: (c: GameContext, st: ActState) => Goal | null;
  /** What to do now in this act, before the destiny's own offers. Reads only. */
  offer?: (c: GameContext, st: ActState) => Offer | null;
  /** The setback makes the act ask for one more (power's campaign: the rival's speeches). */
  more?: boolean;
}

const on = (c: GameContext) => c.version >= ACTS_V;
const today = (c: GameContext) => Math.floor(worldDay(c.clock.now()));
const marked = (c: GameContext, d: DestinyId, step: string) => destinyState(c).marks[d]?.[step] !== undefined;
const phraseOf = (c: GameContext, id: string, f: Record<string, string> = {}) => fill(c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? '', f);
const has = (c: GameContext, id: string) => !!c.registry.get('phrases', id);
const purse = (c: GameContext) => worthIn(c, playerAccount(c.player.id), localCurrency(c));
const actorOf = (c: GameContext, id: string | undefined): Actor | undefined => {
  if (!id) return undefined;
  const [x, y] = id.slice('actor@'.length).split(',').map(Number) as [number, number];
  const a = c.world.room(x, y, 0).actor;
  return a?.id === id ? a : undefined;
};
const nameOf = (c: GameContext, a: Actor | undefined) => (a ? (c.version >= 6 ? personNow(c, a).name : a.name).split(/[ ,]/)[0]! : 'someone');
const dist = (ax: number, ay: number, bx: number, by: number) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

// ------------------------------------------------------------------ power's campaign: canvassing

type Stand = { day: number; score: number; title: string; pledged?: number; canvassed?: string[] };
interface Stood { realm: string; k: number }
const stoodOf = (c: GameContext) => (c.player as { stood?: Stood }).stood;
/** The stand still to be counted, wherever the player is. */
function standing(c: GameContext): { R: ReturnType<GameContext['world']['society']['realmAt']>; k: number; key: string; st: Stand } | null {
  const s = stoodOf(c);
  if (!s) return null;
  const [bx, by] = s.realm.split(',').map(Number) as [number, number];
  const R = c.world.society.realmAt(bx, by);
  const key = 'stand:' + s.k + ':' + c.player.id, st = c.store.prop('throne:' + R.id, key) as Stand | undefined;
  return st && today(c) < c.chronicle.electionDay(R, s.k) ? { R, k: s.k, key, st } : null;
}
/** Towns of the home country in the realm the player stands for, but its court's own town. */
function campaignTowns(c: GameContext, C: Circuit, realm: string): CircuitTown[] {
  return C.towns.filter((t) => {
    const [rx, ry] = c.world.regionCoords(t.x, t.y), R = c.world.society.realmOf(rx, ry);
    return R.id === realm && !(R.seat[0] === rx && R.seat[1] === ry);
  });
}
function canvass(c: GameContext): Line[] {
  if (!on(c)) return [{ t: 'text', s: 'There is nobody here to hear you.' }];
  const [x, y, z] = c.pos(), rm = c.world.room(x, y, z);
  if (z !== 0 || !rm.settlement?.square) return [{ t: 'text', s: phraseOf(c, 'canvass.square') }];
  const h = standing(c);
  if (!h) return [{ t: 'text', s: phraseOf(c, 'canvass.none') }];
  const town = c.world.places.settlementAt(x, y)!.s;
  if (c.world.society.realmOf(...c.world.regionCoords(x, y)).id !== h.R.id) return [{ t: 'text', s: phraseOf(c, 'canvass.realm', { realm: h.R.name }) }];
  const done = h.st.canvassed ?? [];
  if (done.includes(town.id)) return [{ t: 'text', s: phraseOf(c, 'canvass.again', { town: town.name }) }];
  if (done.length >= CANVASS_MAX) return [{ t: 'text', s: phraseOf(c, 'canvass.enough') }];
  // (round 33, consequences that land: a town that thinks well of you brings two to the count, one that is cool none)
  const C0 = circuitOf(c), band = c.version >= LEAN_V && C0 ? leanOf(c, C0, town.id).band : 'mixed';
  const pts = band === 'warm' ? 2 : band === 'cool' ? 0 : 1;
  c.record({ op: 'set', id: 'throne:' + h.R.id, prop: h.key, value: { ...h.st, score: h.st.score + pts, canvassed: [...done, town.id] } satisfies Stand });
  c.player.turn += CANVASS_TURNS;
  const a = c.actorHere();
  if (a?.person) like(c, a.id, 2);
  const left = CANVASS_MAX - done.length - 1;
  return [{ t: 'event', s: phraseOf(c, 'canvass.done', { town: town.name, realm: h.R.name }) }, ...(band !== 'mixed' ? [{ t: 'dim' as const, s: phraseOf(c, 'canvass.' + band, { town: town.name }) }] : []), { t: 'dim', s: phraseOf(c, left ? 'canvass.left' : 'canvass.full', { n: String(left) }) }];
}
function canvassOffer(c: GameContext): Offer | null {
  const C = circuitOf(c), h = standing(c);
  if (!C || !h || (h.st.canvassed ?? []).length >= CANVASS_MAX) return null;
  const [x, y, z] = c.pos();
  if (z !== 0 || c.lightHere() === 'dark') return null;
  const towns = campaignTowns(c, C, h.R.id).filter((t) => !(h.st.canvassed ?? []).includes(t.id));
  const rm = c.world.room(x, y, 0), here = c.world.places.settlementAt(x, y)?.s;
  if (here && rm.settlement?.square && towns.some((t) => t.id === here.id)) return { cmd: 'canvass', keep: true, say: phraseOf(c, 'canvass.offer', { town: here.name }) + ' You could try: canvass.' };
  const t = towns.sort((a, b) => dist(x, y, a.x, a.y) - dist(x, y, b.x, b.y))[0];
  if (!t) return null;
  const why = phraseOf(c, 'canvass.toward', { town: t.name, realm: h.R.name });
  if (here?.id === t.id) return offerToward(c, { id: t.id, name: t.name, x: t.x, y: t.y, type: 'settlement' }, why);
  const cmd = 'travel to ' + t.name.toLowerCase();
  return c.parser.parse(cmd).some((p) => !('error' in p) && p.verb === 'travel') ? { cmd, about: 'act:' + t.id, to: t.name, say: why + ' You could try: ' + cmd + '.' } : null;
}

// ------------------------------------------------------------------ lineage's household: nights at home

const household = (c: GameContext) => (c.player as { household?: Household & { nights?: number[] } }).household;
/** The town the spouse lives in (version 51: home for lineage's household is theirs, not the circuit's first town). */
function spouseTown(c: GameContext): string | undefined {
  const s = household(c)?.spouse;
  if (!s) return undefined;
  const [x, y] = s.at.split(',').map(Number) as [number, number];
  return c.world.places.settlementAt(x, y)?.s.name;
}
const evening = (c: GameContext) => c.phase() === 'night' || c.phase() === 'dusk';
/** At dusk or night, married, with the child still to come and tonight not yet counted: the way home, and sleep there. */
function nightHome(c: GameContext): Offer | null {
  const h = household(c), s = h?.spouse;
  if (!s || (h.children ?? []).length || !evening(c) || (h.nights ?? []).length >= NIGHTS_MOST) return null;
  if ((h.nights ?? []).includes(today(c))) return null;
  const who = s.name.split(/[ ,]/)[0]!;
  // (check 51f: sleep is offered at home only to someone tired enough to sleep)
  if (c.key() === s.at) return c.version >= SLEPT_V && (c.player.body?.fatigue ?? 0) < SLEEP_TIRED ? null : { cmd: 'sleep', keep: true, say: phraseOf(c, 'act.lineage.night', { spouse: who }) + ' You could try: sleep.' };
  const [x, y] = s.at.split(',').map(Number) as [number, number], [, , pz] = c.pos();
  if (pz !== 0) return null;
  const why = phraseOf(c, 'act.lineage.home', { spouse: who });
  const cmd = 'travel to home';
  if (dist(x, y, c.pos()[0], c.pos()[1]) <= 24 && c.parser.parse(cmd).some((p) => !('error' in p) && p.verb === 'travel')) return { cmd, about: 'home', to: 'home', keep: true, say: why + ' You could try: ' + cmd + '.' };
  // (further off: the spouse's town as a journey if it can be walked to, else the way toward it)
  const o = offerToward(c, { id: 'home', name: spouseTown(c) ?? 'home', x, y, type: 'home' }, why);
  return o ? { ...o, keep: true } : null;
}
/** Nights slept at home bring a child sooner (systems/household.ts reads `nights`). */
export function nightsHome(c: GameContext): number { return on(c) ? Math.min(NIGHTS_MOST, (household(c)?.nights ?? []).length) : 0; }
soonerHooks.push((c) => nightsHome(c));

// ------------------------------------------------------------------ the acts

const level = (c: GameContext, skill: string) => skillLevel(c.registry, c.player, skill);
const keptSkill = (c: GameContext) => { const t = (c.player as { trades?: Record<string, number> }).trades ?? {}; return Object.keys(t).sort((a, b) => (t[b] ?? 0) - (t[a] ?? 0))[0]; };
/** The realm the player climbs in: where their highest rank is, else the home country's. */
const homeRealm = (c: GameContext) => {
  const k = climbed(c);
  if (k) { const [bx, by] = k.split(',').map(Number) as [number, number]; return c.world.society.realmAt(bx, by); }
  const C = circuitOf(c), t = C?.towns[0];
  return t ? c.world.society.realmOf(...c.world.regionCoords(t.x, t.y)) : undefined;
};

export const ACTS: Record<DestinyId, Act[]> = {
  power: [
    { id: 'name', done: (c) => marked(c, 'power', 'rank1'), goal: (c) => {
      const R = homeRealm(c), H = R && R.v >= 5 ? honourOf(c, R) : undefined, next = H?.ranks[0];
      return R && H && next ? { n: Math.min(next.service, Math.floor(serviceIn(c, R, H))), of: next.service, what: phraseOf(c, 'act.goal.service', { realm: R.name }) } : null;
    } },
    { id: 'rise', done: (c) => marked(c, 'power', 'forward'), goal: (c) => {
      const R = homeRealm(c);
      return R ? { n: Math.min(STAND_RANK, rankIn(c, R)), of: STAND_RANK, what: phraseOf(c, 'act.goal.ranks', { realm: R.name }) } : null;
    } },
    { id: 'campaign', more: true, done: (c) => marked(c, 'power', 'rule') || (!standing(c) && marked(c, 'power', 'forward') && !stoodOf(c)), goal: (c, st) => {
      const h = standing(c), C = circuitOf(c);
      if (!h || !C) return null;
      const of = Math.min(CANVASS_MAX, campaignTowns(c, C, h.R.id).length + (st.extra ?? 0));
      return of ? { n: Math.min(of, (h.st.canvassed ?? []).length), of, what: phraseOf(c, 'act.goal.towns', { realm: h.R.name, days: String(c.chronicle.electionDay(h.R, h.k) - today(c)) }) } : null;
    }, offer: (c) => canvassOffer(c) },
    { id: 'seat', done: () => false },
  ],
  skill: [
    { id: 'taken', done: (c) => marked(c, 'skill', 'apprentice'), goal: (c) => { const k = keptSkill(c); return k ? { n: Math.min(2, level(c, k)), of: 2, what: phraseOf(c, 'act.goal.skill', { skill: k }) } : null; } },
    { id: 'bench', done: (c) => marked(c, 'skill', 'journeyman'), goal: (c) => { const k = keptSkill(c); return k ? { n: Math.min(4, level(c, k)), of: 4, what: phraseOf(c, 'act.goal.skill', { skill: k }) } : null; } },
    { id: 'masterpiece', done: (c) => marked(c, 'skill', 'master'), goal: (c) => { const k = keptSkill(c); return k ? { n: Math.min(6, level(c, k)), of: 6, what: phraseOf(c, 'act.goal.skill', { skill: k }) } : null; }, offer: (c) => costlyOffer(c) },
  ],
  lineage: [
    { id: 'courtship', done: (c) => marked(c, 'lineage', 'married') },
    { id: 'household', done: (c) => marked(c, 'lineage', 'child'), goal: (c) => ({ n: nightsHome(c), of: NIGHTS_MOST, what: phraseOf(c, 'act.goal.nights') }), offer: (c) => nightHome(c) },
    { id: 'heir', done: (c) => marked(c, 'lineage', 'heir'), offer: (c) => costlyOffer(c) },
  ],
  wealth: [
    { id: 'roof', done: (c) => marked(c, 'wealth', 'home'), goal: (c) => ({ n: Math.min(HOUSE_PRICE, purse(c)), of: HOUSE_PRICE, what: phraseOf(c, 'act.goal.coin') }) },
    { id: 'road', done: (c) => marked(c, 'wealth', 'mount') },
    { id: 'fortune', done: (c) => marked(c, 'wealth', 'rich'), offer: (c) => costlyOffer(c) },
  ],
  renown: [
    { id: 'tale', done: (c) => marked(c, 'renown', 'song') },
    { id: 'abroad', done: (c) => marked(c, 'renown', 'four'), goal: (c) => ({ n: Math.min(4, sungActs(c)), of: 4, what: phraseOf(c, 'act.goal.deeds') }) },
    { id: 'name', done: (c) => marked(c, 'renown', 'six'), goal: (c) => ({ n: Math.min(6, sungActs(c)), of: 6, what: phraseOf(c, 'act.goal.deeds') }) },
  ],
  artistry: [
    { id: 'first', done: (c) => marked(c, 'artistry', 'fine') },
    { id: 'hand', done: (c) => marked(c, 'artistry', 'skill4'), goal: (c) => ({ n: Math.min(4, level(c, 'craft')), of: 4, what: phraseOf(c, 'act.goal.craft') }) },
    { id: 'masterwork', done: (c) => marked(c, 'artistry', 'masterwork') },
  ],
};

actHook((c) => actNow(c)?.act.id);

/** Version 51, phase 3: the act's set piece and setback are played as scenes (systems/scenes.ts), not told here. */
export const pieceHooks: ((c: GameContext) => boolean)[] = [];
const stateOf = (c: GameContext) => (c.player as { acts?: ActState }).acts;
/** The act the player is in now, for the destiny the game is offering steps toward. */
export function actNow(c: GameContext): { act: Act; st: ActState; d: DestinyId } | null {
  const st = stateOf(c);
  if (!on(c) || !st) return null;
  const act = ACTS[st.d]?.[st.i];
  return act ? { act, st, d: st.d } : null;
}

/** The words a set piece is told in: the home town, the rival, a town of the circuit, the court. */
export function pieceWords(c: GameContext, d: DestinyId): Record<string, string> {
  const C = circuitOf(c), home = C?.towns[0]?.name ?? 'home', other = C?.towns[1]?.name ?? home;
  const rival = nameOf(c, actorOf(c, C?.rival)), R = homeRealm(c);
  const wed = household(c)?.spouse?.name.split(/[ ,]/)[0] ?? '';
  // (lineage's household is at the spouse's: their town is home once married)
  if (d === 'lineage' && wed) { const st = spouseTown(c); if (st) return { home: st, town: other, rival, realm: R?.name ?? home, ruler: (R && cap(rulerNow(c, R).name ?? '')) || 'A regent', spouse: wed, destiny: d }; }
  return { home, town: other, rival, realm: R?.name ?? home, ruler: (R && cap(rulerNow(c, R).name ?? '')) || 'A regent', spouse: wed, destiny: d };
}

function tick(c: GameContext): Line[] {
  if (!on(c)) return [];
  const p = c.player as { acts?: ActState }, d = aimOf(c);
  if (!d) return [];
  const out: Line[] = [];
  const t = c.player.turn ?? 0, s = destinyState(c);
  // a fulfilled destiny: the next road is the player's to choose, from two taps, once
  if (s.id && s.reached?.[s.id] !== undefined && p.acts?.d === s.id && p.acts.road === undefined) {
    p.acts.road = t;
    const left = DESTINIES.filter((x) => s.reached?.[x] === undefined);
    const first = d !== s.id && left.includes(d) ? d : left[0];
    const two = first ? [first, ...left.filter((x) => x !== first)].slice(0, 2) : [];
    if (two.length) out.push({ t: 'suggest', s: phraseOf(c, 'act.road', { list: list(two.map((x) => cap(x) + ' (' + stepsFor(c.version)[x].goal + ')')) }), opts: two.map((x) => 'destiny ' + x) });
    return out;
  }
  if (!p.acts || p.acts.d !== d) p.acts = { d, i: -1, at: t };
  const st = p.acts, acts = ACTS[d];
  // the act now: the first not done (a new one opens at once when one ends)
  let i = acts.findIndex((a) => !a.done(c));
  if (i < 0) i = acts.length - 1;
  if (i !== st.i) {
    const opened = st.i >= 0 || t > 1;
    // (the storyteller, Part 4: an act just finished has its climax, played as a scene in a square of the home country)
    if (storyOn(c) && st.i >= 0 && i > st.i && acts[st.i] && risesIn(c, acts[st.i]!.id) >= CLIMB_RISES) { const q = (((c.player as { scenes?: { queue?: string[] } }).scenes ??= {}).queue ??= []); const k = 'climax:' + d + ':' + acts[st.i]!.id; if (!q.includes(k)) q.unshift(k); }
    Object.assign(st, { i, at: t, n: undefined, said: t, setback: undefined, extra: undefined });
    const act = acts[i]!, w = pieceWords(c, d);
    const title = phraseOf(c, 'act.' + d + '.' + act.id);
    if (opened && title) {
      out.push({ t: 'event', s: phraseOf(c, 'act.opens', { n: ['I', 'II', 'III', 'IV', 'V'][i]!, title }) });
      const piece = 'act.' + d + '.' + act.id + '.piece';
      if (has(c, piece) && !pieceHooks.some((h) => h(c))) out.push({ t: 'text', s: cap(phraseOf(c, piece, w)) });
    }
  }
  const act = acts[st.i]!;
  // how far the act has come: when it moves, and once in a while
  const g = act.goal?.(c, st) ?? null;
  // (a step up is told at most every GOAL_GAP turns, a long quiet once in a while; a step back is not told)
  const up = g && st.n !== undefined && g.n >= st.n + Math.max(1, Math.ceil(g.of / 10)) && t - (st.said ?? 0) >= GOAL_GAP;
  if (g && g.of > 0 && (up || t - (st.said ?? 0) >= GOAL_TURNS) && g.n < g.of) {
    const title = phraseOf(c, 'act.' + d + '.' + act.id);
    if (title) out.push({ t: 'dim', s: phraseOf(c, 'act.goal', { title, n: String(g.n), of: String(g.of), what: g.what }) });
    st.said = t;
  }
  if (g && (st.n === undefined || up || g.n < st.n)) st.n = g.n;
  // the setback: once in the act, a while into it, told in the rival's name; for the campaign, one more town to win
  // (the storyteller, Part 4: the setback comes as the act's trouble builds, when it lets a build beat come)
  if (st.setback === undefined && (storyOn(c) ? t - st.at >= RISE_TURNS && lets(c, 'build', 'setback', true) : t - st.at >= SETBACK_TURNS) && !act.done(c)) {
    const id = 'act.' + d + '.' + act.id + '.setback';
    if (has(c, id) && circuitOf(c)?.rival) {
      st.setback = t;
      if (act.more) st.extra = 1;
      if (!pieceHooks.some((h) => h(c))) out.push({ t: 'event', s: cap(phraseOf(c, id, pieceWords(c, d))) });
    }
  }
  // nights at home: a night slept under the family's roof is counted once a day
  const h = household(c);
  const atHome = !!h?.spouse && (c.key() === h.spouse.at || (c.version >= HOME_FIRST_V && c.pos()[2] === 0 && ((p, q) => Math.max(Math.abs(p[0]! - q[0]!), Math.abs(p[1]! - q[1]!)) <= 1)(c.pos(), h.spouse.at.split(',').map(Number))));
  if (c.version >= HOME_FIRST_V && h?.spouse && c.key() === h.spouse.at) (h as { homeSeen?: number }).homeSeen = c.player.turn ?? 0;
  // (check 51f: only a sleep that was slept: a refused one, not tired enough, counts no night)
  if (h?.spouse && atHome && (c.version >= PARITY_V ? lastVerb(c) === 'sleep' : /^sleep\b/.test((c.player.recent ?? []).slice(-1)[0] ?? '')) && !(c.version >= SLEPT_V && (c.player.turn ?? 0) - ((c.player.body as { slept?: number } | undefined)?.slept ?? -1e9) > 2)) {
    const n = (h.nights ??= []);
    if (!n.includes(today(c)) && n.length < NIGHTS_MOST) { n.push(today(c)); out.push({ t: 'dim', s: phraseOf(c, 'act.lineage.slept', { spouse: h.spouse.name.split(/[ ,]/)[0]! }) }); }
  }
  return out;
}

/** The act's own offer, before the destiny's (both are only offers: nothing here acts by itself). */
function actOffer(c: GameContext): Offer | null {
  const a = actNow(c);
  if (!a || aimOf(c) !== a.d) return null;
  const b = c.player.body;
  if (b && (b.thirst >= 50 || b.hunger >= 50)) return null;
  const o = a.act.offer?.(c, a.st) ?? null;
  return o && !(o.about === undefined && /^travel /.test(o.cmd) && !inCircuit(c, ...(c.pos().slice(0, 2) as [number, number]))) ? o : null;
}
nextHooks.unshift((c) => actOffer(c));
readyHooks.push((c) => { const a = actNow(c); return a && (a.d === 'power' && a.act.id === 'campaign') ? canvassOffer(c) : null; });
/** Check 51d: the night at home comes first, and a night slept a step from the door counts. */
export const HOME_FIRST_V = 51;
/** Check 51f: the night at home is offered, and counted, only for a sleep that is slept (survival.ts refuses one under
 * SLEEP_TIRED fatigue). */
export const SLEPT_V = 51, SLEEP_TIRED = 25;
export const homeTonight = (c: GameContext) => { const a = actNow(c); return !!a && a.d === 'lineage' && a.act.id === 'household' && aimOf(c) === 'lineage' && !beset(c) ? nightHome(c) : null; };
// (at home of an evening, the night there comes before a job's way: the job is said, not offered, as for money owed)
owedHooks.push((c) => homeTonight(c)?.cmd === 'sleep');
// (lineage's evening: going home and sleeping there is the act's lever, so it comes before a stranger or a stroll)
// (check 51d: before any other ready step, a commission or a want: the night at home is the first tap)
readyHooks.unshift((c) => (c.version >= HOME_FIRST_V ? homeTonight(c) : null));
readyHooks.push((c) => (c.version < HOME_FIRST_V ? homeTonight(c) : null));
poolHooks.push((c) => [actOffer(c)]);
// (the destiny's own offer, as a second option beside the act's)
poolHooks.push((c) => { const d = aimOf(c); return d && on(c) && destinyState(c).reached?.[d] === undefined ? [offerFor(c, d)] : []; });

export const actsSystem: System = {
  id: 'acts',
  description: 'Destinies as acts (version 51): goals that count up, set pieces from the home circuit, setbacks and the next road.',
  actions: { canvass: (c) => canvass(c) },
  tick,
};
/** For tests: how a power player's stand would be read. */
export const standingFor = (c: GameContext) => standing(c);
