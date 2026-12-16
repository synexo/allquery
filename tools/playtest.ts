/**
 * Playtest runs (rounds 15 to 20): one run per destiny, recorded turn by turn with everything the game sent back, for a
 * reviewer to read as a human playtester would. Each destiny has a fixed world, so a round's run can be set beside the
 * last round's in the same world; a fresh world can be added (`fresh`) so the fixed ones don't become the only test.
 *
 * The transcript is plain text: a header, then each turn as `[t] > command` and the lines the game sent, with pictures
 * as their words (`(picture) ...`) and suggestions with their taps (`[a | b]`). Repeats are folded (`fold`); the full
 * transcript is kept beside it.
 */
import type { Registry } from '../engine/packs.js';
import type { System } from '../engine/systems.js';
import type { Message } from '../engine/protocol.js';
import { DESTINIES, stepsFor } from '../systems/destiny.js';
import { playDestiny, type DestinyRun } from './destiny.js';

export interface PlaytestJob { seed: string; destiny: string; botSeed: number; fresh: boolean }

/** The fixed world of each destiny (the same every round), and a fresh one for a round when asked. */
export function playtestPlan(round: number, fresh = false): PlaytestJob[] {
  const out: PlaytestJob[] = DESTINIES.map((d, i) => ({ seed: 'playtest-' + d, destiny: d, botSeed: 15000 + i, fresh: false }));
  if (fresh) DESTINIES.forEach((d, i) => out.push({ seed: 'r' + round + '-fresh-' + d, destiny: d, botSeed: round * 1000 + i, fresh: true }));
  return out;
}

/** One message as a transcript line. */
export function lineOf(m: Message): string {
  if (m.kind === 'text') return (m.style === 'suggest' ? 'Suggest: ' : '') + m.text + (m.options?.length ? '  [' + m.options.join(' | ') + ']' : '');
  return '(picture) ' + m.alt;
}

/** The length of a picture's words that names the place (what follows changes with the hour and the weather). */
export const PICTURE_KEY = 50;
/**
 * Fold repeats out of a transcript: a line already shown earlier in the run (a picture: of the same place) is left out,
 * and the turn says how many were (`(3 lines as before)`). The most folded lines are listed at the end with their counts,
 * so a reader can still tell what repeats and how often.
 */
export function fold(lines: string[], keep = 60): string[] {
  const seen = new Set<string>(), count = new Map<string, number>(), out: string[] = [];
  let n = 0;
  const flush = () => { if (n) out.push('(' + n + ' line' + (n > 1 ? 's' : '') + ' as before)'); n = 0; };
  for (const l of lines) {
    if (!l || /^\[\d+\] > /.test(l)) { flush(); out.push(l); continue; }
    const k = l.startsWith('(picture) ') ? l.slice(0, PICTURE_KEY) : l;
    if (seen.has(k)) { n++; count.set(k, (count.get(k) ?? 0) + 1); continue; }
    seen.add(k); out.push(l);
  }
  flush();
  const top = [...count].sort((a, b) => b[1] - a[1]).slice(0, keep);
  return [...out, '', 'Lines left out as repeats, most often first (count, then the line; a picture by its start):', ...top.map(([k, c]) => c + ' x ' + k)];
}

/** Play one run and give its transcript and result. */
export async function playtest(o: { registry: Registry; systems: System[]; job: PlaytestJob; turns: number }): Promise<{ run: DestinyRun; text: string; full: string }> {
  const body: string[] = [];
  const run = await playDestiny({ registry: o.registry, systems: o.systems, seed: o.job.seed, destiny: o.job.destiny, botSeed: o.job.botSeed, turns: o.turns,
    record: (t, input, r) => {
      body.push('', '[' + (t + 1) + '] > ' + input);
      for (const m of r.messages) body.push(lineOf(m));
    } });
  const goal = stepsFor(run.version ?? 35)[o.job.destiny as keyof ReturnType<typeof stepsFor>];
  const steps = goal.steps.map((s) => '  ' + s.word + ': ' + (run.marks[o.job.destiny]?.[s.id] !== undefined ? 'turn ' + run.marks[o.job.destiny]![s.id] : 'not reached'));
  const head = [
    'Playtest run: destiny ' + o.job.destiny + ' (' + goal.goal + '), world "' + o.job.seed + '"' + (o.job.fresh ? ' (a fresh world)' : ' (the fixed world)') + ', generator v' + run.version + ', ' + run.turns + ' turns.',
    'The player only taps what the game suggests (a bot); the first command chooses the destiny.',
    'Destiny ' + (run.reached !== null ? 'fulfilled on turn ' + run.reached : 'not fulfilled') + '. Deaths: ' + run.deaths + '.',
    'Steps:', ...steps,
  ];
  const folded = 'Repeats are folded: a line already shown earlier in the run is left out, and the turn says how many were. The full run is in the -full file.';
  return { run, text: [...head, folded].join('\n') + '\n' + fold(body).join('\n') + '\n', full: head.join('\n') + '\n' + body.join('\n') + '\n' };
}
