/**
 * A blind scoring kit (see tools/blind.ts): playtest runs renamed run-A, run-B, ... with a brief for a fresh scorer, and
 * the key kept apart.
 *
 *   npm run blind -- --out <kit dir> --key <key dir> [--seed 7] [--turns 5000] a.txt b.txt ...
 *   (each run is its folded .txt; its -full.txt and -checks.md beside it are copied too)
 */
import { blind, turnsOf } from '../tools/blind.js';

const args = process.argv.slice(2);
const named = new Set(['--out', '--key', '--seed', '--turns', '--rubric']);
const opt = (n: string) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : undefined; };
const runs = args.filter((a, i) => !a.startsWith('--') && !named.has(args[i - 1] ?? ''));
const out = opt('out'), key = opt('key');
if (!out || !key || runs.length < 2) {
  process.stderr.write('usage: npm run blind -- --out <kit dir> --key <key dir> [--seed n] [--turns n] [--rubric file] a.txt b.txt ...\n');
  process.exit(1);
}
const { readFileSync } = await import('node:fs');
const rubricFile = opt('rubric');
const turns = opt('turns') ? Number(opt('turns')) : turnsOf(runs[0]!);
const r = blind({ runs, out, key, ...(opt('seed') ? { seed: Number(opt('seed')) } : {}), ...(rubricFile ? { rubric: readFileSync(rubricFile, 'utf8') } : {}), ...(turns ? { turns } : {}) });
process.stdout.write('kit: ' + r.out + ' (' + r.runs.map((x) => x.name).join(', ') + ', and scorer.md)\nkey: ' + r.key + '/key.json (not for the scorer)\n');
