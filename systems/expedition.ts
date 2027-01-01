/**
 * The core loop, item 4 (generator v51): expeditions, not trips.
 *
 * Late in a long run most travel went back and forth between the same few towns and stopped at most once: a cost, not an
 * event. Inside the home country, a journey between two of its towns is now one tap, told as the part of the day spent on
 * the road (systems/transport.ts `homeRoadHooks`), stopping only for safety. Out past it, now and then (once in EXP_DAYS
 * world days, once days have a shape), someone of the home country has a reason to send the player further: a relative gone
 * to a town past the home country who hasn't written (`lost`), or a market there said to pay well (`market`). The day's
 * card offers it (systems/day.ts `dayHooks`); the journey there may stop twice for what the country on the way brings
 * (`tripStopHooks`); in that town the expedition's end is a scene of its own (decks `expedition.*`), and what came of it is
 * told back home (the aftermath, in another town of the home country).
 *
 * The expedition is the player's own record (`player.expedition`): nothing about the world or anyone in it is written but
 * through the scene's own effects, and no creature is read (Nemesis rules hold).
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { placeHooks, timelessTurn } from '../engine/game.js';
import { worldDay } from '../engine/calendar.js';
import { draw } from '../engine/streams.js';
import { cap, fill } from '../engine/text.js';
import { journalAdd } from '../engine/life.js';
import { personNow } from '../engine/generations.js';
import { circuitDrawn, inCircuit, type Circuit } from './circuit.js';
import { castTown } from './cast.js';
import { homeRoadHooks, tripStopHooks } from './transport.js';
import { effHooks, placeScenes } from './scenes.js';
import { dayHooks, dayOn, type Plan } from './day.js';

export const EXPEDITION_V = 51;
/** World days between two expeditions at least; days one waits to be set out on before it lapses. */
export const EXP_DAYS = 5, EXP_LAPSE = 4;
/** How far the town an expedition goes to may lie (rooms), and the stops its journey may make on the way. */
export const EXP_NEAR = 8, EXP_FAR = 40, EXP_STOPS = 2;
/** Content round, step 2 (Joseph: travel should reach new kinds of place): expeditions come every WIDE_DAYS days, and go
 * first to a town of a genre not yet met (the genres of towns the player has stood in, `genresMet`), up to WIDE_FAR rooms
 * out (WIDE_RAD regions searched). */
export const WIDE_V = 51, WIDE_DAYS = 3, WIDE_FAR = 72, WIDE_RAD = 4;
const KINDS = ['lost', 'market'] as const;
type ExpKind = (typeof KINDS)[number];
interface Exp { id: string; kind: ExpKind; to: { name: string; at: string; town: string }; asker: string; kin: number; day: number; done?: boolean; reached?: number }

const on = (c: GameContext) => c.version >= EXPEDITION_V && !timelessTurn();
const today = (c: GameContext) => Math.floor(worldDay(c.clock.now()));
const P = (c: GameContext) => c.player as { expedition?: Exp; expeditions?: number; genresMet?: string[] };
const raw = (c: GameContext, id: string) => c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options;
const phrase = (c: GameContext, id: string, f: Record<string, string> = {}, n = 0) => { const o = raw(c, id); return o ? cap(fill(o[n % o.length]!, f)) : ''; };
const first = (s: string) => s.split(/[ ,]/)[0]!;
const low = (t: string) => t.replace(/^./, (x) => x.toLowerCase());
const actorAt = (c: GameContext, id: string) => {
  const at = id.slice('actor@'.length).split(',').map(Number) as [number, number, number];
  const a = c.world.room(at[0], at[1], 0).actor;
  return a && a.id === id ? personNow(c, a) : null;
};
const townOf = (c: GameContext, x: number, y: number) => c.world.places.settlementAt(x, y)?.s;
const inHome = (c: GameContext, C: Circuit, x: number, y: number) => { const s = townOf(c, x, y); return !!s && C.towns.some((t) => t.id === s.id); };

/** The expedition the player could set out on now, if any (posted and not yet done or lapsed). */
export function expeditionOf(c: GameContext): Readonly<Exp> | null {
  const E = P(c).expedition;
  return on(c) && E && !E.done && today(c) - E.day <= EXP_LAPSE ? E : null;
}
const words = (c: GameContext, E: Exp) => {
  const a = actorAt(c, E.asker);
  return { who: a ? first(a.name) : 'someone', place: E.to.name, kin: phrase(c, 'exp.kin.' + E.kin) || 'cousin' };
};

