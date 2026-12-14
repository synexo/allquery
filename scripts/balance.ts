/** Writes the balance report (tools/balance.ts) to stdout, or to a file with --out <file>. */
import { writeFileSync } from 'node:fs';
import { loadRegistry } from '../tools/packs.js';
import { balanceMarkdown } from '../tools/balance.js';

const args = process.argv.slice(2);
const i = args.indexOf('--out');
const md = balanceMarkdown(loadRegistry());
if (i >= 0) writeFileSync(args[i + 1]!, md); else process.stdout.write(md);
