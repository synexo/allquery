/**
 * The home circuit (generator v51, docs/tap-curator.md, layer 2).
 *
 * The world stays vast. What a player who taps is led through is a small home country picked out of it at the start:
 * the start town and up to `CIRCUIT_TOWNS - 1` more settlements nearest it, within `CIRCUIT_REACH` rooms, read from the
 * places index as anyone's directions are; about a dozen of their people as a recurring cast (the regions' own cast
 * first, then townsfolk), and one rival among them. It is drawn once, on the player's own `curator` stream, and kept on
 * the player (`player.circuit`), so it never shifts. Nothing in the world changes: no delta, no person, no creature.
 *
 * What it changes is what is offered when nothing more pressing is on:
 * - work waiting with someone of the home country (the cast first) comes before a sight or a town not seen yet;
 * - then the circuit's towns in turn, the one not visited longest first;
 * - sights, towns and strangers outside it are not offered as filler (`insideHooks`); the way back is, when the player is
 *   outside it with nothing to do there;
 * - the circuit's towns are places to travel to from anywhere in it (`placeHooks`).
 *
 * A typed command reaches everything it reached before. The rival is a neighbour who wants the same thing the player
 * wants: nothing about them is ever about a fight (Nemesis rules 1 to 4).
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { awayNow, GUEST_V, placeHooks, timelessTurn } from '../engine/game.js';
import { acceptable, idleHooks, insideHooks, meetHooks, nextHooks, poolHooks, readyHooks, roamHooks, sightHooks, towardHooks, offerToward, type Offer, PARITY_V, lastVerb, led } from '../engine/next.js';
import { worldDay } from '../engine/calendar.js';
import { CURATE_V } from '../engine/curator.js';
import { draw } from '../engine/streams.js';
import { cap, compass, fill, list } from '../engine/text.js';
import { isIn } from '../engine/schedule.js';
import { personNow } from '../engine/generations.js';
import type { Actor } from '../engine/world.js';
import { anchorHooks, castOf, offeredNeed, takeableNeed } from './quests.js';

export const CIRCUIT_V = 51;
/** How far from home the circuit's towns may lie, and how many it has (home among them). */
export const CIRCUIT_REACH = 26, CIRCUIT_TOWNS = 6;
/** The cast's size, and how far past the outermost town the home country reaches. */
export const CAST_SIZE = 12, MARGIN = 8;
/** A town visited within this many turns isn't the next to go to. */
export const VISIT_AGAIN = 120;
/** With this many jobs in hand, the way to more work waits (the jobs' own ways lead). */
export const HANDS = 2;
/** A town of the circuit further than this from here isn't the next one to go to (a walk reaches it in one go). */
export const NEXT_REACH = 24;
/** Jobs that lead out of the home country are not tapped, but for one expedition at a time, once every EXPEDITION_GAP
 * turns after the first EXPEDITION_AFTER. */
export const EXPEDITION_AFTER = 300, EXPEDITION_GAP = 400;
/** Fun across 5,000 turns, change 2 (a world that moves on): every GROW_TURNS turns, up to GROW_MAX times, a town joined by
 * road to one of the home country joins it, a little further out each time (GROW_STEP rooms), with GROW_CAST of its people
 * among the cast. */
export const GROW_V = 51, GROW_TURNS = 600, GROW_MAX = 6, GROW_STEP = 6, GROW_CAST = 3;
/** Content round, step 2: the home country grows first toward a town of a genre it doesn't have. */
export const NEW_GENRE_V = 51;

