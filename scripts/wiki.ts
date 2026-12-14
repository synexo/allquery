/** Writes the content wiki (tools/wiki.ts). --check: exit 1 if wiki/ is out of date. --html DIR: a static site. */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ROOT } from '../tools/packs.js';
import { staleFiles, wikiFiles } from '../tools/wiki.js';

const args = process.argv.slice(2);
const dir = join(ROOT, 'wiki');
const h = args.indexOf('--html');
if (args.includes('--check')) {
  const bad = staleFiles(dir);
  if (bad.length) { console.log('wiki/ is out of date (run npm run wiki): ' + bad.join(', ')); process.exit(1); }
  console.log('wiki/ is up to date');
} else {
  const out = h >= 0 ? resolve(args[h + 1] ?? join(ROOT, 'dist', 'web', 'wiki')) : dir;
  const ext = h >= 0 ? '.html' : '.md';
  const files = wikiFiles(h >= 0 ? 'html' : 'md');
  mkdirSync(out, { recursive: true });
  for (const n of readdirSync(out)) if (n.endsWith(ext) && !files.has(n)) rmSync(join(out, n));
  for (const [n, body] of files) writeFileSync(join(out, n), body);
  console.log(`${files.size} pages in ${out}`);
}
