/**
 * Round 34, game fix 6: sessions for real people (generator v51).
 *
 * The world clock runs a world day in 40 real minutes, so a player who plays on the morning bus and again on the evening
 * one comes back to a fortnight gone: every job taken run out, every asker let down, and nothing said. Now the world time
 * of each acting turn is kept on the player, and the first acting turn after a gap of AWAY_MIN world minutes or more is a
 * return from a break:
 *
 * - **Deadlines in the player's own time.** Before the jobs' tick looks for a job run out (`beforeJobsHooks` in
 *   systems/quests.ts), each open job keeps the time it had left when the player went, less AWAY_MIN, but never less than
 *   it had (up to AWAY_MIN) and never more than HOLD_MAX: so no job runs out over a break, and a job is held open past its
 *   asker's need by a day or two at most for each break. The need's own end is kept on the record (`ends`), so the job
 *   still reads the need it was taken on for. A summoning fading on the player's own record is kept the same way.
 *   Nothing world-wide or pure moves (wants, troubles, the chronicle): those are told, not paused.
 * - **The card.** That turn ends with a few lines of what happened while they were away (jobs held and their time left,
 *   jobs that ran out anyway, word from home or a favour waiting, the home country's news, a realm's trouble or a choosing
 *   near, the road's next step), and a tap to the most useful next thing the game would offer (`curationPool`, by stake).
 *
 * A clock that jumps every turn (an economy sim's long steps, or a test's clock that never moves between turns and then
 * leaps) is no break: a gap counts only once ordinary play (a gap above nothing and under AWAY_MIN) has been seen, and
 * only the first BIG_RUN gaps in a row. It reads only, apart from its own state and the player's own records above.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { realMsFor } from '../engine/clock.js';
import { worldDay } from '../engine/calendar.js';
import { cap, fill, list } from '../engine/text.js';
import { acceptable, curationPool, foeHere, type Offer } from '../engine/next.js';
import { stake } from '../engine/curator.js';
import { beforeJobsHooks, ownWord, timeLeft } from './quests.js';
import { circuitDrawn } from './circuit.js';
import { castActor, castTown, STAGES, wantKind, wantProgress } from './cast.js';
import { aimOf, stepsFor, type DestinyState } from './destiny.js';
import type { Household } from './household.js';

export const AWAY_CARD_V = 51;
/** World minutes between two acting turns that make a break: six world hours, ten real minutes at the world clock's
 * pace. A tap, a long read or a sim's turn (ten world minutes) never crosses it; putting the phone away does. */
export const AWAY_MIN = 360;
/** The most time a job (or a summoning) keeps for itself over one break, in world minutes. */
export const HOLD_MAX = 2 * 1440;
/** Lines the card holds at most, the head and the tap included. */
export const CARD_LINES = 5;
/** Gaps in a row that still count as breaks (more is a clock that jumps every turn). */
export const BIG_RUN = 2;

interface Back { gap: number; turn: number; from: number; open: string[]; kept: number }
interface AwayState { last?: number; ordinary?: boolean; run?: number; seen?: number; back?: Back; /** cards shown, for playtests */ cards?: number }
type Held = { until: number; ends?: number };

const on = (c: GameContext) => c.version >= AWAY_CARD_V;
const st = (c: GameContext): AwayState => ((c.player as { away?: AwayState }).away ??= {});
const phrase = (c: GameContext, id: string, f: Record<string, string> = {}) => fill(c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? '', f);
const first = (n: string) => n.split(/[ ,]/)[0] ?? n;
const today = (c: GameContext) => Math.floor(worldDay(c.clock.now()));

/** How long a break was, in words. */
export function spanWords(ms: number): string {
  const min = ms / realMsFor(1);
  if (min >= 1440 * 1.5) return 'about ' + Math.round(min / 1440) + ' days';
  if (min >= 1440 * 0.75) return 'about a day';
  return 'about ' + Math.max(2, Math.round(min / 60)) + ' hours';
}

/** The time a thing that runs out keeps over a break: what it had left when the player went, less AWAY_MIN, but at least
 * what it had (up to AWAY_MIN), and at most HOLD_MAX. Never earlier than it was. */
