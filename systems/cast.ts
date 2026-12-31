/**
 * The cast at work (generator v51, phase 3 of the tap curator, docs/tap-curator.md).
 *
 * The home country's dozen people (systems/circuit.ts) each want something of their own: a mill turning again, a roof
 * mended, a boat built, a match for a daughter. A want moves on a stage a world day or so while the player is away (a pure
 * function of the seed, the day the circuit was drawn and what the player did for them), and the player hears of it on
 * coming back to their town: what has moved, and whether it was the player's help or the rival's hand. What the player
 * did for someone (a job done for them, a scene that helped them) is the player's own record of needs met, kept on the
 * player (`player.cast`), never a memory the person keeps (Nemesis rule 2: people know players through news, an opinion
 * number and needs met).
 *
 * Every arrival in a town of the home country has something waiting: news of a want, a scene's aftermath (systems/scenes.ts
 * through `waitingHooks`), word carried for someone, or a scene in the square. Nothing here touches a creature, and nobody
 * rises or falls by a fight.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Actor } from '../engine/world.js';
import { timelessTurn } from '../engine/game.js';
import { worldDay } from '../engine/calendar.js';
import { draw } from '../engine/streams.js';
import { cap, fill } from '../engine/text.js';
import { personNow } from '../engine/generations.js';
import { circuitDrawn, waitHooks, type Circuit, type CircuitTown } from './circuit.js';
import { greetHooks } from './core.js';
import { opinion } from '../engine/opinion.js';

export const CAST_V = 51;
/** World days a want takes to move on a stage, at most; its last stage is done. */
export const WANT_DAYS = 1, STAGES = 3;
const KINDS = ['mill', 'roof', 'boat', 'orchard', 'school', 'debt', 'shop', 'match',
  // toward a 10 over 5,000 turns, item 4: six more, so a town's scenes move on (packs/text/wants-v51.json)
  'well', 'forge', 'feast', 'herd', 'healer', 'bounds'];

interface CastState { start?: number; heard?: Record<string, number>; helped?: Record<string, [string, number][]>; helps?: Record<string, number>; jobs?: string[]; town?: string; news?: number; newsAt?: number }
const on = (c: GameContext) => c.version >= CAST_V && !timelessTurn();
const today = (c: GameContext) => Math.floor(worldDay(c.clock.now()));
const st = (c: GameContext): CastState => ((c.player as { cast?: CastState }).cast ??= {});
const phrase = (c: GameContext, id: string, f: Record<string, string> = {}) => { const o = c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options; return o ? cap(fill(o[0]!, f)) : ''; };
const firstName = (s: string) => s.split(/[ ,]/)[0]!;
export const castActor = (c: GameContext, id: string): Actor | null => {
  const at = id.slice('actor@'.length).split(',').map(Number) as [number, number, number];
  const a = c.world.room(at[0], at[1], 0).actor;
  return a && a.id === id ? (c.version >= 6 ? personNow(c, a) : a) : null;
};
/** The town of the home country someone lives in. */
export function castTown(c: GameContext, C: Circuit, id: string): CircuitTown | undefined {
  const [x, y] = id.slice('actor@'.length).split(',').map(Number) as [number, number];
  const s = c.world.places.settlementAt(x, y)?.s;
  return s ? C.towns.find((t) => t.id === s.id) : undefined;
}

/** Round 33 (generator v51), consequences that land: how a town of the home country leans toward the player, the mean of
 * what its cast think of them (their own feeling and the news of deeds, as any welcome reads it). Pure: props only. */
export const LEAN_V = 51, LEAN_WARM = 15, LEAN_COOL = -3;
export function leanOf(c: GameContext, C: Circuit, town: string): { n: number; mean: number; band: 'warm' | 'cool' | 'mixed' } {
  const ids = C.cast.filter((id) => id !== C.rival && castTown(c, C, id)?.id === town);
  const mean = ids.length ? ids.reduce((a, id) => a + opinion(c, id), 0) / ids.length : 0;
  return { n: ids.length, mean, band: mean >= LEAN_WARM ? 'warm' : mean <= LEAN_COOL ? 'cool' : 'mixed' };
}
/** How far someone's wants have come: a stage a day from when the first began, and a stage sooner for each help. One want
 *  takes STAGES + 1 of these (its last, done, lasts a day); then the next want begins, of another kind. */
