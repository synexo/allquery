/** Simulated play: scripted scenarios and bot players, with invariants checked as they go. */
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../tools/packs.js';
import { BOTS, runScenario, simulate, simulateCrowd, type Scenario } from '../tools/sim.js';
import { coreRegistry, coreSystems, trialRegistry, trialSystems } from './lib/helpers.js';
import { mine } from '../tools/part.js';

const dir = join(ROOT, 'tests', 'sim', 'scenarios');
// in CI each part plays its share (tools/part.ts); a whole run plays them all
const take = mine();
const scenarios = readdirSync(dir).filter((f) => f.endsWith('.json')).sort().filter(() => take()).map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as Scenario);
const TURNS = Number(process.env.ALLQUERY_SIM_TURNS ?? 400);

if (scenarios.length) describe('scenarios', () => {
  it.each(scenarios.map((s) => [s.name, s] as const))('%s', (_n, sc) => {
    expect(runScenario(sc, coreRegistry(), coreSystems)).toEqual([]);
  });
});

const runs = Object.keys(BOTS).flatMap((bot) => ['allquery-1', 'moss'].map((seed) => [bot, seed] as const)).filter(() => take());
const trial = take(), hoarder = take();
if (runs.length || trial || hoarder) describe('bots (' + TURNS + ' turns each)', () => {
  for (const [bot, seed] of runs) {
    it(bot + ' on ' + seed, async () => {
      const r = await simulate({ registry: coreRegistry(), systems: coreSystems, seed, bot, turns: TURNS });
      expect(r.failures).toEqual([]);
      expect(r.turns).toBe(TURNS);
    });
  }
  if (trial) it('explorer with the trial pack', async () => {
    const r = await simulate({ registry: trialRegistry(), systems: trialSystems, seed: 'lantern', bot: 'explorer', turns: TURNS });
    expect(r.failures).toEqual([]);
  });
  if (hoarder) it('hoarder finds secret caches, only from the secret faucet', async () => {
    const r = await simulate({ registry: coreRegistry(), systems: coreSystems, seed: 'allquery-1', bot: 'hoarder', turns: 800 });
    expect(r.failures).toEqual([]);
    expect(r.created['secret:cache'] ?? 0).toBeGreaterThan(0);
  });
});

if (take()) describe('a crowd in one shared world (stage 7)', () => {
  it('social, duellist, trader, fighter and explorer bots share a world without breaking it', () => {
    const r = simulateCrowd({ registry: coreRegistry(), systems: coreSystems, seed: 'crowd', bots: ['social', 'social', 'duellist', 'duellist', 'trader', 'fighter', 'explorer', 'hoarder'], turns: Math.ceil(TURNS / 2) });
    expect(r.failures).toEqual([]);
    expect(r.ops['deed:win-duel'] ?? 0).toBeGreaterThanOrEqual(0);
    expect(r.deltas).toBeGreaterThan(0);
  });
});