export interface CircuitTown { id: string; name: string; x: number; y: number; /** Fun across 5,000 turns: the turn it joined, for a town that joined later. */ grown?: number }
export interface Circuit {
  home: string;
  towns: CircuitTown[];
  /** Actor ids: the recurring cast, and the rival among them. */
  cast: string[];
  rival?: string;
  /** The turn it was drawn, and the home country's bounds [x0, y0, x1, y1]. */
  turn: number;
  box: [number, number, number, number];
  /** The turn each town was last stood in. */
  visits: Record<string, number>;
  /** Whether the player has been told of it. */
  told?: boolean;
  /** The day each of the cast was last talked with. */
  met?: Record<string, number>;
  /** The turn the last expedition out of the home country began, and the job it was for. */
  expedition?: [number, string];
  /** The one of the cast with work the way is being shown to, and since when (kept till reached, so the way holds). */
  work?: [string, number];
}

const phrase = (c: GameContext, id: string, f: Record<string, string> = {}) => fill(c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? '', f);
const on = (c: GameContext) => c.version >= CIRCUIT_V;
/** The player's circuit, drawn the first time it is asked for (a pure draw, so drawing it early or again gives the same). */
export function circuitOf(c: GameContext): Circuit | undefined {
  if (!on(c)) return undefined;
  const p = c.player as { circuit?: Circuit };
  if (!p.circuit && c.player.pos && !timelessTurn()) { const C = drawCircuit(c); if (C) p.circuit = C; }
  return p.circuit;
}

/** The circuit if it has been drawn already (never draws it: for systems that only read it, such as scenes). */
export function circuitDrawn(c: GameContext): Circuit | undefined { return on(c) ? (c.player as { circuit?: Circuit }).circuit : undefined; }

/** Draws the circuit around the town the player stands in or nearest them (on the first turn it can). */
function drawCircuit(c: GameContext): Circuit | undefined {
  const [x, y, z] = c.pos();
  if (z !== 0) return undefined;
  const P = c.world.places;
  const here = P.settlementAt(x, y)?.s;
  const home = here ?? (() => { const e = P.near(x, y, 1).find((e) => e.type === 'settlement'); return e ? P.settlementAt(e.x, e.y)?.s : undefined; })();
  if (!home) return undefined;
  const towns: CircuitTown[] = [{ id: home.id, name: home.name, x: home.x, y: home.y }];
  // (only towns a road joins to one already in it, nearest first: a town across water or rock is no short ride)
  const joined = [home];
  const near = P.near(home.x, home.y, 2).filter((e) => e.type === 'settlement' && e.d > 0 && e.d <= CIRCUIT_REACH);
  for (let grew = true; grew && towns.length < CIRCUIT_TOWNS;) {
    grew = false;
    for (const e of near) {
      if (towns.length >= CIRCUIT_TOWNS) break;
      if (towns.some((t) => t.x === e.x && t.y === e.y)) continue;
      const s = P.settlementAt(e.x, e.y)?.s;
      if (!s || !c.world.room(s.x, s.y, 0).exists || !joined.some((j) => P.roadBetween(j, s) || P.roadBetween(s, j))) continue;
      towns.push({ id: s.id, name: s.name, x: s.x, y: s.y }); joined.push(s); grew = true;
    }
  }
  const xs = towns.map((t) => t.x), ys = towns.map((t) => t.y);
  const box: Circuit['box'] = [Math.min(...xs) - MARGIN, Math.min(...ys) - MARGIN, Math.max(...xs) + MARGIN, Math.max(...ys) + MARGIN];
  // the cast: townsfolk of the home country, the regions' own recurring cast among them first, a town at a time (only
  // people who live in its towns, so a journey to the town finds them)
  const S = c.world.S, pid = c.player.id;
  const regionCast = new Set(towns.flatMap((t) => castOf(c, ...c.world.regionCoords(t.x, t.y))));
  const order = (a: Actor) => (regionCast.has(a.id) ? 0 : 1) + draw(S, 'curator', pid, 'cast:' + a.id);
  const folk = towns.map((t) => (P.settlementAt(t.x, t.y)?.s.cells ?? []).map((k) => k.split(',').map(Number) as [number, number])
    .map(([cx, cy]) => c.world.room(cx, cy, 0).actor).filter((a): a is Actor => !!a?.person)
    .sort((a, b) => order(a) - order(b)));
  const cast: string[] = [];
  for (let i = 0; cast.length < CAST_SIZE && folk.some((f) => f.length > i); i++) for (const f of folk) if (f[i] && cast.length < CAST_SIZE && !cast.includes(f[i]!.id)) cast.push(f[i]!.id);
  cast.splice(CAST_SIZE);
  // the rival: one of the cast, not the first met at home
  const pool = cast.slice(1);
  const rival = pool.length ? pool.reduce((a, b) => (draw(S, 'curator', pid, 'rival:' + b) < draw(S, 'curator', pid, 'rival:' + a) ? b : a)) : undefined;
  return { home: home.id, towns, cast, ...(rival ? { rival } : {}), turn: c.player.turn ?? 0, box, visits: {} };
}

