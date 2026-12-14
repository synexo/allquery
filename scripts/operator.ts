/**
 * Operator console (command line). Every change is a delta by "op:<name>" plus
 * a line in <data>/audit.log.
 *
 *   npx tsx scripts/operator.ts <session-id> <seed> inspect <x,y,z>
 *   npx tsx scripts/operator.ts <session-id> <seed> reports
 *   npx tsx scripts/operator.ts <session-id> <seed> revert <delta-id> --as <name> --reason "..."
 *   npx tsx scripts/operator.ts <session-id> <seed> hide <delta-id> --as <name> --reason "..."
 *   npx tsx scripts/operator.ts <session-id> <seed> replace <delta-id> <text> --as <name> --reason "..."
 *   npx tsx scripts/operator.ts <session-id> <seed> revert-player <player-id> --as <name> --reason "..."
 *
 * ALLQUERY_DATA picks the data folder (default ./data). Stop the server first,
 * or it may overwrite the file (a live console is stage 2).
 */
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadRegistry } from '../tools/packs.js';
import { systems } from '../systems/index.js';
import { audit, inspect, moderate, reports, revert, revertPlayer } from '../server/operator.js';

const args = process.argv.slice(2);
const flag = (n: string) => { const i = args.indexOf('--' + n); if (i < 0) return undefined; const v = args[i + 1]; args.splice(i, 2); return v; };
const operator = flag('as');
const reason = flag('reason') ?? '';
const [sid, seed, cmd, a, b] = args;
if (!sid || !seed || !cmd) { console.error('usage: see the top of scripts/operator.ts'); process.exit(2); }
const DATA = resolve(process.env.ALLQUERY_DATA ?? join(process.cwd(), 'data'));
const path = join(DATA, 'sessions', sid + '.json');
const file = JSON.parse(readFileSync(path, 'utf8'));
const save = file.saves[seed];
if (!save) { console.error('No world "' + seed + '" in that session.'); process.exit(1); }
const registry = loadRegistry();

function write(next: unknown, action: string, target: string) {
  if (!operator) { console.error('Changes need --as <operator name>.'); process.exit(2); }
  if (!reason) { console.error('Changes need --reason "...".'); process.exit(2); }
  file.saves[seed] = next;
  writeFileSync(path + '.tmp', JSON.stringify(file));
  renameSync(path + '.tmp', path);
  audit(DATA, { operator, action, target, reason, world: sid + '/' + seed });
  console.log('Done, and logged in audit.log.');
}

switch (cmd) {
  case 'inspect': console.log(JSON.stringify(inspect(save, a!, registry, systems), null, 2)); break;
  case 'reports': console.log(JSON.stringify(reports(save), null, 2)); break;
  case 'revert': write(revert(save, a!, operator ?? '', reason), 'revert', a!); break;
  case 'hide': write(moderate(save, a!, 'hide', operator ?? '', reason), 'hide', a!); break;
  case 'replace': write(moderate(save, a!, 'replace', operator ?? '', reason, b), 'replace', a!); break;
  case 'revert-player': write(revertPlayer(save, a!, operator ?? '', reason), 'revert-player', a!); break;
  default: console.error('Unknown command ' + cmd); process.exit(2);
}
