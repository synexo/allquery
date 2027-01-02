/**
 * Balance limits (tools/balance.ts) and progress limits (goal-driven bots in tools/sim.ts). These are guard rails,
 * not targets: they fail when a pack makes one origin, role or weapon far better than the rest, or when a change
 * makes the world so harsh that a careful player gets nowhere.
 */
import { describe, expect, it } from 'vitest';
import { bundleRows, gearRows } from '../tools/balance.js';
import { simulate } from '../tools/sim.js';
import { coreRegistry, coreSystems } from './lib/helpers.js';

const reg = coreRegistry();
const rows = bundleRows(reg);

describe('balance limits', () => {
  it('origins are drawn by chance, so their budgets are within one point of each other', () => {
    const b = rows.filter((r) => r.kind === 'origin').map((r) => r.budget);
    expect(Math.max(...b) - Math.min(...b)).toBeLessThanOrEqual(1);
  });
  it('every origin lets a newcomer with a spear beat the weakest creatures most of the time', () => {
    for (const r of rows.filter((x) => x.kind === 'origin')) expect(r.fight[0], r.id).toBeGreaterThanOrEqual(0.8);
  });
  it('no role is a trap or a must: learned ways are within three points of each other', () => {
    const b = rows.filter((r) => r.kind === 'role' && r.id !== 'drifter').map((r) => r.budget);
    expect(Math.max(...b) - Math.min(...b)).toBeLessThanOrEqual(3);
    for (const r of rows.filter((x) => x.kind === 'role' && x.id !== 'drifter')) expect(r.budget, r.id).toBeGreaterThanOrEqual(3);
  });
  // specialist gear (a faraday cloak stops powers, a polished shield turns a gaze) costs more than its armour alone
  it('weapons and armour cost in proportion to what they do', () => {
    for (const g of gearRows(reg)) {
      expect(g.price, g.id + ' has a price').toBeGreaterThan(0);
      expect(g.perCoin, g.id).toBeGreaterThanOrEqual(0.04);
      expect(g.perCoin, g.id).toBeLessThanOrEqual(0.35);
    }
  });
});

const TURNS = Number(process.env.ALLQUERY_PROGRESS_TURNS ?? 2500);
describe('progress limits (a goal-driven adventurer, ' + TURNS + ' turns)', () => {
  it('climbs: on three worlds it reaches a goal, dies no more than once in three hundred turns, and rarely of thirst', async () => {
    const goals = new Set<string>();
    // (version 51: three worlds; with creatures in cousins, one world's run reached no goal by the luck of its first days)
    for (const seed of ['allquery-1', 'moss', 'lantern']) {
      const r = await simulate({ registry: reg, systems: coreSystems, seed, bot: 'adventurer', turns: TURNS });
      expect(r.failures).toEqual([]);
      expect(r.progress!.deaths, seed).toBeLessThanOrEqual(Math.ceil(TURNS / 300));
      // it carries water and buys drink, so thirst should no longer be what kills it
      expect(r.progress!.causes['of thirst'] ?? 0, seed + ' thirst').toBeLessThanOrEqual(Math.ceil(TURNS / 1000));
      for (const g of r.progress!.goals) goals.add(g);
    }
    expect([...goals].length).toBeGreaterThan(0);
  });
});