/** Inside the home country's bounds (and, with `rim`, that many rooms past them). */
export function inCircuit(c: GameContext, x: number, y: number, rim = 0): boolean {
  const C = circuitOf(c);
  return !C || (x >= C.box[0] - rim && x <= C.box[2] + rim && y >= C.box[1] - rim && y <= C.box[3] + rim);
}
/** Sights a little way past the home country may still be walked to when it has nothing else to offer. */
export const SIGHT_RIM = 16, WORK_HOLD = 80;
const townAt = (C: Circuit, c: GameContext, x: number, y: number) => { const s = c.world.places.settlementAt(x, y)?.s; return s ? C.towns.find((t) => t.id === s.id) : undefined; };
const dist = (ax: number, ay: number, bx: number, by: number) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
const first = (a: Actor) => a.name.split(/[ ,]/)[0]!;
const travel = (c: GameContext, t: CircuitTown) => {
  const cmd = 'travel to ' + t.name.toLowerCase();
  return c.parser.parse(cmd).some((p) => !('error' in p) && p.verb === 'travel') ? cmd : undefined;
};

/** Someone of the home country with work the player could take on, nearest first (the cast first). Reads only. */
export function workInCircuit(c: GameContext, fresh = false): { a: Actor; town: CircuitTown; d: number } | null {
  const C = circuitOf(c);
  if (!C || c.pos()[2] !== 0 || (c.player.quests ?? []).filter((q) => q.state === 'open').length >= HANDS) return null;
  const [x, y] = c.pos();
  const one = (id: string): { a: Actor; town: CircuitTown; d: number } | null => {
    const at = id.slice('actor@'.length).split(',').map(Number) as [number, number, number];
    const a = c.world.room(at[0], at[1], 0).actor;
    if (!a || a.id !== id || a.id === c.actorHere()?.id) return null;
    if (!isIn(c.registry, a, c.phase(), c.world.room(at[0], at[1], 0).v, c.version) || !(c.version >= PHASE2_V ? offeredNeed(c, a) : takeableNeed(c, a))) return null;
    // (phase 2: nor someone already spoken with today, whose work was passed by: the way back and forth to them was a loop)
    if (c.version >= PHASE2_V && (C.met?.[id] ?? -1) === Math.floor(worldDay(c.clock.now()))) return null;
    const town = townAt(C, c, at[0], at[1]) ?? C.towns.reduce((p, q) => (dist(q.x, q.y, at[0], at[1]) < dist(p.x, p.y, at[0], at[1]) ? q : p));
    return { a, town, d: dist(x, y, at[0], at[1]) };
  };
  // (the one the way is already being shown to, while they still want help: nearest-first flipped between two towns)
  if (!fresh && C.work) { const w = one(C.work[0]); if (w) return w; }
  let best: { a: Actor; town: CircuitTown; d: number } | null = null;
  for (const id of C.cast) { const w = one(id); if (w && (!best || w.d < best.d)) best = w; }
  return best;
}