/** A new expedition, once in EXP_DAYS: a town past the home country, and someone of it with a reason to send you. */
function post(c: GameContext, C: Circuit): Exp | null {
  const [x, y] = c.pos(), d = today(c);
  const wide = c.version >= WIDE_V;
  const all = c.world.places.near(x, y, wide ? WIDE_RAD : 2).filter((e) => e.type === 'settlement' && e.d >= EXP_NEAR && e.d <= (wide ? WIDE_FAR : EXP_FAR) && !inHome(c, C, e.x, e.y) && !inCircuit(c, e.x, e.y) && c.world.room(e.x, e.y, 0).exists && !c.calendar.hazardAt(e.x, e.y, 0));
  // (content round, step 2: a town of a genre not yet met comes first, further out if need be; with none, one within the
  // old reach as before)
  const met = new Set(P(c).genresMet ?? []);
  const fresh = wide ? all.filter((e) => { const g = townOf(c, e.x, e.y)?.genre; return !!g && !met.has(g); }) : [];
  const towns = fresh.length ? fresh : all.filter((e) => e.d <= EXP_FAR);
  if (!towns.length) return null;
  const sp = (c.player as { household?: { spouse?: { actor: string } } }).household?.spouse?.actor;
  const askers = C.cast.filter((id) => id !== C.rival && id !== sp && castTown(c, C, id) && actorAt(c, id));
  if (!askers.length) return null;
  const pick = (k: string, n: number) => Math.floor(draw(c.world.S, 'expedition', c.player.id, k + ':' + d) * n);
  const t = towns.sort((a, b) => a.d - b.d)[pick('town', Math.min(3, towns.length))]!;
  const s = townOf(c, t.x, t.y);
  if (!s) return null;
  const kind = KINDS[pick('kind', KINDS.length)]!;
  return { id: d + ':' + s.id, kind, to: { name: s.name, at: s.x + ',' + s.y + ',0', town: s.id }, asker: askers[pick('asker', askers.length)]!, kin: pick('kin', 5), day: d };
}

function tick(c: GameContext): Line[] {
  if (!on(c) || !dayOn(c) || c.pos()[2] !== 0) return [];
  const C = circuitDrawn(c);
  if (!C) return [];
  const p = P(c), E = p.expedition, d = today(c), [x, y] = c.pos();
  // arriving in the town an expedition went to is noted
  if (E && !E.done && E.reached === undefined && townOf(c, x, y)?.id === E.to.town) E.reached = c.player.turn ?? 0;
  // (the genres of towns stood in, so the next expedition can go somewhere new)
  if (c.version >= WIDE_V) { const g = townOf(c, x, y)?.genre; const m = (p.genresMet ??= []); if (g && !m.includes(g)) m.push(g); }
  if (E && !E.done && d - E.day <= EXP_LAPSE) return [];
  if (E && d - E.day < (c.version >= WIDE_V ? WIDE_DAYS : EXP_DAYS)) return [];
  // (posted only in a town of the home country, where someone could ask)
  if (!inHome(c, C, x, y)) return [];
  const N = post(c, C);
  if (!N) return [];
  p.expedition = N;
  return [{ t: 'event', s: phrase(c, 'exp.posted.' + N.kind, words(c, N)) }];
}

// the journey to the expedition's town may stop twice for what it meets on the way
tripStopHooks.push((c, at) => { const E = expeditionOf(c); return E && E.to.at === at ? EXP_STOPS : 1; });
// between two towns of the home country, a journey is one tap
homeRoadHooks.push((c, x0, y0, tx, ty) => {
  if (c.version < EXPEDITION_V) return false;
  const C = circuitDrawn(c);
  return !!C && inCircuit(c, x0, y0) && inHome(c, C, tx, ty);
});
// the town an expedition goes to can be travelled to by name
placeHooks.push((c) => { const E = expeditionOf(c); return E ? [{ name: E.to.name, at: E.to.at }] : []; });
// the day's card offers it
dayHooks.push((c): Plan | null => {
  const E = expeditionOf(c);
  if (!E || E.reached !== undefined) return null;
  return { kind: 'expedition', label: low(phrase(c, 'day.plan.expedition', { ...words(c, E), why: fill(raw(c, 'exp.why.' + E.kind)?.[0] ?? '', words(c, E)) })), to: E.to.name, at: E.to.at, town: E.to.town, cmd: 'travel to ' + E.to.name.toLowerCase() };
});
// in its town, the expedition's end is a scene (played with the one who sent you, who is told of it)
placeScenes.push((c) => {
  const E = expeditionOf(c), [x, y, z] = c.pos();
  if (!E || z !== 0 || townOf(c, x, y)?.id !== E.to.town) return null;
  return { id: 'exp:' + E.id, deck: 'expedition.' + E.kind, who: E.asker, town: E.to.town, act: String(E.kin) };
});
effHooks.push((c, e) => {
  const E = P(c).expedition;
  if (!e.exped || !E || E.done) return;
  E.done = true;
  P(c).expeditions = (P(c).expeditions ?? 0) + 1;
  journalAdd(c, 'expedition', phrase(c, 'exp.journal.' + E.kind, words(c, E)));
});

export const expeditionSystem: System = {
  id: 'expedition',
  description: 'Expeditions, not trips (version 51): one tap between towns of the home country, and now and then a reason to go further.',
  tick,
};
