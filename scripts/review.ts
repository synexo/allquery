/**
 * The sample review (see tools/review.ts and review/GUIDE.md): plays the samples, runs the checks and writes what
 * they found, the pages, and a sheet of every view each page shows, for the eyes that come after.
 *
 *   npm run review                          # into ./review-out (pages under ./review-out/pages)
 *   npm run review -- --only first-hour     # one sample
 *   npm run review -- --round 2             # the round's number in the report's title
 *   npm run review -- --seeds 3             # also play each sample with other bot seeds (steadier counts; default 3)
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { buildSamples, type BuiltSample } from '../tools/samples.js';
import { review, report, steadiness, viewSheet, coverageReport } from '../tools/review.js';
import { loadRegistry } from '../tools/packs.js';
import { artKit } from '../engine/index.js';

const args = process.argv.slice(2);
const opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] ?? d : d; };
const out = resolve(opt('out', join(process.cwd(), 'review-out')));
const only = opt('only', '').split(',').filter(Boolean);
const runs: BuiltSample[] = [];
const files = await buildSamples({ ref: 'review', only, runs });
rmSync(out, { recursive: true, force: true });
for (const [name, body] of files) { const p = join(out, 'pages', name); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, body); }
const rs = review(runs);
const sets = [rs];
for (let k = 2; k <= Number(opt('seeds', '3')); k++) { const more: BuiltSample[] = []; await buildSamples({ ref: 'review', only, runs: more, botSeed: k }); sets.push(review(more)); }
writeFileSync(join(out, 'findings.md'), report(rs, opt('round', 'next')) + '\n' + coverageReport(runs.map((b) => ({ title: b.def.title, turns: b.turns }))) + (sets.length > 1 ? '\n' + steadiness(sets) : ''));
writeFileSync(join(out, 'findings.json'), JSON.stringify(rs, null, 1));
if (sets.length > 1) writeFileSync(join(out, 'findings-more.json'), JSON.stringify(sets.slice(1), null, 1));
const kit = artKit(loadRegistry());
for (const b of runs) {
  const sheet = viewSheet(b, kit);
  writeFileSync(join(out, b.def.slug + '-views.png'), sheet.png);
  writeFileSync(join(out, b.def.slug + '-views.txt'), 'Views left to right, top to bottom, by turn: ' + sheet.turns.join(', ') + '\n');
}
const n = rs.reduce((a, r) => a + r.findings.length, 0);
console.log(`Reviewed ${rs.length} samples: ${n} findings. Read ${join(out, 'findings.md')}, then review/GUIDE.md.`);