/** The way to someone of the home country with work: a step or a journey to them, said so. Reads only. */
function toWork(c: GameContext): Offer | null {
  const w = workInCircuit(c);
  if (!w) return null;
  const at = w.a.id.slice('actor@'.length).split(',').map(Number) as [number, number];
  const name = c.version >= 6 ? personNow(c, w.a).name : w.a.name, who = name.split(/[ ,]/)[0]!;
  const why = phrase(c, 'circuit.work', { who, town: w.town.name });
  const here = townAt(circuitOf(c)!, c, ...(c.pos().slice(0, 2) as [number, number]));
  // (the way to someone the game is already showing the way to is that line's own)
  if (c.player.aim?.at === w.a.id.slice('actor@'.length)) return null;
  const lives = townAt(circuitOf(c)!, c, at[0], at[1]);
  if (lives && here?.id !== w.town.id && w.d >= 3) {
    const cmd = travel(c, w.town);
    if (cmd) return { cmd, about: 'person:' + w.a.id, to: w.town.name, keep: true, say: why + ' You could try: ' + cmd + '.' };
  }
  return offerToward(c, { id: 'person:' + w.a.id, name, x: at[0], y: at[1], type: 'person' }, why) ?? null;
}

/** Someone of the cast who lives in town t and is in now, with work, or not spoken with today (the reason a trip there
 * is worth it). Reads only. */
/** Version 51, phase 3: something waiting in a town of the home country besides work (news of someone's want, a scene's
 * aftermath, word carried there): the name of whom it concerns. Must only read. */
export const waitHooks: ((c: GameContext, t: CircuitTown) => string | null)[] = [];
function waitsIn(c: GameContext, C: Circuit, t: CircuitTown): { who: string; work: boolean; news?: boolean } | null {
  const today = Math.floor(worldDay(c.clock.now()));
  let best: { who: string; work: boolean; news?: boolean } | null = null;
  for (const id of C.cast) {
    const at = id.slice('actor@'.length).split(',').map(Number) as [number, number, number];
    if (townAt(C, c, at[0], at[1])?.id !== t.id) continue;
    const rm = c.world.room(at[0], at[1], 0), a = rm.actor;
    if (!a || a.id !== id || !isIn(c.registry, a, c.phase(), rm.v, c.version) || (c.version >= GUEST_V && awayNow(c.store, id, c.clock.now()))) continue;
    const work = !!(c.version >= PHASE2_V ? offeredNeed(c, a) : takeableNeed(c, a));
    if (work) return { who: first(a), work };
    if ((C.met?.[id] ?? -1) !== today && !best) best = { who: first(a), work };
  }
  if (c.version >= NEWS_V && c.version < NEWS_STAY_V) for (const h of waitHooks) { const who = h(c, t); if (who) return { who, work: false, news: true }; }
  return best;
}
const WAITS_V = 51, PHASE2_V = 51, NEWS_V = 51;
/** Toward a 10, second plan, item 4: news no longer sends the player to a town, since it comes to them (cast.ts). */
const NEWS_STAY_V = 51;

/** The circuit town not stood in longest (never first), from here. Reads only. */
function nextTown(c: GameContext): Offer | null {
  const C = circuitOf(c);
  if (!C || c.pos()[2] !== 0) return null;
  const [x, y] = c.pos(), here = townAt(C, c, x, y), t0 = c.player.turn ?? 0;
  const cands = C.towns.filter((t) => t.id !== here?.id && t0 - (C.visits[t.id] ?? -1e9) >= VISIT_AGAIN && dist(x, y, t.x, t.y) >= 3 && dist(x, y, t.x, t.y) <= (t.grown !== undefined && C.visits[t.id] === undefined ? NEXT_REACH + GROW_STEP * GROW_MAX : NEXT_REACH))
    .sort((a, b) => (C.visits[a.id] ?? -1e9) - (C.visits[b.id] ?? -1e9) || dist(x, y, a.x, a.y) - dist(x, y, b.x, b.y));
  for (const t of cands) {
    const cmd = travel(c, t);
    if (!cmd) continue;
    const been = C.visits[t.id] !== undefined;
    // (a town already seen is worth the trip only with someone waiting there: round 30's check went back and forth
    // between three towns where nothing was)
    const w = been && c.version >= WAITS_V ? waitsIn(c, C, t) : null;
    if (been && c.version >= WAITS_V && !w) continue;
    const why = w ? phrase(c, w.work ? 'circuit.work' : w.news ? 'circuit.news' : 'circuit.waits', { who: w.who, town: t.name, dir: compass(t.x - x, t.y - y) }) : phrase(c, been ? 'circuit.again' : 'circuit.town', { town: t.name, dir: compass(t.x - x, t.y - y) });
    return { cmd, about: 'set:' + t.id, to: t.name, keep: true, say: why + ' You could try: ' + cmd + '.' };
  }
  return null;
}

