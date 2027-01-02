/**
 * The core loop, items 1 and 5 (generator v51): a day with a shape, and a novelty budget.
 *
 * Late in a long run most turns went the same way: travel to a town of the home country, wait for someone to come or call
 * on someone, help with a want, travel on (round 34: 600 of every 1,000 late turns). Nobody chose the day; it happened.
 *
 * A day with a shape: once the game is well under way (a destiny fulfilled, or DAY_START turns in), each morning in the home
 * country the player is offered two or three things the day could hold, drawn from what the world already has: someone of
 * the cast with something waiting for them in a town, a day's work, a day in a town where people will come to you, a day
 * at home, a sight with something in it out past the home country, the delve the towns talk of. Picking one (`plan <word>`)
 * sets the day's way: it is the offer until the place is reached, and the visitors who would come to a wait elsewhere stay
 * away meanwhile (`holdHooks` in engine/next.ts), so the player goes. There, the place's own decision is the day's: the
 * scene at the door, the work, the visit, the climb. Done, the day says so; the evening says how the day went and what the
 * next could hold. An afternoon card comes when the morning's plan was done early.
 *
 * A novelty budget: the card's options are ordered by what the player has done and seen least lately (the kinds of plan
 * picked these last days, the places they lead to, and how many of the scenes lately were ones seen before); when the home
 * country has little new left, the way out past it comes first.
 *
 * Everything here is the player's own record (`player.dayPlan`, `player.days`): nothing about the world or anyone in it
 * changes, and the card only orders and names what the world already holds (Nemesis rules hold: no creature is read).
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import { placeHooks } from '../engine/game.js';
import { readyHooks, holdHooks, cardHooks, acceptable, foeHere, lastVerb, type Offer } from '../engine/next.js';
import { worldDay } from '../engine/calendar.js';
import { worldMinutes } from '../engine/clock.js';
import { cap, fill, list } from '../engine/text.js';
import { circuitOf, inCircuit, workInCircuit, waitHooks, type Circuit, type CircuitTown } from './circuit.js';
import { destinyState } from './destiny.js';
import { deepNow } from './delves.js';
import { scenesLog } from './scenes.js';
import { useAt } from '../engine/landmarks.js';

export const DAY_V = 51;
/** The turn days take a shape without a destiny fulfilled. */
export const DAY_START = 1500;
/** The hours a morning card may come (from DAY_FROM until DAY_UNTIL), and an afternoon one (from AFTERNOON). */
export const DAY_FROM = 6, AFTERNOON = 12, DAY_UNTIL = 16;
/** Times the way to the day's place is offered before the day lets it go. */
export const PLAN_PRESS = 10;
/** Cards a day at most (the morning's, then one each time a plan is done), and the turns between a plan done and the next card. */
export const CARDS = 3, CARD_GAP = 4;
/** Novelty: the days of plans weighed, the scenes looked back over, and the share seen before at which home is stale. */
export const DAYS_KEPT = 8, STALE_LOOK = 12, STALE_AT = 0.6;
/** A place stood in within this many turns counts as seen lately. */
export const LATELY = 400;
/** How far a sight past the home country may lie (regions, as a stroll looks). */
export const OUT_RAD = 2;

/** Round 41: a day at home walks to the spouse's town by its name; `travel to home` could name another home (the home
 * country's first town) and answer "You are already there" away from the spouse. */
export const HOME_TOWN_V = 51;
export type PlanKind = 'help' | 'work' | 'visit' | 'home' | 'explore' | 'delve' | 'holding' | 'expedition';
export interface Plan { kind: PlanKind; label: string; cmd: string; to: string; at: string; town?: string }
interface DayState { day: number; half: 0 | 1 | 2; doneTurn?: number; got?: string[]; missed?: string; plans: Plan[]; pick?: number; reached?: number; done?: boolean; lapsed?: boolean; press?: number; pressTurn?: number; evening?: boolean; card?: number }
interface Kept { kind: PlanKind; at: string; day: number; done: boolean }

const raw = (c: GameContext, id: string) => c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? '';
const phrase = (c: GameContext, id: string, f: Record<string, string> = {}) => fill(raw(c, id), f);
const today = (c: GameContext) => Math.floor(worldDay(c.clock.now()));
const hour = (c: GameContext) => Math.floor(worldMinutes(c.clock.now()) / 60) % 24;
const P = (c: GameContext) => c.player as { dayPlan?: DayState; days?: Kept[]; seen: Record<string, unknown>; trail?: string[] };
const turnNow = (c: GameContext) => c.player.turn ?? 0;