const wantFrom = (c: GameContext, id: string) => Math.floor(draw(c.world.S, 'curator', c.player.id, 'want-from:' + id) * 2 * WANT_DAYS);
export function wantProgress(c: GameContext, id: string): number {
  const s = st(c);
  if (s.start === undefined) return 0;
  const days = Math.max(0, Math.floor((today(c) - s.start - wantFrom(c, id)) / WANT_DAYS) + 1);
  return days + (s.helps?.[id] ?? (s.helped?.[id] ?? []).length);
}
/** Which of someone's wants this is (0, 1, ...). */
export const wantRound = (c: GameContext, id: string) => Math.floor(wantProgress(c, id) / (STAGES + 1));
/** Someone of the cast's want now: its kind (each want after the first is the next kind on from theirs). */
export const wantKind = (c: GameContext, id: string, round = wantRound(c, id)): string => {
  // (check 51d: no two people of one town want the same kind of thing at once: kinds go round the town's people in
  // turn, each want after the first moving on by as many kinds as the town has people)
  const C = c.version >= DISTINCT_V ? circuitDrawn(c) : null, t = C ? castTown(c, C, id) : undefined;
  if (C && t) {
    const mates = C.cast.filter((x) => castTown(c, C, x)?.id === t.id).sort();
    const base = Math.floor(draw(c.world.S, 'curator', c.player.id, 'want-town:' + t.id) * KINDS.length);
    return KINDS[(base + mates.indexOf(id) + round * Math.max(1, mates.length)) % KINDS.length]!;
  }
  return KINDS[(Math.floor(draw(c.world.S, 'curator', c.player.id, 'want:' + id) * KINDS.length) + round) % KINDS.length]!;
};
/** Check 51d: two people of one town want different kinds of thing. */
export const DISTINCT_V = 51;
/** The stage someone's present want has reached (0 to STAGES). */
export const wantStage = (c: GameContext, id: string) => wantProgress(c, id) % (STAGES + 1);
/** The player helped someone of the cast (a job done for them, a scene that did them good): their want moves on. */
export function helpCast(c: GameContext, id: string, what: string): void {
  if (!on(c)) return;
  const C = circuitDrawn(c);
  if (!C?.cast.includes(id) || id === C.rival) return;
  const S = st(c), h = ((S.helped ??= {})[id] ??= []);
  // (help a want at most two stages a day: the rest is remembered, not counted)
  const n = (S.helps ??= {})[id] ?? h.length, todays = h.filter(([, d]) => d === today(c)).length;
  if (todays < 2) S.helps[id] = n + 1;
  h.push([what, today(c)]); if (h.length > 8) h.shift();
}
/** What the player did for someone, last first (read by greetings and scenes). */
export const helpedBy = (c: GameContext, id: string) => (st(c).helped?.[id] ?? []).slice().reverse();

/** News of the want of someone of the cast, if it has moved since the player last heard. */
function newsOf(c: GameContext, C: Circuit, id: string): string | null {
  const s = st(c), a = castActor(c, id);
  if (!a || id === C.rival) return null;
  const p = wantProgress(c, id), n = wantStage(c, id), was = s.heard?.[id];
  if (was !== undefined && p <= was) return null;
  (s.heard ??= {})[id] = p;
  const kind = wantKind(c, id), who = firstName(a.name);
  const rival = C.rival ? castActor(c, C.rival) : null;
  const took = ((c.player as { scenes?: { taken?: Record<string, number> } }).scenes?.taken ?? {})[id] !== undefined;
  const helped = (s.helped?.[id] ?? []).some(([, d]) => was === undefined || d >= today(c) - 2);
  const by = helped ? phrase(c, 'cast.by.you', { who }) : took && rival ? phrase(c, 'cast.by.rival', { who, rival: firstName(rival.name) }) : '';
  const line = phrase(c, 'cast.want.' + kind + '.' + n, { who });
  return line ? line + (by && n > 0 ? ' ' + by : '') : null;
}

/** Things systems say wait for the player in a town (aftermaths, word carried, a scene): read only. */
export const waitingHooks: ((c: GameContext, t: CircuitTown) => boolean)[] = [];