/** With nothing near worth a step: a journey to the town of the home country stood in longest ago (any while since). */
function roamTown(c: GameContext): Offer | null {
  const C = circuitOf(c);
  if (!C || c.pos()[2] !== 0) return null;
  const [x, y] = c.pos(), here = townAt(C, c, x, y);
  const cands = C.towns.filter((t) => t.id !== here?.id && dist(x, y, t.x, t.y) >= 3)
    .sort((a, b) => (C.visits[a.id] ?? -1e9) - (C.visits[b.id] ?? -1e9) || dist(x, y, a.x, a.y) - dist(x, y, b.x, b.y));
  for (const t of cands) {
    const cmd = travel(c, t), w = waitsIn(c, C, t);
    if (cmd && w) return { cmd, about: 'set:' + t.id, to: t.name, say: phrase(c, w.work ? 'circuit.work' : w.news ? 'circuit.news' : 'circuit.waits', { who: w.who, town: t.name, dir: compass(t.x - x, t.y - y) }) + ' You could try: ' + cmd + '.' };
  }
  return null;
}
roamHooks.push((c) => roamTown(c));

/** Outside the home country, with nothing to do here: the way back to its nearest town. Reads only. */
function wayBack(c: GameContext): Offer | null {
  const C = circuitOf(c);
  if (!C || c.pos()[2] !== 0) return null;
  const [x, y] = c.pos();
  if (inCircuit(c, x, y)) return null;
  const t = C.towns.slice().sort((a, b) => dist(x, y, a.x, a.y) - dist(x, y, b.x, b.y))[0]!;
  const cmd = travel(c, t);
  return cmd ? { cmd, about: 'set:' + t.id, to: t.name, keep: true, say: phrase(c, 'circuit.back', { town: t.name, dir: compass(t.x - x, t.y - y) }) + ' You could try: ' + cmd + '.' } : null;
}

