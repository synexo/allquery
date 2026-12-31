/**
 * The fork test: do the game's choices change anything?
 *
 * A playtest log can't show whether a choice mattered, because the tapper takes the first tap. This plays the tapper on a
 * world (by default the lineage playtest: the same world, destiny and bot seed as `npm run playtest`), finds choice points
 * (turns where one line offers two or more taps that start with `choose `), and at each of a few of them plays one
 * branch per answer: the same game followed by that answer, then the tapper for `after` turns. It then says what a player
 * could see differ between the branches (lines, journal, tallies, destiny marks, purse, what people think of them, deeds,
 * the scenes shown) and whether the state later play reads differs.
 *
 * Branches are made by replay: the run is played again from the start with the tapper choosing as it did (its choice is
 * worked out and checked against the recorded command every turn, so its random draws stay in step), the answer forced
 * at the fork, and the tapper after. Replaying the recorded commands must give the same lines up to the fork; if it
 * doesn't, the run is not deterministic and the test stops (`ForkMismatch`). A save and reload would be cheaper but isn't
 * exact (some things are kept per game in memory), so it isn't used. The branch of the base run's own answer is the base run.
 *
 *   npm run fork -- --points 6 --from 200 --to 1500 --after 200 --out fork.md
 */
import { simulate, BOTS, type Bot } from './sim.js';
import { lineOf, PLAYTEST_SEED, playtestPlan } from './playtest.js';
import type { Registry } from '../engine/packs.js';
import type { System } from '../engine/systems.js';
import type { TurnResult } from '../engine/index.js';
import { localCurrency, playerAccount, worthIn } from '../engine/economy.js';

/** The world, destiny and bot seed a fork test plays (the lineage playtest by default). */
export interface ForkWorld { seed: string; destiny: string; botSeed: number; story?: 'on' | 'off' }

/** The lineage playtest's world (tools/playtest.ts). */
export function playtestWorld(destiny = 'lineage'): ForkWorld {
  const j = playtestPlan().find((p) => p.destiny === destiny);
  if (!j) throw new Error('No playtest destiny "' + destiny + '"');
  return { seed: PLAYTEST_SEED, destiny: j.destiny, botSeed: j.botSeed };
}

/** What the player had at the end of a branch, beside what they had at the fork. */
export interface Outcome {
  purse: number; currency: string;
  /** Journal entries written after the fork, as `kind: text`. */
  journal: string[];
  /** Tally counts gained after the fork, by kind (turn stamps left out). */
  tally: Record<string, number>;
  /** Destiny steps first marked after the fork, as `destiny.step`. */
  marks: string[];
  /** What people think of the player, for everyone whose opinion changed after the fork: name (or id) to value. */
  opinions: Record<string, number>;
  /** What everyone who has an opinion of the player holds at the end, by name (or id). */
  held: Record<string, number>;
  /** Deeds written by the player after the fork, by act (and form). */
  deeds: Record<string, number>;
}

/** One turn as recorded: the command and the lines it got (pictures as their words). */
export interface Rec {
  input: string; lines: string[];
  /** In a branch: the state later play reads, as it stands after this turn (opinions held, deeds and marks since the fork, purse). */
  state?: string;
}

export interface Branch {
  answer: string;
  /** True when this branch is the base run itself (its answer was the tapper's own). */
  base: boolean;
  /** The turns from the fork on: the answer's turn first. */
  turns: Rec[];
  outcome: Outcome;
}

export interface ChoicePoint {
  /** The turn (counted from 0) whose result offered the choice; the fork is the next turn. */
  turn: number;
  /** The line that offered the answers. */
  offer: string;
  answers: string[];
  /** What the base run did at the fork. */
  took: string;
}