/** Days have a shape: from the first destiny fulfilled, or DAY_START turns in. */
export function dayOn(c: GameContext): boolean {
  if (c.version < DAY_V || c.player.ended) return false;
  return turnNow(c) >= DAY_START || Object.keys(destinyState(c).reached ?? {}).length > 0;
}
/** The day's plan, once picked and not yet done. */
export function dayPlan(c: GameContext): Readonly<Plan> | null {
  const s = P(c).dayPlan;
  if (!dayOn(c) || !s || s.day !== today(c) || s.pick === undefined || s.done || s.lapsed) return null;
  return s.plans[s.pick] ?? null;
}
const townAt = (c: GameContext, x: number, y: number) => c.world.places.settlementAt(x, y)?.s;
const hereIn = (c: GameContext, p: Plan) => { const [x, y, z] = c.pos(); return p.town ? z === 0 && townAt(c, x, y)?.id === p.town : c.key() === p.at; };

/** Of the scenes lately, the share whose setup was played before (the home country has little new left). */
export function staleness(c: GameContext): number {
  const lg = scenesLog(c);
  if (lg.length < STALE_LOOK) return 0;
  const key = (id: string) => id.replace(/:[^:]*\d[^:]*/g, '');
  const last = lg.slice(-STALE_LOOK);
  let seen = 0;
  last.forEach(([id], i) => { const k = key(id); if (lg.slice(0, lg.length - STALE_LOOK + i).some(([o]) => key(o) === k)) seen++; });
  return seen / STALE_LOOK;
}

/** What the day could hold, from what the world already has (reads only). */
function candidates(c: GameContext, C: Circuit): Plan[] {
  const out: Plan[] = [], [x, y] = c.pos(), here = townAt(c, x, y)?.id;
  const town = (t: CircuitTown) => ({ to: t.name, at: t.x + ',' + t.y + ',0', town: c.world.places.settlementAt(t.x, t.y)?.s.id ?? t.id, cmd: 'travel to ' + t.name.toLowerCase() });
  // someone of the cast with something waiting for the player in a town (a want at a new stage, a beat, word carried)
  for (const t of C.towns) {
    if (t.id === here) continue;
    const who = waitHooks.map((h) => h(c, t)).find((w) => !!w);
    if (who) { out.push({ kind: 'help', label: phrase(c, 'day.plan.help', { who: who.split(/[ ,]/)[0]!, town: t.name }), ...town(t) }); break; }
  }
  // a day's work
  const w = workInCircuit(c);
  if (w && w.town.id !== here) out.push({ kind: 'work', label: phrase(c, 'day.plan.work', { who: w.a.name.split(/[ ,]/)[0]!, town: w.town.name }), ...town(w.town) });
  // a day in a town not stood in longest, where people will come to you
  const v = C.towns.filter((t) => t.id !== here).sort((a, b) => (C.visits[a.id] ?? -1) - (C.visits[b.id] ?? -1))[0];
  if (v) out.push({ kind: 'visit', label: phrase(c, 'day.plan.visit', { town: v.name }), ...town(v) });
  // a day at home with the one you married, or in your own house
  const sp = (c.player as { household?: { spouse?: { at: string; name: string } } }).household?.spouse;
  if (sp) {
    const [sx, sy] = sp.at.split(',').map(Number) as [number, number], st = townAt(c, sx, sy);
    if (st && st.id !== here) out.push({ kind: 'home', label: phrase(c, 'day.plan.home', { who: sp.name.split(/[ ,]/)[0]!, town: st.name }), to: 'home', at: sp.at, town: st.id, cmd: c.version >= HOME_TOWN_V ? 'travel to ' + st.name.toLowerCase() : 'travel to home' });
  }
  // the delve the towns talk of
  const d = deepNow(c);
  if (d && !d.done && !d.back) out.push({ kind: 'delve', label: phrase(c, 'day.plan.delve', { place: d.name }), to: d.name, at: d.x + ',' + d.y + ',0', cmd: 'travel to ' + d.name.toLowerCase() });
  // a sight past the home country with something in it, not stood at lately
  const seen = P(c).seen;
  for (const e of c.world.places.near(x, y, OUT_RAD)) {
    if (e.type !== 'landmark' || !e.id.startsWith('lm:') || inCircuit(c, e.x, e.y) || seen[e.x + ',' + e.y + ',0'] || c.calendar.hazardAt(e.x, e.y, 0)) continue;
    const use = useAt(c, e.x, e.y);
    if (!use) continue;
    out.push({ kind: 'explore', label: phrase(c, 'day.plan.explore', { place: e.name, what: use.what }), to: e.name, at: e.x + ',' + e.y + ',0', cmd: 'travel to ' + e.name.toLowerCase() });
    break;
  }
  // (the core loop, items 3 and 4: a day on the player's holding, an expedition out past the home country)
  for (const h of dayHooks) { const p = h(c); if (p && p.town !== here) out.push(p); }
  return out;
}
/** The core loop, items 3 and 4: a plan another system offers for the day (it needs `day.plan.<kind>`, `day.here.<kind>`
 * and `day.done.<kind>` phrases). A hook must only read. */
