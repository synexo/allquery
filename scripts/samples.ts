/**
 * Sample play sessions as pages (see tools/samples.ts).
 *
 *   npm run samples                          # into ./samples
 *   npm run samples -- --out _site/samples   # what the site build does
 *   npm run samples -- --only first-hour     # one page (plus the index)
 */
import { execSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { buildSamples } from '../tools/samples.js';

const args = process.argv.slice(2);
const opt = (n: string, d: string) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] ?? d : d; };
const out = resolve(opt('out', join(process.cwd(), 'samples')));
let ref = process.env.GITHUB_SHA ?? '';
if (!ref) { try { ref = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim(); } catch { ref = 'dev'; } }
const only = opt('only', '').split(',').filter(Boolean);
const files = await buildSamples({ ref: ref.slice(0, 7), only });
rmSync(out, { recursive: true, force: true });
for (const [name, body] of files) {
  const p = join(out, name);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, body);
}
console.log('Wrote ' + files.size + ' files to ' + out);