function hold(t: Held, last: number, now: number): boolean {
  const left = t.until - last;
  if (left <= 0) return false;
  const keep = Math.max(Math.min(left, realMsFor(AWAY_MIN)), Math.min(left - realMsFor(AWAY_MIN), realMsFor(HOLD_MAX)));
  const until = Math.max(t.until, now + keep);
  if (until <= t.until) return false;
  t.until = until;
  return true;
}

/** Once a turn, before the jobs' tick: is this the first acting turn after a break? If so, hold what runs out. */
function notice(c: GameContext): void {
  if (!on(c)) return;
  const s = st(c), turn = c.player.turn ?? 0;
  if (s.seen === turn) return;
  s.seen = turn;
  if (s.last === undefined) return;
  const now = c.clock.now(), gap = now - s.last;
  if (gap < realMsFor(AWAY_MIN)) { if (gap > 0) s.ordinary = true; s.run = 0; return; }
  s.run = (s.run ?? 0) + 1;
  if (!s.ordinary || s.run > BIG_RUN) return;
  const open = (c.player.quests ?? []).filter((q) => q.state === 'open');
  let kept = 0;
  for (const q of open) {
    // (a job taken on by this very command has its own fresh time)
    if (q.since !== undefined && q.since >= turn - 1) continue;
    const was = q.until;
    if (!hold(q, s.last, now)) continue;
    (q as Held).ends ??= was;
    if (q.until - now > realMsFor(1440)) q.warned = false;
    kept++;
  }
  // a summoning fades on the player's own record: it waits too
  for (const m of c.player.companions ?? []) if (m.kind === 'bound' && m.until) hold(m as Held, s.last, now);
  s.back = { gap, turn, from: s.last, open: open.map((q) => q.id), kept };
}
beforeJobsHooks.push(notice);