export const dayHooks: ((c: GameContext) => Plan | null)[] = [];

/** The novelty budget: plans of a kind picked lately, and places stood in lately, come later; with home stale, the way out first. */
export function ordered<T extends { kind: string; at: string }>(c: GameContext, ps: T[]): T[] {
  const kept = P(c).days ?? [], trail = P(c).trail ?? [], stale = staleness(c) >= STALE_AT;
  const score = (p: T, i: number) => {
    let s = kept.filter((k) => k.kind === p.kind).length * 2 + kept.filter((k) => k.at === p.at).length * 2 + i * 0.1;
    if (trail.includes(p.at)) s += 1;
    if (stale && (p.kind === 'explore' || p.kind === 'delve')) s -= 10;
    return s;
  };
  return ps.map((p, i) => [p, score(p, i)] as const).sort((a, b) => a[1] - b[1]).map(([p]) => p);
}

function card(c: GameContext, half: 0 | 1 | 2): Line[] {
  const C = circuitOf(c);
  if (!C) return [];
  const ps = ordered(c, candidates(c, C).filter((p) => acceptable(c, { cmd: p.cmd }))).slice(0, 3);
  const was = P(c).dayPlan, same = was?.day === today(c);
  P(c).dayPlan = { day: today(c), half, plans: ps, card: turnNow(c), got: same ? was!.got : [], evening: same ? was!.evening : false };
  if (ps.length < 2) return [];
  const opts = ps.map((p) => 'plan ' + p.kind);
  const tn = townAt(c, ...(c.pos().slice(0, 2) as [number, number]))?.name;
  // (out of town the morning is said without one: "The afternoon is still young in ." three times in a run)
  const lead = phrase(c, (!half ? 'day.morning' : hour(c) >= AFTERNOON ? 'day.afternoon' : 'day.later') + (tn ? '' : '.out'), { town: tn ?? '' });
  return [{ t: 'event', s: lead }, { t: 'suggest', s: phrase(c, 'day.card', { plans: list(ps.map((p) => p.label + ' (plan ' + p.kind + ')')) }), opts }];
}

function keep(c: GameContext, p: Plan, done: boolean): void {
  const k = (P(c).days ??= []);
  k.push({ kind: p.kind, at: p.at, day: today(c), done });
  while (k.length > DAYS_KEPT) k.shift();
}

function tick(c: GameContext): Line[] {
  if (!dayOn(c)) return [];
  const s = P(c).dayPlan, [, , z] = c.pos(), ph = c.phase(), t = turnNow(c);
  const out: Line[] = [];
  // the day's plan: reached, done, or let go
  const p = dayPlan(c);
  if (p && s) {
    if (s.reached === undefined && hereIn(c, p)) {
      s.reached = t;
      out.push({ t: 'event', s: phrase(c, 'day.here.' + p.kind, { place: p.to }) });
    } else if (s.reached !== undefined && t > s.reached) {
      const v = lastVerb(c);
      const did = p.kind === 'help' || p.kind === 'visit' ? v === 'choose'
        : p.kind === 'work' ? v === 'work'
          : p.kind === 'home' ? ['choose', 'kin', 'along', 'sleep', 'rest', 'talk'].includes(v)
            : p.kind === 'delve' ? z < 0 : true;
      if (did) { s.done = true; s.doneTurn = t; (s.got ??= []).push(p.label); keep(c, p, true); out.push({ t: 'event', s: phrase(c, 'day.done.' + p.kind, { place: p.to }) }); }
    }
    if (!s.done && s.reached === undefined && (s.press ?? 0) >= PLAN_PRESS) { s.lapsed = true; s.doneTurn = t; keep(c, p, false); }
  }
  // the evening: how the day went, and what the next could hold
  if (s && s.day === today(c) && (s.pick !== undefined || s.got?.length) && !s.evening && (ph === 'dusk' || ph === 'night')) {
    s.evening = true;
    const q = s.pick !== undefined ? s.plans[s.pick] : undefined, C = circuitOf(c), got = s.got ?? [];
    const next = C && z === 0 ? ordered(c, candidates(c, C).filter((x) => x.at !== q?.at))[0] : undefined;
    // (said in a few ways, by the day, and what was picked last and not done said too: the same words closed every day)
    const left = q && !s.done && !got.includes(q.label) ? q.label : undefined, v = ['', '.2', '.3'][today(c) % 3]!;
    const said = got.length ? phrase(c, 'day.evening.done' + v, { plan: list(got) }) + (left ? ' ' + cap(phrase(c, 'day.evening.left', { plan: left })) : '')
      : q ? phrase(c, 'day.evening.not', { plan: q.label }) : '';
    if (said) out.push({ t: 'event', s: said + (next ? ' ' + phrase(c, 'day.tomorrow', { plan: next.label }) : '') });
  }
  return out;
}

