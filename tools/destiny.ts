/**
 * Destiny runs (review rounds 11 to 20): a player who only taps sets their heart on a destiny and plays about a week
 * (5,000 turns). Each run records when every step of every destiny was first reached, deaths, turns by kind and the
 * share of turns that were a tapped suggestion, so a round can say how often each destiny is reached and where the
 * runs that fail stall.
 *
 * Runs are deterministic (the sim's manual clock and public test key, the tapper seeded from its seed), so a round's
 * results file (`rounds/round-<n>.json`) names each run by seed, destiny and bot seed, and the site build replays the
 * best one to draw the Destiny run page (`destinyPages`).
 *
 *   npm run destiny -- --round 11 --runs 20          # 20 runs per destiny, into rounds/round-11.json
 *   npm run destiny -- --round 11 --runs 2 --turns 500 --jobs 2
 */
import { simulate } from './sim.js';
import type { Registry } from '../engine/packs.js';
import type { System } from '../engine/systems.js';
import type { TurnResult } from '../engine/index.js';
import { DESTINIES, stepsFor, type DestinyState } from '../systems/destiny.js';
import { beset } from '../systems/survival.js';

/** The steps as the newest game asks them. */
const STEPS = stepsFor(Infinity);

export const RUN_TURNS = 5000;

/** What a turn was spent on, by its first word. */
export const KINDS: [string, RegExp][] = [
  ['moving', /^(?:go|n|s|e|w|u|d|north|south|east|west|up|down|travel|walk|ride|sail|climb|enter|leave)\b/],
  ['fighting', /^(?:attack|shoot|flee|fight|hit|use)\b/],
  ['people', /^(?:talk|ask|accept|quests|give|woo|marry|adopt|heir|family|propose|stand|seek)\b/],
  ['earning', /^(?:work|train|collect|bounties|sell|buy|wares|pay)\b/],
  ['making', /^(?:make|compose|build|plant|harvest|brew|forage)\b/],
  ['body', /^(?:eat|drink|sleep|rest|wait|refuel|feed)\b/],
  ['looking', /^(?:look|examine|search|read|take|status|journal|map|where)\b/],
];
export const kindOf = (cmd: string) => KINDS.find(([, re]) => re.test(cmd.toLowerCase()))?.[0] ?? 'other';

export interface DestinyRun {
  seed: string; destiny: string; botSeed: number; turns: number;
  /** Turn (counted from 1) each step was first reached, for every destiny. */
  marks: Record<string, Record<string, number>>;
  /** Turn the run reached its own destiny. */
  reached: number | null;
  /** The first step of its own destiny not reached (for runs that fail). */
  stalled: string | null;
  deaths: number; deathTurns: number[]; causes: Record<string, number>; version?: number;
  kinds: Record<string, number>;
  /** Turns spent in a fight: something at you, or an attack or flight of your own (round 14, try 5). */
  fight?: number;
  /** Turns that were a tap of something the game offered (the rest are the opening and looks when nothing was offered). */
  tapped: number;
  /** Journal kinds after the destiny was reached (what happened next). */
  after: Record<string, number>;
  failures: string[];
  ms: number;
}

/** One run. `record` sees every turn (for the Destiny run page). */
export async function playDestiny(o: { registry: Registry; systems: System[]; seed: string; destiny: string; turns?: number; botSeed: number; story?: 'on' | 'off'; bot?: string; record?: (t: number, input: string, r: TurnResult, game?: any) => void }): Promise<DestinyRun> {
  const t0 = Date.now(), turns = o.turns ?? RUN_TURNS;
  const marks: Record<string, Record<string, number>> = {};
  const kinds: Record<string, number> = {};
  const deathTurns: number[] = [];
  const causes: Record<string, number> = {};
  const after: Record<string, number> = {};
  let version: number | undefined;
  let fight = 0, tapped = 0, reached: number | null = null, offered: string[] = [], deaths = 0, atReach: Record<string, number> | null = null;
  const jkinds = new Set<string>();
  const report = await simulate({
    registry: o.registry, systems: o.systems, seed: o.seed, bot: o.bot ?? 'tapper', turns, botSeed: o.botSeed, opening: ['destiny ' + o.destiny, ...(o.story ? ['storyteller ' + o.story] : [])], checkEvery: 500, lazySave: true,
    record: (t, input, r, game) => {
      o.record?.(t, input, r, game);
      if (offered.includes(input)) tapped++;
      offered = r.messages.flatMap((m) => (m.kind === 'text' && m.options?.length ? m.options : []));
      const k = kindOf(input); kinds[k] = (kinds[k] ?? 0) + 1;
      // what each death was of, as the game said it ("You die, of bitter cold.")
      for (const m of r.messages) if (m.kind === 'text') for (const d of m.text.matchAll(/You die, (?:of |by |from )?([^.]+)\./g)) causes[d[1]!] = (causes[d[1]!] ?? 0) + 1;
      if (!game) return;
      let at = false; try { at = beset(game.ctx); } catch { /* no body yet */ }
      if (at || k === 'fighting') fight++;
      version ??= game.version;
      const p = game.player as typeof game.player & { destiny?: DestinyState; deaths?: number };
      for (const [d, m] of Object.entries(p.destiny?.marks ?? {})) for (const s of Object.keys(m)) { const x = (marks[d] ??= {}); x[s] ??= t + 1; }
      const own = STEPS[o.destiny as keyof typeof STEPS], last = own.steps[own.steps.length - 1]!.id;
      if (reached === null && marks[o.destiny]?.[last] !== undefined) reached = marks[o.destiny]![last]!;
      const tally = (p.tally ?? {}).death ?? 0;
      if (tally > deaths) { for (let i = deaths; i < tally; i++) deathTurns.push(t + 1); deaths = tally; }
      // what happened after the destiny: the journal keeps only its start and newest entry, so count by its tally
      // (the tally also keeps turn stamps for hints, so only kinds that have been journal entries count)
      for (const e of p.journal ?? []) jkinds.add(e.kind);
      const tl = p.tally ?? {};
      if (reached !== null && !atReach) atReach = { ...tl };
      if (atReach) for (const [k, n] of Object.entries(tl)) if (jkinds.has(k) && k !== 'destiny' && n > (atReach[k] ?? 0)) after[k] = n - (atReach[k] ?? 0);
    },
  });
  const own = STEPS[o.destiny as keyof typeof STEPS];
  // where a run that fell short stopped: the step after the furthest one it reached (steps can come out of order)
  const furthest = own.steps.reduce((n, s, i) => (marks[o.destiny]?.[s.id] !== undefined ? i : n), -1);
  const stalled = reached === null ? own.steps[furthest + 1]?.id ?? null : null;
  return { seed: o.seed, destiny: o.destiny, botSeed: o.botSeed, turns, marks, reached, stalled, deaths, deathTurns, causes, version, kinds, fight, tapped, after, failures: report.failures, ms: Date.now() - t0 };
}

