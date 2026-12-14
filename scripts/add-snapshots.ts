/**
 * Record snapshot observations for the current generator version.
 * Only ever adds: an existing snapshot is never rewritten. If an existing one
 * no longer reproduces, this stops and says so (that is a bug to fix, not a
 * snapshot to update).
 *
 *   npm run snapshots:add
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadRegistry, ROOT } from '../tools/packs.js';
import { systems } from '../systems/index.js';
import { currentVersion } from '../engine/index.js';
import { observe, type Observation } from '../tools/observe.js';
import { SNAPSHOT_SEEDS, snapshotKeys } from '../tools/snapshots.js';
import { computeGolden } from '../tools/golden.js';

const registry = loadRegistry();
const v = currentVersion(registry);
const path = join(ROOT, 'tests', 'snapshots', `v${v}.json`);
const file: { version: number; rooms: Record<string, Observation> } = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : { version: v, rooms: {} };
let added = 0;
for (const seed of SNAPSHOT_SEEDS) for (const key of snapshotKeys(registry, seed, undefined, v)) {
  const id = seed + ' @ ' + key;
  const o = observe(registry, systems, seed, key, v);
  if (file.rooms[id]) {
    if (JSON.stringify(file.rooms[id]) !== JSON.stringify(o)) { console.error('Snapshot ' + id + ' no longer reproduces. Fix the change; never update a snapshot.'); process.exit(1); }
    continue;
  }
  file.rooms[id] = o;
  added++;
}
writeFileSync(path, JSON.stringify(file, null, 1) + '\n');
const gpath = join(ROOT, 'tests', 'golden', `v${v}.json`);
const golden = computeGolden(registry, systems, v);
if (existsSync(gpath)) {
  const old = JSON.parse(readFileSync(gpath, 'utf8'));
  if (old.all !== golden.all) { console.error('Golden hashes for v' + v + ' changed. Fix the change; never update a golden file.'); process.exit(1); }
} else writeFileSync(gpath, JSON.stringify(golden, null, 1) + '\n');
console.log(`Added ${added} snapshots for v${v} (${Object.keys(file.rooms).length} in all). Golden: ${golden.all}`);