export interface PointResult extends ChoicePoint {
  branches: Branch[];
  /** Per branch: lines it saw that no other branch saw (pictures left out), all of them and those after the first 3 turns. */
  unique: { all: number; late: number; lateMasked: number; sample: string[] }[];
  /** Turns after the fork until the branches' commands first differ (Infinity if never). */
  cmdSplit: number;
  /** Lines differ after the first 3 turns (exact text). */
  real: boolean;
  /** The same, with every number masked (a purse sum alone doesn't count). */
  realMasked: boolean;
  /** The state later play reads differs: opinions, deeds, marks, purse or tallies. */
  stateDiffers: boolean;
  /** Which of those differ. */
  stateWhat: string[];
  /** How much: the purse's spread, the largest gap in any one person's opinion, and whether deeds or marks differ. */
  gap: { purse: number; opinion: number; deeds: boolean; marks: boolean };
  /** A lasting difference: deeds or marks differ, or someone's opinion by OPINION_GAP or more. */
  lasting: boolean;
  /** The answer's own effect: the state later play reads differs while every branch still takes the same commands (at
   * the last turn before they split, or the last turn if they never do), so it isn't knock-on from walking elsewhere. */
  direct: boolean;
  /** The answer's own effect, measured as `gap` is (deeds, marks, the largest opinion gap, the purse spread). */
  own: { purse: number; opinion: number; deeds: boolean; marks: boolean };
  /** The answer's own effect is lasting: deeds or marks differ, or an opinion by OPINION_GAP or more, before the split. */
  ownLasting: boolean;
  /** Offers differ in the first 3 turns after the answer (the player is given something else to do). */
  offersDiffer: boolean;
}

/** An opinion gap this big or more between branches counts as lasting (a scene's like is usually 2 to 8). */
export const OPINION_GAP = 5;

export class ForkMismatch extends Error {}

/** The answers a result offers: the `choose ` taps of the last line with two or more. */
export function choiceIn(r: { messages: TurnResult['messages'] }): { offer: string; answers: string[] } | null {
  let out: { offer: string; answers: string[] } | null = null;
  for (const m of r.messages) {
    if (m.kind !== 'text' || !m.options?.length) continue;
    const answers = [...new Set(m.options.filter((o) => o.startsWith('choose ')))];
    if (answers.length >= 2) out = { offer: m.text, answers };
  }
  return out;
}

/** Up to `k` points spread over [from, to]: the first candidate in each of k equal windows, then the nearest left over. */
export function spread(cands: number[], k: number, from: number, to: number): number[] {
  const inside = cands.filter((t) => t >= from && t <= to);
  if (inside.length <= k) return inside;
  const span = (to - from + 1) / k, out = new Set<number>();
  for (let i = 0; i < k; i++) { const lo = from + i * span, hi = lo + span; const t = inside.find((x) => x >= lo && x < hi); if (t !== undefined) out.add(t); }
  for (let i = 0; out.size < k && i < inside.length; i++) { const mid = inside[Math.floor((i * inside.length) / k)]!; out.add(mid); }
  for (const t of inside) { if (out.size >= k) break; out.add(t); }
  return [...out].sort((a, b) => a - b).slice(0, k);
}

const isPicture = (l: string) => l.startsWith('(picture) ');
const mask = (l: string) => l.replace(/\d+/g, '#');

interface Snap { logN: number; turn: number; tally: Record<string, number>; marks: Set<string> }

function snapOf(game: any): Snap {
  const p = game.player;
  const marks = new Set<string>();
  for (const [d, m] of Object.entries(p.destiny?.marks ?? {})) for (const s of Object.keys(m as object)) marks.add(d + '.' + s);
  return { logN: game.ctx.store.log.length, turn: p.turn ?? 0, tally: { ...(p.tally ?? {}) }, marks };
}

/** Whose opinion a prop is on, by name where the room's person can be found. */
function nameOf(game: any, id: string): string {
  try {
    const key = id.startsWith('actor@') ? id.slice(6) : '';
    const [x, y, z] = key.split(',').map(Number) as [number, number, number];
    const a = game.ctx.world.room(x, y, z ?? 0)?.actor;
    if (a?.name) return a.name + ' (' + key + ')';
  } catch { /* not a room's person */ }
  return id;
}