/** The runs of a round: `runs` per destiny, on seeds named for the round. */
export function plan(round: number, runs: number): { seed: string; destiny: string; botSeed: number }[] {
  const out: { seed: string; destiny: string; botSeed: number }[] = [];
  for (let k = 0; k < runs; k++) for (const d of DESTINIES) out.push({ seed: 'r' + round + '-' + d + '-' + k, destiny: d, botSeed: round * 100003 + k * 101 + DESTINIES.indexOf(d) });
  return out;
}

const median = (xs: number[]) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return s[Math.floor((s.length - 1) / 2)]!; };

export interface RoundSummary {
  round: number; turns: number; runs: number; version?: number;
  /** The version whose goals the runs were measured against, where it differs from the game's (round 14's goals changed after its runs). */
  goals?: number;
  destinies: Record<string, { runs: number; reached: number; rate: number; steps: Record<string, { reached: number; median: number | null }>; stalls: Record<string, number>; deaths: number; after: Record<string, number> }>;
  kinds: Record<string, number>; fightShare?: number; tappedShare: number; deathsPerRun: number; causes?: Record<string, number>; failures: string[];
  best: { seed: string; destiny: string; botSeed: number; reached: number } | null;
}

/** What a round's runs come to. */
export function summarise(round: number, runs: DestinyRun[]): RoundSummary {
  const destinies: RoundSummary['destinies'] = {};
  const kinds: Record<string, number> = {};
  let tapped = 0, turns = 0, deaths = 0, fight = 0;
  for (const d of DESTINIES) {
    const rs = runs.filter((r) => r.destiny === d);
    const steps: Record<string, { reached: number; median: number | null }> = {};
    for (const s of STEPS[d].steps) { const ts = rs.map((r) => r.marks[d]?.[s.id]).filter((x): x is number => x !== undefined); steps[s.id] = { reached: ts.length, median: median(ts) }; }
    const stalls: Record<string, number> = {}, after: Record<string, number> = {};
    for (const r of rs) { if (r.stalled) stalls[r.stalled] = (stalls[r.stalled] ?? 0) + 1; for (const [k, n] of Object.entries(r.after)) after[k] = (after[k] ?? 0) + n; }
    const reached = rs.filter((r) => r.reached !== null).length;
    destinies[d] = { runs: rs.length, reached, rate: rs.length ? reached / rs.length : 0, steps, stalls, deaths: rs.reduce((a, r) => a + r.deaths, 0), after };
  }
  const causes: Record<string, number> = {};
  for (const r of runs) {
    for (const [k, n] of Object.entries(r.kinds)) kinds[k] = (kinds[k] ?? 0) + n; tapped += r.tapped; turns += r.turns; deaths += r.deaths; fight += r.fight ?? 0;
    for (const [k, n] of Object.entries(r.causes ?? {})) causes[k] = (causes[k] ?? 0) + n;
  }
  // the best run: of the destinies reached least often, the run that got there soonest (and died least), so the Destiny
  // run page shows the hardest story that has an end
  const rate = (d: string) => destinies[d]?.rate ?? 1;
  const won = runs.filter((r) => r.reached !== null).sort((a, b) => rate(a.destiny) - rate(b.destiny) || a.reached! - b.reached! || a.deaths - b.deaths);
  const b = won[0];
  return {
    round, turns: runs[0]?.turns ?? 0, runs: runs.length, version: runs[0]?.version, destinies, kinds, fightShare: turns ? fight / turns : 0, tappedShare: turns ? tapped / turns : 0, deathsPerRun: runs.length ? deaths / runs.length : 0, causes,
    failures: runs.flatMap((r) => r.failures.map((f) => r.seed + ': ' + f)).slice(0, 20),
    best: b ? { seed: b.seed, destiny: b.destiny, botSeed: b.botSeed, reached: b.reached! } : null,
  };
}