if (CIRCUIT_V !== CURATE_V) throw new Error('the circuit and the curator go together');
/** Whether a job's place lies outside the home country. */
const outside = (c: GameContext, k: string | undefined) => { if (!k) return false; const [x, y] = k.split(',').map(Number) as [number, number]; return !inCircuit(c, x, y); };
/** An expedition may be taken on now: a while into the game, a while since the last, and none under way. */
let weighing = false;
function expeditionOpen(c: GameContext, C: Circuit): boolean {
  const t = c.player.turn ?? 0;
  if (weighing || t - C.turn < EXPEDITION_AFTER || (C.expedition && t - C.expedition[0] < EXPEDITION_GAP)) return false;
  if ((c.player.quests ?? []).some((q) => q.state === 'open' && (outside(c, q.target) || outside(c, q.home)))) return false;
  // (and only when the home country has nothing to offer just now: the curator goes out for a reason)
  weighing = true;
  try { return quiet(c); } finally { weighing = false; }
}
// the home country is the anchor jobs keep near (systems/quests.ts), but for an expedition now and then
anchorHooks.push((c) => {
  const C = circuitOf(c);
  if (!C || expeditionOpen(c, C)) return undefined;
  const h = C.towns[0]!;
  return { at: h.x + ',' + h.y + ',0', name: h.name };
});
/** One of the cast here, not talked with today: a word with them (they may have news, or work, since). Reads only. */
function castHere(c: GameContext): Offer | null {
  const C = circuitOf(c), a = c.actorHere();
  if (!C || !a || !C.cast.includes(a.id) || c.lightHere() === 'dark') return null;
  if ((C.met?.[a.id] ?? -1) === Math.floor(worldDay(c.clock.now()))) return null;
  const who = first(a);
  const cmd = 'talk to ' + who.toLowerCase();
  const town = townAt(C, c, ...(c.pos().slice(0, 2) as [number, number]))?.name ?? C.towns[0]!.name;
  const known = (c.player.talked ?? []).includes(a.id) || C.met?.[a.id] !== undefined;
  return { cmd, keep: true, say: phrase(c, C.rival === a.id ? 'circuit.rival' : known ? 'circuit.cast' : 'circuit.cast.new', { who, town }) + ' You could try: ' + cmd + '.' };
}
// (after what the systems offer: a word with someone you know is never more pressing than fuel, a job or a sale)
nextHooks.push((c) => castHere(c));
/** Whether the home country has nothing to offer just now (no work waiting, every town seen lately): then the world past
 * it is open to wander, as it always was, until something calls the player back. Worked out once a turn. */
const quietAt = new WeakMap<object, [number, boolean]>();
function quiet(c: GameContext): boolean {
  const t = c.player.turn ?? 0, was = quietAt.get(c.player);
  if (was && was[0] === t) return was[1];
  const q = !!circuitOf(c) && !toWork(c) && !nextTown(c);
  quietAt.set(c.player, [t, q]);
  return q;
}
towardHooks.push((c) => toWork(c) ?? nextTown(c) ?? (quiet(c) ? null : wayBack(c)));
insideHooks.push((c, x, y) => inCircuit(c, x, y, SIGHT_RIM) || quiet(c));
poolHooks.push((c) => [castHere(c), toWork(c), nextTown(c), wayBack(c)]);
placeHooks.push((c) => (circuitOf(c)?.towns ?? []).map((t) => ({ name: t.name, at: t.x + ',' + t.y + ',0' })));
/** Phase 3: in a town of the home country, its people are seen before the next journey: someone of the cast who lives
 * here and is in, not spoken with today, is called on (the walk to them and a word, in one tap). Reads only. */
function dwell(c: GameContext): Offer | null {
  const C = circuitOf(c), [x, y, z] = c.pos();
  if (!C || z !== 0 || c.lightHere() === 'dark' || c.phase() === 'night') return null;
  const t = townAt(C, c, x, y);
  if (!t) return null;
  const today = Math.floor(worldDay(c.clock.now()));
  let best: { a: Actor; d: number } | null = null;
  for (const id of C.cast) {
    const at = id.slice('actor@'.length).split(',').map(Number) as [number, number, number];
    if (townAt(C, c, at[0], at[1])?.id !== t.id || (C.met?.[id] ?? -1) === today) continue;
    const rm = c.world.room(at[0], at[1], 0), a = rm.actor;
    if (!a || a.id !== id || !isIn(c.registry, a, c.phase(), rm.v, c.version)) continue;
    const d = dist(x, y, at[0], at[1]);
    if (!best || d < best.d) best = { a, d };
  }
  if (!best) return null;
  const who = first(best.a), cmd = (best.d === 0 ? 'talk to ' : 'call on ') + who.toLowerCase();
  if (!c.parser.parse(cmd).some((p) => !('error' in p))) return null;
  return { cmd, keep: true, about: 'person:' + best.a.id, say: phrase(c, 'circuit.dwell', { who, town: t.name }) + ' You could try: ' + cmd + '.' };
}
readyHooks.push((c) => (c.version >= DWELL_CIRCUIT_V ? dwell(c) : null));
const DWELL_CIRCUIT_V = 51;
/** Version 51 (#299): calling on one of the cast counts as seeing them today (round bugs-1229 called on Pipemo three
 * times, back and forth with a lesson next door). */