/** Jobs held: who asked and the time each has left. */
function jobsLine(c: GameContext, B: Back): string | null {
  const held = (c.player.quests ?? []).filter((q) => q.state === 'open' && B.open.includes(q.id)).sort((a, b) => a.until - b.until);
  if (!held.length) return null;
  const named = held.slice(0, 3).map((q) => phrase(c, 'away.job', { job: first(q.actorName) + '\'s ' + ownWord(c, q), left: timeLeft(c, q.until) }));
  if (held.length > 3) named.push(phrase(c, 'away.more', { n: String(held.length - 3) }));
  return phrase(c, 'away.jobs', { list: list(named) });
}
/** Jobs that ran out anyway this turn (a cure no longer needed, a thing gone). */
function lostLine(c: GameContext, B: Back): string | null {
  const lost = (c.player.quests ?? []).filter((q) => q.state === 'failed' && B.open.includes(q.id));
  return lost.length ? phrase(c, 'away.lost', { list: list(lost.map((q) => first(q.actorName))) }) : null;
}
/** Word from home, or someone with a favour to return. */
function wordLine(c: GameContext): string | null {
  const h = (c.player as { household?: Household }).household;
  if (h?.call && h.spouse) return phrase(c, 'away.word.' + h.call.kind, { name: h.call.name, spouse: first(h.spouse.name) }) || null;
  const owed = (c.player as { favours?: { owed?: { who: string; name: string; town: string; due: number }[] } }).favours?.owed ?? [];
  const F = owed.find((f) => today(c) >= f.due), C = circuitDrawn(c);
  const town = F && C?.towns.find((t) => t.id === F.town);
  return F && town ? phrase(c, 'away.favour', { who: first(F.name), town: town.name }) : null;
}
/** The home country's news: wants seen through while the player was away (read from the wants, which never wait). */
function newsLine(c: GameContext, B: Back): string | null {
  const C = circuitDrawn(c);
  if (!C) return null;
  const days = today(c) - Math.floor(worldDay(B.from));
  if (days <= 0) return null;
  const done: string[] = [];
  let others = 0;
  for (const id of C.cast) {
    if (id === C.rival) continue;
    const p = wantProgress(c, id), was = Math.max(0, p - days);
    // the last want finished in the gap: a round whose last stage was reached after the player went
    const r = Math.floor((p - STAGES) / (STAGES + 1));
    if (r < 0 || r * (STAGES + 1) + STAGES <= was) continue;
    const a = castActor(c, id), t = castTown(c, C, id);
    if (!a || !t) continue;
    if (done.length >= 2) { others++; continue; }
    const line = phrase(c, 'away.want.' + wantKind(c, id, r), { who: first(a.name), town: t.name });
    if (line) done.push(line); else others++;
  }
  if (!done.length) return null;
  if (others) done.push(phrase(c, 'away.news.others', { n: String(others) }));
  return phrase(c, 'away.news', { list: list(done) });
}
/** A realm's trouble still open, or a choosing the player stood for coming soon. */
function realmLine(c: GameContext): string | null {
  const T = Object.values((c.player as { realmState?: { troubles?: Record<string, { end?: number; need: number; done: number; met?: boolean; failed?: boolean; kind: string; name: string }> } }).realmState?.troubles ?? {})
    .find((x) => !x.met && !x.failed && (x.end === undefined || today(c) < x.end));
  if (T) return phrase(c, 'away.trouble', { realm: T.name, what: phrase(c, 'trouble.word.' + T.kind), done: String(T.done), need: String(T.need) });
  const stood = (c.player as { stood?: { realm: string; k: number } }).stood;
  if (!stood) return null;
  const [bx, by] = stood.realm.split(',').map(Number) as [number, number];
  const R = c.world.society.realmAt(bx, by), d = Math.ceil(c.chronicle.electionDay(R, stood.k) - today(c));
  return d > 0 && d <= 7 ? phrase(c, 'away.choosing', { realm: R.name, days: d === 1 ? 'a day' : d + ' days' }) : null;
}
/** The road: the destiny aimed at, how far along, and its next step. */
function roadLine(c: GameContext): string | null {
  const s = (c.player as { destiny?: DestinyState }).destiny;
  if (!s?.id) return null;
  const aim = aimOf(c);
  if (!aim) return null;
  const D = stepsFor(c.version)[aim], m = s.marks[aim] ?? {};
  const next = D.steps.find((x) => m[x.id] === undefined);
  if (!next) return null;
  return phrase(c, 'away.road', { goal: D.goal, done: String(D.steps.filter((x) => m[x.id] !== undefined).length), all: String(D.steps.length), next: next.word });
}
/** The one tap: the most useful thing the game would offer now, by its stakes. */
function bestOffer(c: GameContext): Offer | null {
  const foe = foeHere(c);
  if (foe === 'on') return null;
  const pool = curationPool(c, null, false, foe).filter((o) => acceptable(c, o));
  return pool.sort((a, b) => stake(c, b) - stake(c, a))[0] ?? null;
}

function card(c: GameContext, B: Back): Line[] {
  const facts = [jobsLine(c, B), lostLine(c, B), wordLine(c), realmLine(c), newsLine(c, B), roadLine(c)].filter((x): x is string => !!x);
  const out: Line[] = [{ t: 'event', s: phrase(c, 'away.head', { span: spanWords(B.gap) }) }];
  for (const f of facts.slice(0, CARD_LINES - 2)) out.push({ t: 'event', s: cap(f) });
  const o = bestOffer(c);
  if (o) {
    const what = o.say && /\bcould try\b/i.test(o.say) ? o.say : phrase(c, 'away.try', { cmd: o.cmd + (o.note ? ' (' + o.note + ')' : '') });
    out.push({ t: 'suggest', s: phrase(c, 'away.tap', { what }), opts: [o.cmd] });
  }
  st(c).cards = (st(c).cards ?? 0) + 1;
  return out;
}

function tick(c: GameContext): Line[] {
  if (!on(c)) return [];
  notice(c);
  const s = st(c), B = s.back;
  delete s.back;
  s.last = c.clock.now();
  return B && B.turn === (c.player.turn ?? 0) ? card(c, B) : [];
}

export const awaySystem: System = {
  id: 'away',
  description: 'Sessions for real people (version 51): back after a break, the jobs you hold have waited, and a card says what happened.',
  tick,
};
