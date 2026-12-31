/**
 * Playtest runs (rounds 15 to 20): one run per destiny, recorded turn by turn with everything the game sent back, for a
 * reviewer to read as a human playtester would. Every destiny plays in the same world (`PLAYTEST_SEED`), every round, so
 * rounds are compared by their reviewers' scores in one place that changes only as the game does.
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

export interface PlaytestJob { seed: string; destiny: string; botSeed: number; /** The storyteller on or off for an A/B run (typed after the destiny). */ story?: 'on' | 'off'; /** Round 34: the bot that plays (the tapper unless named: `chooser`). */ bot?: string }

/** The one world every playtest run plays in, every destiny and every round (Joseph, round 15). */
export const PLAYTEST_SEED = 'playtest';
/** One run per destiny, all in the same world, the same every round. */
export function playtestPlan(_round?: number): PlaytestJob[] {
  return DESTINIES.map((d, i) => ({ seed: PLAYTEST_SEED, destiny: d, botSeed: 15000 + i }));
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
  const run = await playDestiny({ registry: o.registry, systems: o.systems, seed: o.job.seed, destiny: o.job.destiny, botSeed: o.job.botSeed, turns: o.turns, ...(o.job.story ? { story: o.job.story } : {}), ...(o.job.bot ? { bot: o.job.bot } : {}),
    record: (t, input, r, game) => {
      // where the turn ended, for the automatic checks (tools/runcheck.ts)
      const pos = (game as { player?: { pos?: number[] } } | undefined)?.player?.pos;
      body.push('', '[' + (t + 1) + '] > ' + input + (pos ? '  @' + pos.join(',') : ''));
      for (const m of r.messages) body.push(lineOf(m));
    } });
  const goal = stepsFor(run.version ?? 35)[o.job.destiny as keyof ReturnType<typeof stepsFor>];
  const steps = goal.steps.map((s) => '  ' + s.word + ': ' + (run.marks[o.job.destiny]?.[s.id] !== undefined ? 'turn ' + run.marks[o.job.destiny]![s.id] : 'not reached'));
  const head = [
    'Playtest run: destiny ' + o.job.destiny + ' (' + goal.goal + '), world "' + o.job.seed + '", generator v' + run.version + ', ' + run.turns + ' turns.',
    o.job.bot === 'chooser' ? 'The player only taps what the game suggests (a bot that takes another tap than the first half the time, and passes over a tap it took three times in its last ten turns); the first command chooses the destiny.' : 'The player only taps what the game suggests (a bot); the first command chooses the destiny.',
    'Destiny ' + (run.reached !== null ? 'fulfilled on turn ' + run.reached : 'not fulfilled') + '. Deaths: ' + run.deaths + '.',
    'Steps:', ...steps,
  ];
  const folded = 'Repeats are folded: a line already shown earlier in the run is left out, and the turn says how many were. The full run is in the -full file.';
  return { run, text: [...head, folded].join('\n') + '\n' + fold(body).join('\n') + '\n', full: head.join('\n') + '\n' + body.join('\n') + '\n' };
}