const CALLED_V = 51;
/** Check 51f: the home country doesn't call back someone walking with company. */
const LED_IDLE_V = 51;
// phase 3: in a town of the home country, a step is worth it to one of its people or to someone with work
meetHooks.push((c, a) => { const C = circuitOf(c); if (!C) return true; const [x, y] = c.pos(); return !townAt(C, c, x, y) || C.cast.includes(a.id) || !!offeredNeed(c, a); });
// and sights are filler only when the home country has nothing to offer, or out past it
sightHooks.push((c) => { const C = circuitOf(c); return !C || quiet(c) || !inCircuit(c, ...(c.pos().slice(0, 2) as [number, number])); });
// with nothing anywhere: the day goes on in a town of the home country, and its people's wants with it
idleHooks.push((c) => {
  const C = circuitOf(c), [x, y, z] = c.pos();
  if (!C || z !== 0 || c.lightHere() === 'dark') return null;
  const t = townAt(C, c, x, y);
  if (t) return { cmd: 'wait', say: phrase(c, 'circuit.idle', { town: t.name }) + ' You could try: wait.' };
  // (out of town: the nearest town of the home country, in one journey; out past it, the nearest town known)
  // (check 51f: not while someone walks with the player: the way is theirs)
  if (c.version >= LED_IDLE_V && led(c)) return null;
  for (const n of C.towns.slice().sort((a, b) => dist(x, y, a.x, a.y) - dist(x, y, b.x, b.y))) {
    const cmd = travel(c, n), o: Offer | null = cmd ? { cmd, about: 'set:' + n.id, to: n.name, say: phrase(c, 'circuit.back', { town: n.name, dir: compass(n.x - x, n.y - y) }) + ' You could try: ' + cmd + '.' } : null;
    if (acceptable(c, o)) return o;
  }
  return null;
});

/** Fun across 5,000 turns, change 2: the home country grows by a town now and then (a pure draw from the towns a road
 * joins to it, nearest first; reading them pins their regions, as any directions do), told as word come down the road. */
function grow(c: GameContext, C: Circuit): Line[] {
  const t = c.player.turn ?? 0, n = C.towns.filter((w) => w.grown !== undefined).length;
  if (c.version < GROW_V || n >= GROW_MAX || t - C.turn < GROW_TURNS * (n + 1) || c.pos()[2] !== 0) return [];
  const P = c.world.places, home = C.towns[0]!, reach = CIRCUIT_REACH + GROW_STEP * (n + 1);
  const joined = C.towns.map((w) => P.settlementAt(w.x, w.y)?.s).filter((w): w is NonNullable<typeof w> => !!w);
  const near = P.near(home.x, home.y, 3).filter((e) => e.type === 'settlement' && e.d > 0 && e.d <= reach).sort((a, b) => a.d - b.d);
  // (content round, step 2: a town of a genre the home country doesn't have yet comes first, so the home country grows
  // into new kinds of place: a 5,000-turn run walked 42 regions and met 4 of the 15 genres)
  if (c.version >= NEW_GENRE_V) {
    const has = new Set(joined.map((j) => j.genre));
    const fresh = (e: { x: number; y: number }) => { const g = P.settlementAt(e.x, e.y)?.s.genre; return g && !has.has(g) ? 0 : 1; };
    near.sort((a, b) => fresh(a) - fresh(b) || a.d - b.d);
  }
  for (const e of near) {
    if (C.towns.some((w) => w.x === e.x && w.y === e.y)) continue;
    const s = P.settlementAt(e.x, e.y)?.s;
    if (!s || !c.world.room(s.x, s.y, 0).exists || C.towns.some((w) => w.id === s.id)) continue;
    const from = joined.find((j) => P.roadBetween(j, s) || P.roadBetween(s, j));
    if (!from) continue;
    C.towns.push({ id: s.id, name: s.name, x: s.x, y: s.y, grown: t });
    const folk = s.cells.map((k) => k.split(',').map(Number) as [number, number]).map(([cx, cy]) => c.world.room(cx, cy, 0).actor)
      .filter((a): a is Actor => !!a?.person && !C.cast.includes(a.id))
      .sort((a, b) => draw(c.world.S, 'curator', c.player.id, 'cast:' + a.id) - draw(c.world.S, 'curator', c.player.id, 'cast:' + b.id));
    C.cast.push(...folk.slice(0, GROW_CAST).map((a) => a.id));
    C.box = [Math.min(C.box[0], s.x - MARGIN), Math.min(C.box[1], s.y - MARGIN), Math.max(C.box[2], s.x + MARGIN), Math.max(C.box[3], s.y + MARGIN)];
    c.learn([s.id]);
    const [x, y] = c.pos();
    return [{ t: 'event', s: cap(phrase(c, 'circuit.grow', { town: s.name, dir: compass(s.x - x, s.y - y), near: from.name })) }];
  }
  return [];
}

