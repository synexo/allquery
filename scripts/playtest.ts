/**
 * Playtest runs for a review round (see tools/playtest.ts): one recorded run per destiny, all in one world.
 *
 *   npm run playtest -- --round 15 --out <dir>            # six runs, 2,000 turns each: <dir>/round-15-<destiny>.txt (repeats folded), -full.txt, .json and -checks.md (tools/runcheck.ts)
 *   --turns 500 for a quick look, --only skill,power, --jobs 4 (default: one per core but one)
 *   --bot chooser: play with the chooser (takes other taps than the first, bored by repeats) instead of the tapper
 *   --story on|off|ab: the storyteller on or off for every run, or each destiny both ways on the same seeds (A/B)
 */
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] ?? d : d; };
const here = fileURLToPath(import.meta.url);

if (args[0] === '--worker') {
  const { loadRegistry } = await import('../tools/packs.js');
  const { systems } = await import('../systems/index.js');
  const { playtest } = await import('../tools/playtest.js');
  const { checkRun, parseRun, report } = await import('../tools/runcheck.js');
  const reg = loadRegistry();
  const [jobs, turns, out, round] = [JSON.parse(args[1]!) as import('../tools/playtest.js').PlaytestJob[], Number(args[2]), args[3]!, args[4]!];
  for (const job of jobs) {
    const { run, text, full } = await playtest({ registry: reg, systems, job, turns });
    const name = join(out, 'round-' + round + '-' + job.destiny + (job.story ? '-story-' + job.story : '') + (job.bot ? '-bot-' + job.bot : ''));
    writeFileSync(name + '.txt', text);
    writeFileSync(name + '-full.txt', full);
    writeFileSync(name + '.json', JSON.stringify(run, null, 1) + '\n');
    const turnsOf = parseRun(full);
    writeFileSync(name + '-checks.md', report('round-' + round + '-' + job.destiny, turnsOf, checkRun(turnsOf), text));
    process.stdout.write(name + ': ' + (run.reached !== null ? 'fulfilled on turn ' + run.reached : 'not fulfilled') + ', ' + run.deaths + ' deaths\n');
  }
} else {
  const { playtestPlan } = await import('../tools/playtest.js');
  const round = opt('round', '15'), turns = opt('turns', '2000'), only = opt('only', '');
  const out = resolve(opt('out', join(process.cwd(), 'playtests')));
  mkdirSync(out, { recursive: true });
  const story = opt('story', '');
  const base = playtestPlan(Number(round)).filter((j) => !only || only.split(',').includes(j.destiny));
  // --story on|off: every run with the storyteller so; ab: each destiny twice, on the same seeds, once with it on and once off
  const all = story === 'ab' ? base.flatMap((j) => [{ ...j, story: 'off' as const }, { ...j, story: 'on' as const }]) : story === 'on' || story === 'off' ? base.map((j) => ({ ...j, story: story as 'on' | 'off' })) : base;
  // --bot chooser: the runs played by another bot than the tapper (tools/sim.ts)
  const bot = opt('bot', '');
  if (bot) for (const j of all) (j as { bot?: string }).bot = bot;
  const n = Math.max(1, Number(opt('jobs', String(Math.max(1, cpus().length - 1)))));
  const slices: (typeof all)[] = Array.from({ length: n }, () => []);
  all.forEach((j, i) => slices[i % n]!.push(j));
  await Promise.all(slices.filter((s) => s.length).map((s) => new Promise<void>((done, fail) => {
    const p = spawn(process.execPath, [...process.execArgv, here, '--worker', JSON.stringify(s), turns, out, round], { stdio: ['ignore', 'inherit', 'inherit'] });
    p.on('exit', (code) => (code ? fail(new Error('worker exited ' + code)) : done()));
  })));
}