function outcomeOf(game: any, at: Snap): Outcome {
  const c = game.ctx, p = game.player, pid = p.id as string;
  const currency = localCurrency(c), purse = worthIn(c, playerAccount(pid), currency);
  const journal = (p.journal ?? []).filter((e: { turn: number }) => e.turn > at.turn).map((e: { kind: string; text: string }) => e.kind + ': ' + e.text);
  const tally: Record<string, number> = {};
  const jk = new Set((p.journal ?? []).map((e: { kind: string }) => e.kind));
  for (const [k, n] of Object.entries((p.tally ?? {}) as Record<string, number>)) {
    const d = n - (at.tally[k] ?? 0);
    // turn stamps (a hint's last turn) move with the turn count: keep counts only
    if (d > 0 && (jk.has(k) || d <= 50) && !(n > 50 && Math.abs(n - (p.turn ?? 0)) <= 60 && !jk.has(k))) tally[k] = d;
  }
  const marks: string[] = [];
  for (const [d, m] of Object.entries(p.destiny?.marks ?? {})) for (const s of Object.keys(m as object)) if (!at.marks.has(d + '.' + s)) marks.push(d + '.' + s);
  const opinions: Record<string, number> = {}, deeds: Record<string, number> = {};
  const log = c.store.log as { op: string; id?: string; prop?: string; value?: unknown; act?: string; form?: string; who?: string }[];
  const held: Record<string, number> = {}, ids = new Map<string, number>();
  for (let i = 0; i < log.length; i++) { const d = log[i]!; if (d.op === 'set' && d.prop === 'opinion:' + pid && d.id) ids.set(d.id, Number(d.value)); }
  for (const [id, v] of ids) held[nameOf(game, id)] = v;
  for (let i = at.logN; i < log.length; i++) {
    const d = log[i]!;
    if (d.op === 'set' && d.prop === 'opinion:' + pid && d.id) opinions[nameOf(game, d.id)] = Number(d.value);
    if (d.op === 'deed' && d.who === pid) { const k = d.act + (d.form ? '/' + d.form : ''); deeds[k] = (deeds[k] ?? 0) + 1; }
  }
  return { purse, currency, journal, tally, marks: marks.sort(), opinions, held, deeds };
}

interface PlayOpts { registry: Registry; systems: System[]; world: ForkWorld }

interface Played { recs: Rec[]; offers: Map<number, { offer: string; answers: string[] }>; ends: Map<number, Outcome> }

/**
 * One run of `turns` turns. With `script`, the bot is the tapper checked against the script before `fork`, the answer at
 * `fork`, and the tapper after; only the turns from `fork` on are kept, with the outcome at the end. Without it (the base
 * run), every turn is kept, and for each choice offered between `from` and `to` the outcome `after` turns past its fork.
 */
