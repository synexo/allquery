/**
 * Release the open version at the start of a test pass: fold every changelog fragment in changes/ into CHANGELOG.md
 * under one `## Generator vN` heading (N is one above the newest heading), make sure some pack carries `since: N`
 * (a one-phrase pack naming the release if no fix added one, so the version gates fixes wrote take effect), and delete
 * the fragments. Then run `npm run lock`, `npm run wiki` and `npm run snapshots:add`.
 *
 *   npm run release -- "One line saying what this version is about"
 */
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(import.meta.url), '..', '..');
const log = readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8');
const newest = Math.max(...[...log.matchAll(/^## Generator v(\d+)\b/gm)].map((m) => Number(m[1])));
const N = newest + 1;
const dir = join(ROOT, 'changes');
const frags = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'README.md').sort() : [];
if (!frags.length) { console.error('No fragments in changes/: nothing to release.'); process.exit(1); }
const summary = process.argv.slice(2).join(' ').trim() || 'Fixes from the playtest issues.';
const body = frags.map((f) => readFileSync(join(dir, f), 'utf8').trim()).join('\n\n');
const at = log.search(/^## /m);
writeFileSync(join(ROOT, 'CHANGELOG.md'), log.slice(0, at) + '## Generator v' + N + '\n\n' + summary + '\n\n' + body + '\n\n' + log.slice(at));
// a pack at since N, so the gates take effect even if no fix added one
const sinceN = (p: string): boolean => readdirSync(p, { withFileTypes: true }).some((e) => e.isDirectory() ? sinceN(join(p, e.name)) : e.name.endsWith('.json') && new RegExp('"since":\\s*' + N + '\\b').test(readFileSync(join(p, e.name), 'utf8')));
if (!sinceN(join(ROOT, 'packs'))) {
  writeFileSync(join(ROOT, 'packs', 'text', 'release-v' + N + '.json'), JSON.stringify({
    $schema: '../../schemas/phrases.schema.json', pack: 'core', kind: 'phrases', since: N,
    description: 'Version ' + N + ': what the release is about, for the news of a new version.',
    entries: [{ id: 'release.v' + N, options: [summary] }],
  }, null, 2) + '\n');
}
for (const f of frags) rmSync(join(dir, f));
console.log('Released v' + N + ' from ' + frags.length + ' fragments. Now: npm run lock && npm run wiki && npm run snapshots:add');
