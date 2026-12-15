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
 *   npx tsx scripts/operator.ts <session-id> <seed> revert-since <ISO time> --as <name> --reason "..."
 *   npx tsx scripts/operator.ts <session-id> <seed> freeze|unfreeze <player-id> --as <name> --reason "..."
 *   npx tsx scripts/operator.ts <session-id> <seed> move <x,y,z> --as <name> --reason "..."
 *   npx tsx scripts/operator.ts <session-id> <seed> live "<voice>" "<words>" --as <name> --reason "..."
 *   npx tsx scripts/operator.ts <session-id> <seed> gaps
 *   npx tsx scripts/operator.ts <session-id> <seed> economy [ISO time]   (faucets and sinks per currency and region)
 *
 * A shared world (stage 7) is named by the session id "world":
 *
 *   npx tsx scripts/operator.ts world <seed> revert-player <character-id> --as <name> --reason "..."
 *
 * There, revert-player also undoes what others did with that player's things
 * (picked up what they dropped, spent what they paid), so the log still
 * conserves; move needs a single-player session.
 *
 * Operators of the live console (stage 15, the page /operator.html on the server):
 *
 *   npx tsx scripts/operator.ts add-operator <name>      (prints a new token once; the server keeps its hash)
 *   npx tsx scripts/operator.ts remove-operator <name>
 *   npx tsx scripts/operator.ts operators
 *
 * ALLQUERY_DATA picks the data folder (default ./data). Stop the server first,
 * or it may overwrite the file (a live console is stage 2).
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { addOperator, operatorNames, removeOperator } from '../server/console.js';
import { join, resolve } from 'node:path';
import { loadRegistry } from '../tools/packs.js';
import { systems } from '../systems/index.js';
import { audit, economyReport, freeze, gapsReport, inspect, liveEvent, moderate, movePlayer, reports, revert, revertPlayer, revertSince } from '../server/operator.js';
import { hasten, inBounds, revertCascade, type Delta, type WorldSave } from '../engine/index.js';
import { readWorld, worldDir, writeWorld } from '../server/worldstore.js';

const args = process.argv.slice(2);
const DATA0 = resolve(process.env.ALLQUERY_DATA ?? join(process.cwd(), 'data'));
if (args[0] === 'add-operator' || args[0] === 'remove-operator' || args[0] === 'operators') {
  mkdirSync(DATA0, { recursive: true });
  if (args[0] === 'operators') console.log(operatorNames(DATA0).join('\n') || 'No operators yet.');
  else if (!args[1]) { console.error('Give the operator a name.'); process.exit(2); }
  else if (args[0] === 'add-operator') {
    const token = addOperator(DATA0, args[1]);
    console.log('Operator ' + args[1] + '. Their token (shown once; give it to them privately):\n' + token);
  } else console.log(removeOperator(DATA0, args[1]) ? 'Removed ' + args[1] + '.' : 'No operator called ' + args[1] + '.');
  process.exit(0);
}
const flag = (n: string) => { const i = args.indexOf('--' + n); if (i < 0) return undefined; const v = args[i + 1]; args.splice(i, 2); return v; };
const operator = flag('as');
const reason = flag('reason') ?? '';
const [sid, seed, cmd, a, b] = args;
if (!sid || !seed || !cmd) { console.error('usage: see the top of scripts/operator.ts'); process.exit(2); }
const DATA = resolve(process.env.ALLQUERY_DATA ?? join(process.cwd(), 'data'));
const shared = sid === 'world';
const path = shared ? join(DATA, 'worlds', worldDir(seed)) : join(DATA, 'sessions', sid + '.json');
let file = shared ? readWorld(path, seed) : JSON.parse(readFileSync(path, 'utf8'));
const save = shared ? file : file.saves[seed];
if (!save) { console.error('No world "' + seed + '" in that session.'); process.exit(1); }
const registry = loadRegistry();

function write(next: unknown, action: string, target: string) {
  if (!operator) { console.error('Changes need --as <operator name>.'); process.exit(2); }
  if (!reason) { console.error('Changes need --reason "...".'); process.exit(2); }
  if (shared) writeWorld(path, next as WorldSave);
  else {
    file.saves[seed] = next;
    writeFileSync(path + '.tmp', JSON.stringify(file));
    renameSync(path + '.tmp', path);
  }
  audit(DATA, { operator, action, target, reason, world: sid + '/' + seed });
  console.log('Done, and logged in audit.log.');
}

switch (cmd) {
  case 'inspect': console.log(JSON.stringify(inspect(save, a!, registry, systems), null, 2)); break;
  case 'reports': console.log(JSON.stringify(reports(save), null, 2)); break;
  case 'revert': write(revert(save, a!, operator ?? '', reason), 'revert', a!); break;
  case 'hide': write(moderate(save, a!, 'hide', operator ?? '', reason), 'hide', a!); break;
  case 'replace': write(moderate(save, a!, 'replace', operator ?? '', reason, b), 'replace', a!); break;
  case 'revert-player': {
    if (!shared) { write(revertPlayer(save, a!, operator ?? '', reason), 'revert-player', a!); break; }
    const mine = (save.deltas as Delta[]).filter((d) => d.by === a && d.did && d.op !== 'pin' && d.op !== 'revert' && d.op !== 'ident').map((d) => d.did!);
    let next = save;
    for (const did of revertCascade(save.deltas, mine)) if ((save.deltas as Delta[]).some((d) => d.did === did)) next = revert(next, did, operator ?? '', reason);
    write(next, 'revert-player', a!);
    break;
  }
  case 'revert-since': {
    const t = Date.parse(a ?? '');
    if (!Number.isFinite(t)) { console.error('Give a time like 2026-12-14T06:00:00Z.'); process.exit(2); }
    write(revertSince(save, hasten(t), operator ?? '', reason), 'revert-since', a!);
    break;
  }
  case 'freeze': write(freeze(save, a!, true, operator ?? '', reason), 'freeze', a!); break;
  case 'unfreeze': write(freeze(save, a!, false, operator ?? '', reason), 'unfreeze', a!); break;
  case 'move': {
    if (shared) { console.error('In a shared world, move a character from the server (a live console comes later).'); process.exit(2); }
    const to = (a ?? '').split(',').map(Number) as [number, number, number];
    if (to.length !== 3 || to.some((n) => !Number.isInteger(n)) || !inBounds(to[0], to[1], to[2])) { console.error('Give an address inside the world, like 3,-4,0.'); process.exit(2); }
    write(movePlayer(save, to, operator ?? '', reason), 'move', a!);
    break;
  }
  case 'live': write(liveEvent(save, a ?? '', b ?? '', operator ?? '', reason), 'live', (a ?? '') + ': ' + (b ?? '')); break;
  case 'gaps': console.log(JSON.stringify(gapsReport(save), null, 2)); break;
  case 'economy': console.log(JSON.stringify(economyReport(save, a), null, 2)); break;
  default: console.error('Unknown command ' + cmd); process.exit(2);
}