async function play(o: PlayOpts & { turns: number; from?: number; to?: number; after?: number; script?: { inputs: string[]; lines: string[][]; fork: number; answer: string } }): Promise<Played> {
  const recs: Rec[] = [];
  const offers = new Map<number, { offer: string; answers: string[] }>(), snaps = new Map<number, Snap>(), ends = new Map<number, Outcome>();
  const s = o.script, after = o.after ?? 0;
  let mismatch: string | null = null;
  // a branch's state, kept up turn by turn from the log as it grows
  const held = new Map<string, number>(), deeds: Record<string, number> = {};
  let seen = 0;
  const tapper = BOTS.tapper!;
  if (s) {
    const bot: Bot = (st) => {
      // the tapper chooses every turn, so its random draws stay in step with the run's
      const own = tapper(st);
      if (st.turn < s.fork) {
        if (own !== s.inputs[st.turn]) mismatch ??= 'the tapper chose "' + own + '" at turn ' + st.turn + ', the run tapped "' + s.inputs[st.turn] + '"';
        return s.inputs[st.turn]!;
      }
      return st.turn === s.fork ? s.answer : own;
    };
    // under the tapper's own name: the sim names the player for its bot, and the player's id goes into the world's draws
    BOTS.tapper = bot;
  }
  try {
    await simulate({
      registry: o.registry, systems: o.systems, seed: o.world.seed, bot: 'tapper', turns: o.turns, botSeed: o.world.botSeed,
      opening: ['destiny ' + o.world.destiny, ...(o.world.story ? ['storyteller ' + o.world.story] : [])], checkEvery: 500, lazySave: true,
      record: (t, input, r, game) => {
        const lines = r.messages.map(lineOf);
        if (s && t < s.fork) {
          if (input !== s.inputs[t]) mismatch ??= 'turn ' + t + ' typed "' + input + '", the run "' + s.inputs[t] + '"';
          else if (lines.join('\n') !== s.lines[t]!.join('\n')) {
            const i = lines.findIndex((l, j) => l !== s.lines[t]![j]);
            mismatch ??= 'turn ' + t + ' ("' + input + '") gave other lines than the run did: "' + (lines[i] ?? '(none)') + '" where the run had "' + (s.lines[t]![i] ?? '(none)') + '"';
          }
          if (t === s.fork - 1 && game) snaps.set(t, snapOf(game));
          return;
        }
        if (!game || !s) recs.push({ input, lines });
        if (!game) return;
        if (s) {
          const at = snaps.get(s.fork - 1)!, log = game.ctx.store.log as { op: string; id?: string; prop?: string; value?: unknown; act?: string; form?: string; who?: string }[], pid = game.player.id as string;
          for (; seen < log.length; seen++) {
            const d = log[seen]!;
            if (d.op === 'set' && d.prop === 'opinion:' + pid && d.id) held.set(d.id, Number(d.value));
            if (seen >= at.logN && d.op === 'deed' && d.who === pid) { const k = d.act + (d.form ? '/' + d.form : ''); deeds[k] = (deeds[k] ?? 0) + 1; }
          }
          const marks: string[] = [];
          for (const [dd, m] of Object.entries((game.player as { destiny?: { marks?: Record<string, object> } }).destiny?.marks ?? {})) for (const st of Object.keys(m)) if (!at.marks.has(dd + '.' + st)) marks.push(dd + '.' + st);
          const purse = worthIn(game.ctx, playerAccount(pid), localCurrency(game.ctx));
          recs.push({ input, lines, state: JSON.stringify({ o: [...held].sort(), d: Object.entries(deeds).sort(), m: marks.sort(), p: purse }) });
          if (t === s.fork + after) ends.set(s.fork, outcomeOf(game, at));
          return;
        }
        const offer = choiceIn(r);
        if (offer && t >= (o.from ?? 0) && t <= (o.to ?? Infinity)) { offers.set(t, offer); snaps.set(t, snapOf(game)); }
        const c = t - 1 - after;
        if (snaps.has(c)) { ends.set(c + 1, outcomeOf(game, snaps.get(c)!)); snaps.delete(c); }
      },
    });
  } finally { BOTS.tapper = tapper; }
  if (mismatch) throw new ForkMismatch('the replay is not deterministic: ' + mismatch);
  return { recs, offers, ends };
}

export interface ForkOptions {
  registry: Registry; systems: System[];
  world?: ForkWorld;
  /** Choice points to fork at (default 6). */
  points?: number;
  /** Look for points between these turns (default 200 and 1500). */
  from?: number; to?: number;
  /** Turns played after the fork in each branch (default 200). */
  after?: number;
  /** Play branches (defaults to playing them here, one after another); scripts/fork.ts runs them in workers. */
  runBranches?: (jobs: BranchJob[]) => Promise<Branch[][]>;
  log?: (s: string) => void;
}

/** What a worker needs to play the branches of one point. */
export interface BranchJob { world: ForkWorld; inputs: string[]; lines: string[][]; fork: number; answers: string[]; after: number }

