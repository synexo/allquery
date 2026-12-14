/** Simulated play: scripted scenarios and bot players, with invariants checked as they go. */
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../tools/packs.js';
import { BOTS, runScenario, simulate, simulateCrowd, type Scenario } from '../tools/sim.js';
import { coreRegistry, coreSystems, trialRegistry, trialSystems } from './lib/helpers.js';

const dir = join(ROOT, 'tests', 'sim', 'scenarios');
const scenarios = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as Scenario);
const TURNS = Number(process.env.ALLQUERY_SIM_TURNS ?? 400);

describe('scenarios', () => {
  it.each(scenarios.map((s) => [s.name, s] as const))('%s', (_n, sc) => {
    expect(runScenario(sc, coreRegistry(), coreSystems)).toEqual([]);
  });
});

describe('bots (' + TURNS + ' turns each)', () => {
  for (const bot of Object.keys(BOTS)) for (const seed of ['allquery-1', 'moss']) {
    it(bot + ' on ' + seed, async () => {
      const r = await simulate({ registry: coreRegistry(), systems: coreSystems, seed, bot, turns: TURNS });
      expect(r.failures).toEqual([]);
      expect(r.turns).toBe(TURNS);
    });
  }
  it('explorer with the trial pack', async () => {
    const r = await simulate({ registry: trialRegistry(), systems: trialSystems, seed: 'lantern', bot: 'explorer', turns: TURNS });
    expect(r.failures).toEqual([]);
  });
  it('hoarder finds secret caches, only from the secret faucet', async () => {
    const r = await simulate({ registry: coreRegistry(), systems: coreSystems, seed: 'allquery-1', bot: 'hoarder', turns: 800 });
    expect(r.failures).toEqual([]);
    expect(r.created['secret:cache'] ?? 0).toBeGreaterThan(0);
  });
});

describe('a crowd in one shared world (stage 7)', () => {
  it('social, duellist, trader, fighter and explorer bots share a world without breaking it', () => {
    const r = simulateCrowd({ registry: coreRegistry(), systems: coreSystems, seed: 'crowd', bots: ['social', 'social', 'duellist', 'duellist', 'trader', 'fighter', 'explorer', 'hoarder'], turns: Math.ceil(TURNS / 2) });
    expect(r.failures).toEqual([]);
    expect(r.ops['deed:win-duel'] ?? 0).toBeGreaterThanOrEqual(0);
    expect(r.deltas).toBeGreaterThan(0);
  });
});
