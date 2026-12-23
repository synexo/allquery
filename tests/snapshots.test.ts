/**
 * Rule one: the world grows, it never restarts. Every observed-state snapshot
 * must reproduce forever, with the core packs and with new packs added.
 * Never edit tests/snapshots or tests/golden; add new ones with `npm run snapshots:add`.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../tools/packs.js';
import { observe, type Observation } from '../tools/observe.js';
import { computeGolden } from '../tools/golden.js';
import { coreRegistry, coreSystems, trialRegistry, trialSystems } from './lib/helpers.js';
import { mine } from '../tools/part.js';

const snapDir = join(ROOT, 'tests', 'snapshots');
// in CI each part checks its share of the snapshots and golden files (tools/part.ts); a whole run checks them all
const take = mine();
const files = readdirSync(snapDir).filter((f) => /^v\d+\.json$/.test(f)).sort().filter(() => take());
const goldens = readdirSync(join(ROOT, 'tests', 'golden')).filter((f) => /^v\d+\.json$/.test(f)).sort().filter(() => take());

describe.each(files)('snapshots %s', (file) => {
  const data: { version: number; rooms: Record<string, Observation> } = JSON.parse(readFileSync(join(snapDir, file), 'utf8'));
  const rooms = Object.entries(data.rooms);
  it('has rooms', () => expect(rooms.length).toBeGreaterThan(100));
  for (const [label, registry, systems] of [['core packs', coreRegistry(), coreSystems], ['core + trial pack', trialRegistry(), trialSystems]] as const) {
    it('every room reproduces with ' + label, () => {
      const broken: string[] = [];
      for (const [id, o] of rooms) {
        const now = observe(registry, systems, o.seed, o.key, o.v);
        if (JSON.stringify(now) !== JSON.stringify(o)) broken.push(id);
      }
      expect(broken, 'these observed rooms changed; fix the change, never the snapshot').toEqual([]);
    });
  }
});

if (goldens.length) describe('golden hashes', () => {
  for (const file of goldens) {
    it(file + ' matches in Node, with and without the trial pack', () => {
      const want = JSON.parse(readFileSync(join(ROOT, 'tests', 'golden', file), 'utf8'));
      const core = computeGolden(coreRegistry(), coreSystems, want.v);
      expect(core.all).toBe(want.all);
      expect(computeGolden(trialRegistry(), trialSystems, want.v).all).toBe(want.all);
    });
  }
});