/** Play the branches of one point (each a replay from the start, checked against the run up to the fork). */
export async function playBranches(o: { registry: Registry; systems: System[] } & BranchJob): Promise<Branch[]> {
  const out: Branch[] = [];
  for (const answer of o.answers) {
    const r = await play({ registry: o.registry, systems: o.systems, world: o.world, turns: o.fork + o.after + 1, after: o.after, script: { inputs: o.inputs, lines: o.lines, fork: o.fork, answer } });
    out.push({ answer, base: false, turns: r.recs, outcome: r.ends.get(o.fork)! });
  }
  return out;
}

export interface ForkReport { world: ForkWorld; after: number; from: number; to: number; candidates: number; points: PointResult[]; ms: number; replays: number }

/** Compare the branches of one point. */
export function compare(cp: ChoicePoint, branches: Branch[]): PointResult {
  const sets = branches.map((b) => {
    const all = new Set<string>(), late = new Set<string>(), lateM = new Set<string>();
    b.turns.forEach((t, i) => { for (const l of t.lines) { if (isPicture(l)) continue; all.add(l); if (i > 3) { late.add(l); lateM.add(mask(l)); } } });
    return { all, late, lateM };
  });
  const uniq = (i: number, k: 'all' | 'late' | 'lateM') => [...sets[i]![k]].filter((l) => sets.every((o, j) => j === i || !o[k].has(l)));
  const unique = branches.map((_, i) => { const a = uniq(i, 'all'); return { all: a.length, late: uniq(i, 'late').length, lateMasked: uniq(i, 'lateM').length, sample: a.slice(0, 4) }; });
  let cmdSplit = Infinity;
  const n = Math.min(...branches.map((b) => b.turns.length));
  for (let i = 1; i < n; i++) if (new Set(branches.map((b) => b.turns[i]!.input)).size > 1) { cmdSplit = i; break; }
  const key = (o: Outcome) => ({ opinions: JSON.stringify(Object.entries(o.held).sort()), deeds: JSON.stringify(Object.entries(o.deeds).sort()), marks: JSON.stringify(o.marks), purse: String(o.purse), tallies: JSON.stringify(Object.entries(o.tally).sort()) });
  const keys = branches.map((b) => key(b.outcome));
  const stateWhat = (Object.keys(keys[0]!) as (keyof ReturnType<typeof key>)[]).filter((k) => new Set(keys.map((x) => x[k])).size > 1);
  const purses = branches.map((b) => b.outcome.purse);
  const people = new Set(branches.flatMap((b) => Object.keys(b.outcome.held)));
  let opinion = 0;
  for (const who of people) {
    const vs = branches.map((b) => b.outcome.held[who] ?? 0);
    opinion = Math.max(opinion, Math.max(...vs) - Math.min(...vs));
  }
  const lastSame = Math.min(n, cmdSplit) - 1;
  const direct = lastSame >= 0 && new Set(branches.map((b) => b.turns[lastSame]?.state ?? '')).size > 1;
  const states = branches.map((b) => JSON.parse(b.turns[Math.max(0, lastSame)]?.state ?? '{"o":[],"d":[],"m":[],"p":0}') as { o: [string, number][]; d: [string, number][]; m: string[]; p: number });
  const who = new Set(states.flatMap((x) => x.o.map(([k]) => k)));
  let ownOp = 0;
  for (const w of who) { const vs = states.map((x) => x.o.find(([k]) => k === w)?.[1] ?? 0); ownOp = Math.max(ownOp, Math.max(...vs) - Math.min(...vs)); }
  const own = { purse: Math.max(...states.map((x) => x.p)) - Math.min(...states.map((x) => x.p)), opinion: ownOp, deeds: new Set(states.map((x) => JSON.stringify(x.d))).size > 1, marks: new Set(states.map((x) => JSON.stringify(x.m))).size > 1 };
  const tapsOf = (t: Rec) => t.lines.filter((l) => /  \[[^\]]+\]$/.test(l)).map((l) => l.replace(/^.*  \[/, '[')).join(' ');
  let offersDiffer = false;
  for (let i = 0; i < Math.min(n, 4); i++) if (new Set(branches.map((b) => tapsOf(b.turns[i]!))).size > 1) offersDiffer = true;
  const gap = { purse: Math.max(...purses) - Math.min(...purses), opinion, deeds: stateWhat.includes('deeds'), marks: stateWhat.includes('marks') };
  return { ...cp, branches, unique, cmdSplit, real: unique.some((u) => u.late > 0), realMasked: unique.some((u) => u.lateMasked > 0), stateDiffers: stateWhat.length > 0, stateWhat, gap, lasting: gap.deeds || gap.marks || gap.opinion >= OPINION_GAP, direct, own, ownLasting: own.deeds || own.marks || own.opinion >= OPINION_GAP, offersDiffer };
}

