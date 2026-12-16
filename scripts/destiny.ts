/**
 * Destiny runs for a review round (see tools/destiny.ts).
 *
 *   npm run destiny -- --round 11 --runs 20              # 20 runs per destiny, 5,000 turns each, into rounds/round-11.json
 *   npm run destiny -- --round 11 --runs 2 --turns 500   # a quick look
 *   --jobs 4 runs four at a time (default: one per core but one)
 */
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] ?? d : d; };
const here = fileURLToPath(import.meta.url);

if (args[0] === '--worker') {
  // one slice of the round's runs, one JSON line per run
  const { loadRegistry } = await import('../tools/packs.js');
  const { systems } = await import('../systems/index.js');
  const { playDestiny } = await import('../tools/destiny.js');
  const reg = loadRegistry();
  const jobs = JSON.parse(args[1]!) as { seed: string; destiny: string; botSeed: number }[], turns = Number(args[2]);
  for (const j of jobs) process.stdout.write(JSON.stringify(await playDestiny({ registry: reg, systems, ...j, turns })) + '\n');
} else {
  const { plan, summarise } = await import('../tools/destiny.js');
  const round = Number(opt('round', '11')), runs = Number(opt('runs', '20')), turns = Number(opt('turns', '5000'));
  const jobs = Math.max(1, Number(opt('jobs', String(Math.max(1, cpus().length - 1)))));
  const out = resolve(opt('out', join(process.cwd(), 'rounds', 'round-' + round + '.json')));
  const only = opt('only', '');
  const all = plan(round, runs).filter((r) => !only || only.split(',').includes(r.destiny));
  const slices: (typeof all)[] = Array.from({ length: jobs }, () => []);
  all.forEach((r, i) => slices[i % jobs]!.push(r));
  const t0 = Date.now();
  const results: unknown[] = [];
  await Promise.all(slices.filter((s) => s.length).map((s) => new Promise<void>((done, fail) => {
    const p = spawn(process.execPath, [...process.execArgv, here, '--worker', JSON.stringify(s), String(turns)], { stdio: ['ignore', 'pipe', 'inherit'] });
    let buf = '';
    p.stdout.on('data', (d: Buffer) => {
      buf += d.toString();
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1);
        if (!line.startsWith('{')) continue;
        const r = JSON.parse(line) as { seed: string; reached: number | null };
        results.push(r);
        console.log(results.length + '/' + all.length + ' ' + r.seed + (r.reached ? ' reached at ' + r.reached : ''));
      }
    });
    p.on('exit', (code) => (code ? fail(new Error('worker exited ' + code)) : done()));
  })));
  const runsOut = results as Parameters<typeof summarise>[1];
  runsOut.sort((a, b) => (a.seed < b.seed ? -1 : 1));
  const summary = summarise(round, runsOut);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify({ summary, runs: runsOut }, null, 1) + '\n');
  console.log('Wrote ' + out + ' in ' + Math.round((Date.now() - t0) / 1000) + ' s');
  for (const [d, s] of Object.entries(summary.destinies)) console.log(d.padEnd(9) + ' ' + s.reached + '/' + s.runs + '  stalls ' + JSON.stringify(s.stalls));
}
