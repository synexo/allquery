/**
 * The fork test (see tools/fork.ts): do the game's choices change what a player sees and what later play reads?
 *
 *   npm run fork -- --points 6 --from 200 --to 1500 --after 200 --out fork.md
 *   --destiny lineage (default; the playtest world, seed and bot seed of that destiny), --seed <world> --bot-seed <n>
 *   --story on|off, --jobs 4 (default: one per core but one; each point's branches run in a worker), --json file.json
 */
import { spawn } from 'node:child_process';
import { cpus, tmpdir } from 'node:os';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] ?? d : d; };
const here = fileURLToPath(import.meta.url);

const { loadRegistry } = await import('../tools/packs.js');
const { systems } = await import('../systems/index.js');
const fork = await import('../tools/fork.js');
const registry = loadRegistry();

if (args[0] === '--worker') {
  const job = JSON.parse(readFileSync(args[1]!, 'utf8')) as import('../tools/fork.js').BranchJob;
  writeFileSync(args[2]!, JSON.stringify(await fork.playBranches({ registry, systems, ...job })));
} else {
  const base = fork.playtestWorld(opt('destiny', 'lineage'));
  const story = opt('story', '');
  const world = { ...base, seed: opt('seed', base.seed), botSeed: Number(opt('bot-seed', String(base.botSeed))), ...(story === 'on' || story === 'off' ? { story: story as 'on' | 'off' } : {}) };
  const jobsN = Math.max(1, Number(opt('jobs', String(Math.max(1, cpus().length - 1)))));
  const tmp = mkdtempSync(join(tmpdir(), 'fork-'));
  // each point's branches in a worker of its own, at most `jobs` at once
  const runBranches = async (jobs: import('../tools/fork.js').BranchJob[]) => {
    const out: import('../tools/fork.js').Branch[][] = new Array(jobs.length);
    let next = 0;
    const one = async (): Promise<void> => {
      const i = next++;
      if (i >= jobs.length) return;
      const inF = join(tmp, 'job-' + i + '.json'), outF = join(tmp, 'out-' + i + '.json');
      writeFileSync(inF, JSON.stringify(jobs[i]));
      await new Promise<void>((done, fail) => {
        const p = spawn(process.execPath, [...process.execArgv, here, '--worker', inF, outF], { stdio: ['ignore', 'inherit', 'inherit'] });
        // (a worker loads the code afresh: if the code changed after the base run, its replay parts from the run; --jobs 1
        // plays everything on the code loaded once)
        p.on('exit', (code) => (code ? fail(new Error('worker for turn ' + (jobs[i]!.fork + 1) + ' exited ' + code + ' (if the code changed since the base run, run again with --jobs 1)')) : done()));
      });
      out[i] = JSON.parse(readFileSync(outF, 'utf8'));
      process.stdout.write('  turn ' + (jobs[i]!.fork + 1) + ': ' + jobs[i]!.answers.length + ' branches played\n');
      return one();
    };
    await Promise.all(Array.from({ length: Math.min(jobsN, jobs.length) }, one));
    return out;
  };
  try {
    const r = await fork.forkTest({
      registry, systems, world, points: Number(opt('points', '6')), from: Number(opt('from', '200')), to: Number(opt('to', '1500')), after: Number(opt('after', '200')),
      runBranches: jobsN > 1 ? runBranches : undefined, log: (s) => process.stdout.write(s + '\n'),
    });
    const out = opt('out', '');
    if (out) { mkdirSync(dirname(resolve(out)), { recursive: true }); writeFileSync(out, fork.forkMarkdown(r, opt('title', 'Fork test'))); process.stdout.write('wrote ' + out + '\n'); }
    const json = opt('json', '');
    if (json) writeFileSync(json, JSON.stringify(r, (k, v) => (k === 'turns' && Array.isArray(v) ? undefined : v === Infinity ? 'never' : v), 1));
    process.stdout.write(fork.summary(r).line + '\n');
    for (const p of r.points) process.stdout.write('  turn ' + (p.turn + 2) + ' [' + p.answers.join(' | ') + ']: ' + (p.real ? 'lines differ' : 'same lines') + ', state ' + (p.stateWhat.join(', ') || 'the same') + (p.lasting ? ' (lasting)' : '') + ', commands split ' + (p.cmdSplit === Infinity ? 'never' : 'after ' + p.cmdSplit) + '\n');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
