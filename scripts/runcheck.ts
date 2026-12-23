/**
 * Automatic checks over recorded playtest runs (tools/runcheck.ts): loops, repeated taps, repeated lines and clashing
 * advice. Writes `<run>-checks.md` beside each `<run>-full.txt` and prints one line per run.
 *
 *   npm run runcheck -- reviews/round-17/round-17-power-full.txt [more files]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { checkRun, parseRun, report } from '../tools/runcheck.js';

const files = process.argv.slice(2);
if (!files.length) { console.error('Usage: npm run runcheck -- <run>-full.txt [...]'); process.exit(2); }
for (const f of files) {
  const turns = parseRun(readFileSync(f, 'utf8')), found = checkRun(turns);
  const out = f.replace(/-full\.txt$|\.txt$/, '') + '-checks.md';
  const fold = f.replace(/-full\.txt$/, '.txt');
  writeFileSync(out, report(basename(f).replace(/-full\.txt$/, ''), turns, found, fold !== f && existsSync(fold) ? readFileSync(fold, 'utf8') : undefined));
  const n = (k: string) => found.filter((x) => x.kind === k).length;
  console.log(out + ': ' + n('loop') + ' loops, ' + n('circle') + ' circles, ' + n('ping-pong') + ' back-and-forth, ' + n('back again') + ' journeys back again, ' + n('repeated tap') + ' repeated taps, ' + n('clashing advice') + ' clashing advice, ' + n('wrong direction') + ' wrong-direction hints, ' + n('doubled line') + ' doubled lines');
}