/** A morning card (or an afternoon one once the morning's plan is done), in the home country, by day, above ground: asked
 * by the turn's offer only when no line of the turn puts a choice already (engine/next.ts `cardHooks`). */
function dayCard(c: GameContext): Line[] | null {
  if (!dayOn(c)) return null;
  const s = P(c).dayPlan, [x, y, z] = c.pos(), h = hour(c), ph = c.phase(), t = turnNow(c);
  if (z !== 0 || foeHere(c) || c.lightHere() === 'dark' || ph === 'dusk' || ph === 'night' || h < DAY_FROM || h >= DAY_UNTIL || !inCircuit(c, x, y)) return null;
  if (!s || s.day !== today(c)) return card(c, 0);
  // (once the day's plan is done, or let go, what is left of the day is offered too: up to CARDS a day)
  if (s.half < CARDS - 1 && (s.done || s.lapsed || (s.pick === undefined && s.card !== undefined && t - s.card > 2 && h >= AFTERNOON)) && t - (s.doneTurn ?? s.card ?? 0) >= CARD_GAP) return card(c, (s.half + 1) as 1 | 2);
  return null;
}
cardHooks.push(dayCard);

function plan(c: GameContext, i: Intent): Line[] {
  const s = P(c).dayPlan, word = (i.text ?? '').toLowerCase().trim().split(/\s+/)[0] ?? '';
  if (!dayOn(c) || !s || s.day !== today(c) || !s.plans.length) return [{ t: 'text', s: phrase(c, 'day.none') }];
  const k = s.plans.findIndex((p) => p.kind === word);
  if (k < 0) return [{ t: 'text', s: phrase(c, 'day.which', { plans: list(s.plans.map((p) => 'plan ' + p.kind)) }) }];
  if (s.pick === k && !s.done) return [{ t: 'text', s: phrase(c, 'day.already', { plan: s.plans[k]!.label }) }];
  s.pick = k; s.reached = undefined; s.done = false; s.lapsed = false; s.press = 0;
  const p = s.plans[k]!;
  const lines: Line[] = [{ t: 'event', s: phrase(c, 'day.pick', { plan: cap(p.label) }) }];
  if (hereIn(c, p)) { s.reached = turnNow(c); lines.push({ t: 'event', s: phrase(c, 'day.here.' + p.kind, { place: p.to }) }); }
  return lines;
}

// the day's way, until its place is reached: after danger and what the place itself offers (a scene, a fight), before
// the home country's calls (someone not seen today) and walks, which are what the day was given over from
readyHooks.unshift((c): Offer | null => {
  const p = dayPlan(c), s = P(c).dayPlan;
  if (!p || !s || s.reached !== undefined || foeHere(c) || c.pos()[2] !== 0 || c.phase() === 'night' || c.phase() === 'dusk' || hereIn(c, p)) return null;
  if (s.pressTurn !== turnNow(c)) { s.pressTurn = turnNow(c); s.press = (s.press ?? 0) + 1; }
  return { cmd: p.cmd, about: 'plan', to: p.to, keep: true, say: phrase(c, 'day.way', { plan: cap(p.label), cmd: p.cmd }) };
});
// while the day's place lies elsewhere, nobody comes to a wait here: the player goes
holdHooks.push((c, what) => {
  if (what !== 'visit') return false;
  const p = dayPlan(c), s = P(c).dayPlan;
  return !!p && !!s && s.reached === undefined && !hereIn(c, p);
});
// the day's place is somewhere a journey can name
placeHooks.push((c) => { const p = dayPlan(c); return p && p.to !== 'home' ? [{ name: p.to, at: p.at }] : []; });

export const daySystem: System = {
  id: 'day',
  description: 'A day with a shape (version 51): each morning in the home country, two or three things the day could hold, ordered by what is newest; the one picked is the day\'s way, and the evening says how it went.',
  actions: { plan: (c, i) => plan(c, i) },
  tick: (c) => tick(c),
};