/** The base run and its choice points (the first step of a fork test). */
export async function basePoints(o: { registry: Registry; systems: System[]; world: ForkWorld; points: number; from: number; to: number; after: number }): Promise<{ base: Played; points: ChoicePoint[]; jobs: BranchJob[]; candidates: number }> {
  // long enough to give every point's own answer its `after` turns
  const base = await play({ registry: o.registry, systems: o.systems, world: o.world, turns: o.to + o.after + 2, from: o.from, to: o.to, after: o.after });
  const inputs = base.recs.map((r) => r.input), lines = base.recs.map((r) => r.lines);
  const cands = [...base.offers.keys()].sort((a, b) => a - b);
  const chosen = spread(cands, o.points, o.from, o.to);
  const points: ChoicePoint[] = chosen.map((t) => { const c = base.offers.get(t)!; return { turn: t, offer: c.offer, answers: c.answers, took: inputs[t + 1]! }; });
  const jobs: BranchJob[] = points.map((p) => ({ world: o.world, inputs: inputs.slice(0, p.turn + 1), lines: lines.slice(0, p.turn + 1), fork: p.turn + 1, answers: p.answers, after: o.after }));
  return { base, points, jobs, candidates: cands.length };
}

/** The whole fork test. */
export async function forkTest(o: ForkOptions): Promise<ForkReport> {
  const t0 = Date.now(), log = o.log ?? (() => {});
  const world = o.world ?? playtestWorld();
  const k = o.points ?? 6, from = o.from ?? 200, to = o.to ?? 1500, after = o.after ?? 200;
  const { base, points, jobs, candidates } = await basePoints({ registry: o.registry, systems: o.systems, world, points: k, from, to, after });
  log('base run: ' + base.recs.length + ' turns, ' + candidates + ' choice points between turns ' + from + ' and ' + to + '; forking at turns ' + points.map((p) => p.turn + 2).join(', ') + ' (' + jobs.reduce((n, j) => n + j.answers.length, 0) + ' replays)');
  const played = o.runBranches ? await o.runBranches(jobs) : await (async () => {
    const out: Branch[][] = [];
    for (const j of jobs) { log('  turn ' + (j.fork + 1) + ': ' + j.answers.join(', ')); out.push(await playBranches({ registry: o.registry, systems: o.systems, ...j })); }
    return out;
  })();
  const results = points.map((p, i) => {
    // the replay of the run's own answer must be the run itself, after the fork too
    const f = p.turn + 1, branches = played[i]!;
    for (const b of branches) {
      if (b.answer !== p.took) continue;
      b.base = true;
      const want = base.recs.slice(f, f + after + 1);
      const k = b.turns.findIndex((x, j) => x.input !== want[j]?.input || x.lines.join('\n') !== want[j]!.lines.join('\n'));
      if (k >= 0) throw new ForkMismatch('the replay of the run\'s own answer at turn ' + (f + 1) + ' parted from the run ' + k + ' turns after the fork');
    }
    return compare(p, branches);
  });
  return { world, after, from, to, candidates, points: results, ms: Date.now() - t0, replays: jobs.reduce((n, j) => n + j.answers.length, 0) };
}