function tick(c: GameContext): Line[] {
  if (!on(c)) return [];
  const C = circuitDrawn(c);
  if (!C) return [];
  const s = st(c), [x, y, z] = c.pos();
  s.start ??= today(c);
  // a job done for someone of the cast is help, remembered by the player
  for (const q of c.player.quests ?? []) if (q.state === 'done' && C.cast.includes(q.actor) && !(s.jobs ??= []).includes(q.id)) { s.jobs.push(q.id); if (s.jobs.length > 40) s.jobs.shift(); helpCast(c, q.actor, 'job:' + q.need); }
  const here = z === 0 ? c.world.places.settlementAt(x, y)?.s : undefined;
  const town = here ? C.towns.find((t) => t.id === here.id) : undefined;
  const out: Line[] = [];
  if (town && s.town !== town.id) {
    // coming into a town of the home country: news of its people's wants
    const tl = (c.player.tally ??= {});
    tl['arrival'] = (tl['arrival'] ?? 0) + 1;
    const folk = C.cast.filter((id) => castTown(c, C, id)?.id === town.id);
    for (const id of folk) { const n = newsOf(c, C, id); if (n) out.push({ t: 'event', s: n }); if (out.length >= 2) break; }
    if (out.length) tl['cast-news'] = (tl['cast-news'] ?? 0) + out.length;
    if (out.length || waitingHooks.some((h) => h(c, town))) tl['arrival-waiting'] = (tl['arrival-waiting'] ?? 0) + 1;
  }
  s.town = town?.id;
  // toward a 10 over 5,000 turns, item 7: news comes to you. In a town of the home country, now and then, word of someone's
  // want that moved in another town is passed on here, so it isn't a journey across the country to hear it
  if (c.version >= NEWS_COMES_V && town && !out.length && (c.player.turn ?? 0) - (s.newsAt ?? -1e9) >= NEWS_EVERY) {
    for (const id of C.cast) {
      const t = castTown(c, C, id);
      if (!t || t.id === town.id || id === C.rival) continue;
      const was = s.heard?.[id];
      if (was !== undefined && wantProgress(c, id) <= was) continue;
      const n = newsOf(c, C, id);
      if (!n) continue;
      s.newsAt = c.player.turn ?? 0;
      out.push({ t: 'event', s: phrase(c, 'cast.news.from', { town: t.name, news: n }) });
      const tl = (c.player.tally ??= {});
      tl['news-came'] = (tl['news-came'] ?? 0) + 1;
      break;
    }
  }
  return out;
}
/** Toward a 10 over 5,000 turns, item 7: word of the cast's wants elsewhere comes to a town the player is in, once in
 * NEWS_EVERY turns. */
export const NEWS_COMES_V = 51, NEWS_EVERY = 30;

// someone of the cast greets the player by what they did for them
greetHooks.push((c, a) => {
  if (!on(c)) return null;
  const C = circuitDrawn(c);
  if (!C?.cast.includes(a.id) || a.id === C.rival) return null;
  const h = helpedBy(c, a.id)[0];
  if (!h) return null;
  return phrase(c, h[0].startsWith('job:') ? 'cast.remember.job' : 'cast.remember.scene', { who: firstName(a.name) }) || null;
});
// a town where someone's want has moved since the player last heard is worth a journey
waitHooks.push((c, t) => {
  if (!on(c)) return null;
  const C = circuitDrawn(c);
  if (!C) return null;
  for (const id of C.cast) {
    if (id === C.rival || castTown(c, C, id)?.id !== t.id) continue;
    const a = castActor(c, id), was = st(c).heard?.[id];
    if (a && (was === undefined || wantProgress(c, id) > was)) return firstName(a.name);
  }
  return null;
});

/** Fun across 5,000 turns, change 2 (a world that moves on): what the people of a town of the home country got done stays
 * to be seen in its square, the newest MARKS of it (a pure function of their wants: nothing written). */
export const MARKS_V = 51, MARKS = 2;
function marks(c: GameContext): Line[] {
  if (!on(c) || c.version < MARKS_V) return [];
  const C = circuitDrawn(c), [x, y, z] = c.pos(), here = z === 0 ? c.world.places.settlementAt(x, y)?.s : undefined;
  if (!C || !here || here.x !== x || here.y !== y || !C.towns.some((t) => t.id === here.id)) return [];
  const done: [number, string][] = [];
  for (const id of C.cast) {
    if (id === C.rival || castTown(c, C, id)?.id !== here.id) continue;
    const a = castActor(c, id);
    if (!a) continue;
    const p = wantProgress(c, id);
    for (let r = Math.floor(p / (STAGES + 1)); r >= 0; r--) {
      const end = r * (STAGES + 1) + STAGES;
      if (end > p) continue;
      const line = phrase(c, 'cast.mark.' + wantKind(c, id, r), { who: firstName(a.name) });
      if (line) done.push([p - end, line]);
      break;
    }
  }
  return done.sort((a, b) => a[0] - b[0]).slice(0, MARKS).map(([, s]) => ({ t: 'dim' as const, s }));
}

export const castSystem: System = {
  id: 'cast',
  description: 'The cast at work (version 51): the home country\'s people want things that move on while the player is away.',
  tick,
  present: marks,
};
