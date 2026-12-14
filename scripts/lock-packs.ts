/**
 * Add new pack entries to packs.lock.json. Never changes or removes a locked
 * entry; if one changed, it stops and says which.
 *
 *   npm run lock
 */
import { writeFileSync } from 'node:fs';
import { loadRegistry } from '../tools/packs.js';
import { LOCK_PATH, checkLock, fingerprint, readLock } from '../tools/lock.js';
import { currentVersion } from '../engine/game.js';

const reg = loadRegistry();
const lock = readLock();
const problems = checkLock(reg, lock).filter((p) => !p.includes(' is new but'));
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
const now = fingerprint(reg);
let added = 0;
for (const [k, h] of Object.entries(now)) if (!(k in lock.entries)) { lock.entries[k] = h; added++; }
lock.version = Math.max(lock.version, currentVersion(reg));
const sorted: Record<string, string> = {};
for (const k of Object.keys(lock.entries).sort()) sorted[k] = lock.entries[k]!;
writeFileSync(LOCK_PATH, JSON.stringify({ version: lock.version, entries: sorted }, null, 2) + '\n');
console.log('Locked ' + added + ' new entries at version ' + lock.version + '.');