const pct = (n: number, d: number) => (d ? Math.round((100 * n) / d) + '%' : 'n/a');
const brief = (r: Record<string, number>) => Object.entries(r).map(([k, v]) => k + ' ' + v).join(', ') || 'none';

/** The headline numbers. */
export function summary(r: ForkReport): { points: number; real: number; realMasked: number; state: number; lasting: number; direct: number; ownLasting: number; offers: number; line: string } {
  const n = r.points.length, count = (f: (p: PointResult) => boolean) => r.points.filter(f).length;
  const real = count((p) => p.real), realMasked = count((p) => p.realMasked), state = count((p) => p.stateDiffers), lasting = count((p) => p.lasting), direct = count((p) => p.direct), ownLasting = count((p) => p.ownLasting), offers = count((p) => p.offersDiffer);
  return {
    points: n, real, realMasked, state, lasting, direct, ownLasting, offers,
    line: n + ' choice points. Lines differ after the first 3 turns at ' + real + ' (' + pct(real, n) + '; ' + pct(realMasked, n) + ' with numbers masked). State later play reads differs ' + r.after + ' turns on at ' + state + ' (' + pct(state, n) + '), lastingly (deeds, marks, or an opinion ' + OPINION_GAP + '+ apart) at ' + lasting + ' (' + pct(lasting, n) + '). The answer\'s own effect, before the branches take different commands: state differs at ' + direct + ' (' + pct(direct, n) + '), lastingly at ' + ownLasting + ' (' + pct(ownLasting, n) + '); the taps offered differ in the first 3 turns at ' + offers + ' (' + pct(offers, n) + ').',
  };
}

/** A branch's state key in a few words. */
function stateWords(k: string | undefined): string {
  if (!k) return '(none)';
  const s = JSON.parse(k) as { o: [string, number][]; d: [string, number][]; m: string[]; p: number };
  return 'purse ' + s.p + ', deeds ' + (s.d.map(([a, n]) => a + (n > 1 ? ' x' + n : '')).join(', ') || 'none') + (s.m.length ? ', marks ' + s.m.join(', ') : '') + ', opinions summed ' + s.o.reduce((a, [, v]) => a + v, 0);
}

