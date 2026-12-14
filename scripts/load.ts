/**
 * Load test from the command line (stage 8). Starts the built server (dist/server/main.mjs) with region shards
 * in a fresh data folder, runs many players across many regions against it (tools/load.ts), stops it, and
 * checks the world it saved: every delta id unique and nothing created or moved out of nowhere.
 *
 *   npm run build && npm run load -- --players 200 --turns 60 --shards 4
 *   npm run load -- --base http://localhost:8080 --players 50     # an already running server (no checks after)
 *
 * Exits 1 on any error, a broken world, or a p95 latency over --p95 ms (default 2000).
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { conservation, type WorldSave } from '../engine/index.js';
import { ROOT } from '../tools/packs.js';
import { runLoad } from '../tools/load.js';

const args = process.argv.slice(2);
const opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1]! : d; };
const players = Number(opt('players', '100')), turns = Number(opt('turns', '40')), seed = opt('seed', 'load-test');
const shards = opt('shards', '2'), p95 = Number(opt('p95', '2000'));
let base = opt('base', '');
let stop: (() => Promise<void>) | null = null, data = '';

if (!base) {
  data = mkdtempSync(join(tmpdir(), 'allquery-load-'));
  const port = 20000 + Math.floor(Math.random() * 20000);
  const child = spawn(process.execPath, [join(ROOT, 'dist', 'server', 'main.mjs')], {
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', ALLQUERY_DATA: data, ALLQUERY_SHARDS: shards, ALLQUERY_RELOAD_MS: '0' },
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  base = 'http://127.0.0.1:' + port;
  for (let i = 0; i < 100; i++) { try { if ((await fetch(base + '/api/hello')).ok) break; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 100)); }
  stop = () => new Promise<void>((r) => { child.once('exit', () => r()); child.kill('SIGTERM'); });
}

console.log(`Load test: ${players} players, ${turns} turns each, against ${base}` + (stop ? ` (${shards} shards)` : ''));
const report = await runLoad({ base, seed, players, turns, talkEvery: 7, log: (s) => console.log(s) });
let failed = report.errors.length > 0;
for (const e of report.errors.slice(0, 10)) console.log('  error: ' + e);
if (report.ms.p95 > p95) { console.log(`  p95 latency ${report.ms.p95} ms is over ${p95} ms`); failed = true; }

if (stop) {
  await stop();
  const save = JSON.parse(readFileSync(join(data, 'worlds', seed, 'world.json'), 'utf8')) as WorldSave;
  const ids = new Set(save.deltas.map((d) => d.did));
  const problems = conservation(save.deltas).problems;
  console.log(`World saved: ${save.deltas.length} deltas, ${Object.keys(save.players).length} players; ` + (problems.length ? problems.length + ' conservation problems' : 'conservation clean'));
  if (ids.size !== save.deltas.length) { console.log('  delta ids are not unique'); failed = true; }
  if (problems.length) { for (const p of problems.slice(0, 10)) console.log('  ' + JSON.stringify(p)); failed = true; }
  rmSync(data, { recursive: true, force: true });
}
console.log(failed ? 'FAIL' : 'ok');
process.exit(failed ? 1 : 0);