export const circuitSystem: System = {
  id: 'circuit',
  description: 'The home circuit (version 51): a small home country of towns and people that tap play is led through.',
  tick(c: GameContext): Line[] {
    if (!on(c)) return [];
    const p = c.player as { circuit?: Circuit };
    const out: Line[] = [];
    if (!p.circuit?.told) {
      const C = circuitOf(c);
      if (!C) return [];
      C.told = true;
      // the towns round about are told, as being told of a place always is
      c.learn(C.towns.map((t) => t.id));
      const [x, y] = c.pos();
      const others = C.towns.slice(1).map((t) => t.name + ' to the ' + compass(t.x - x, t.y - y));
      if (others.length) out.push({ t: 'text', s: cap(phrase(c, 'circuit.told', { home: C.towns[0]!.name, list: list(others) })) });
    }
    const C = p.circuit;
    if (!C) return out;
    out.push(...grow(c, C));
    const [x, y, z] = c.pos();
    if (z === 0) { const t = townAt(C, c, x, y); if (t) C.visits[t.id] = c.player.turn ?? 0; }
    // the one with work the way is shown to is kept until reached, or for WORK_HOLD turns
    const t0 = c.player.turn ?? 0;
    if (C.work && (c.actorHere()?.id === C.work[0] || t0 - C.work[1] >= WORK_HOLD)) C.work = undefined;
    const held = C.work ? workInCircuit(c) : null;
    if (!C.work || held?.a.id !== C.work[0]) { const w = workInCircuit(c, true); C.work = w ? [w.a.id, t0] : undefined; }
    // a word with one of the cast is remembered for the day
    const a = c.actorHere(), lastCmd = (c.player.recent ?? []).slice(-1)[0] ?? '';
    if (a && C.cast.includes(a.id) && (/^(?:talk|ask|accept|give)\b/.test(lastCmd) || (c.version >= PARITY_V && ['talk', 'ask', 'accept', 'give'].includes(lastVerb(c))) || (c.version >= CALLED_V && lastVerb(c) === 'meet'))) (C.met ??= {})[a.id] = Math.floor(worldDay(c.clock.now()));
    // a job taken on that leads out of the home country is an expedition, said so once
    const far = (c.player.quests ?? []).find((q) => q.state === 'open' && q.id !== C.expedition?.[1] && (outside(c, q.target) || outside(c, q.home)));
    if (far && (far.since ?? 0) >= (c.player.turn ?? 0) - 1) {
      C.expedition = [c.player.turn ?? 0, far.id];
      out.push({ t: 'event', s: phrase(c, 'circuit.expedition', { place: (far.targetName ?? far.actorName ?? 'there').split('|')[0]!, home: C.towns[0]!.name }) });
    }
    return out;
  },
};