/** The report as markdown. */
export function forkMarkdown(r: ForkReport, title = 'Fork test'): string {
  const s = summary(r), out: string[] = [];
  out.push('# ' + title, '');
  out.push('World "' + r.world.seed + '", destiny ' + r.world.destiny + ', bot seed ' + r.world.botSeed + (r.world.story ? ', storyteller ' + r.world.story : '') + '. Choice points looked for between turns ' + r.from + ' and ' + r.to + ' (' + r.candidates + ' found); ' + r.points.length + ' forked, ' + r.after + ' turns after each fork, ' + r.replays + ' replays, ' + Math.round(r.ms / 1000) + ' s.', '');
  out.push('A choice point is a turn whose result offers two or more `choose ` taps on one line. Each branch is the same game with one answer tapped, then the tapper (80% the first tap of the last line with taps, 20% a random tap, with the same random draws) for the rest. Replays were checked line for line against the run up to the fork.', '');
  out.push('**' + s.line + '**', '');
  out.push('- *Real choice*: some branch shows a line (pictures left out) after the first 3 turns that no other branch shows. Differences can be knock-on: once the taps differ, the tapper walks another way, so the turn the commands first split is given too.');
  out.push('- *State*: opinions people hold, deeds written (by act and form), destiny marks, purse, tally counts gained since the fork. *Lasting*: deeds or marks differ, or one person\'s opinion is ' + OPINION_GAP + ' or more apart (a purse spread and tallies alone are not lasting).');
  out.push('- *Own effect*: the state (opinions, deeds, marks, purse) differs at the last turn before the branches\' commands split, or at the end if they never split. Once the commands split, the tapper is walking elsewhere, and differences after that may be knock-on rather than what the answer did. *Own lasting*: the own effect includes a deed, a mark, or an opinion ' + OPINION_GAP + '+ apart (not only a few coins or a point of liking). *Offers*: the taps offered in the answer\'s turn or the 3 after it differ.', '');
  out.push('| Turn | Answers | Offers differ | Commands split after | Own effect | Own lasting | Lines only in one branch (late) | Real | State differs in | Purse spread | Opinion gap | Lasting |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const p of r.points) out.push('| ' + (p.turn + 2) + ' | ' + p.answers.join(', ') + ' | ' + (p.offersDiffer ? 'yes' : 'no') + ' | ' + (p.cmdSplit === Infinity ? 'never' : p.cmdSplit + ' turns') + ' | ' + (p.direct ? 'yes (purse ' + p.own.purse + ', opinion ' + p.own.opinion + (p.own.deeds ? ', deeds' : '') + (p.own.marks ? ', marks' : '') + ')' : 'no') + ' | ' + (p.ownLasting ? 'yes' : 'no') + ' | ' + p.unique.map((u) => u.late).join(' / ') + ' | ' + (p.real ? 'yes' : 'no') + ' | ' + (p.stateWhat.join(', ') || 'nothing') + ' | ' + p.gap.purse + ' | ' + p.gap.opinion + ' | ' + (p.lasting ? 'yes' : 'no') + ' |');
  out.push('');
  for (const p of r.points) {
    out.push('## Turn ' + (p.turn + 2) + ': ' + p.answers.join(', '), '');
    out.push('> ' + p.offer.replace(/\n/g, ' '), '');
    const split = Math.min(p.cmdSplit, r.after + 1) - 1;
    out.push('The run itself tapped `' + p.took + '`. Commands first differ ' + (p.cmdSplit === Infinity ? 'never in ' + r.after + ' turns' : p.cmdSplit + ' turns after the fork') + '. State ' + (p.cmdSplit === Infinity ? 'at the end' : 'just before they split') + ': ' + p.branches.map((b) => '`' + b.answer + '` ' + stateWords(b.turns[split]?.state)).join('; ') + '.', '');
    p.branches.forEach((b, i) => {
      const u = p.unique[i]!, o = b.outcome;
      out.push('### `' + b.answer + '`' + (b.base ? ' (the run itself)' : ''), '');
      out.push('- The answer said: ' + (b.turns[0]?.lines.filter((l) => !isPicture(l)).slice(0, 3).map((l) => '"' + l.slice(0, 200) + '"').join(' ') || 'nothing'));
      out.push('- Lines no other branch saw: ' + u.all + ' (' + u.late + ' after the first 3 turns, ' + u.lateMasked + ' with numbers masked)' + (u.sample.length ? '; for example: ' + u.sample.map((l) => '"' + l.slice(0, 140) + '"').join('; ') : ''));
      out.push('- Purse: ' + o.purse + ' ' + o.currency + '. Deeds: ' + brief(o.deeds) + '. Marks: ' + (o.marks.join(', ') || 'none') + '.');
      out.push('- Opinions changed: ' + brief(o.opinions) + '.');
      out.push('- Tallies gained: ' + brief(o.tally) + '.');
      out.push('- Journal: ' + (o.journal.length ? o.journal.slice(0, 6).map((j) => '"' + j.slice(0, 120) + '"').join('; ') + (o.journal.length > 6 ? ' (and ' + (o.journal.length - 6) + ' more)' : '') : 'nothing new') + '.');
      const scenes = [...new Set(b.turns.flatMap((t) => t.lines.filter((l) => /\[[^\]]*choose /.test(l)).map((l) => l.replace(/\s+\[.*$/, '').slice(0, 90))))];
      out.push('- Scene setups shown: ' + scenes.length + (scenes.length ? ' (' + scenes.slice(0, 3).map((x) => '"' + x + '"').join('; ') + ')' : '') + '.', '');
    });
  }
  return out.join('\n') + '\n';
}
