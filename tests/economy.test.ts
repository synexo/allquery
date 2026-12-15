/**
 * Multi-year economy simulations (design doc, stage 4): bots play for two world
 * years with the clock running fast, and the money ledger must stay healthy:
 * nothing below zero, every coin from a named faucet, sinks keeping pace with
 * wages, and the live faucet and sink report adding up to the supply.
 */
import { describe, expect, it } from 'vitest';
import { simulate } from '../tools/sim.js';
import { YEAR_DAYS } from '../engine/chronicle.js';
import { realMsFor } from '../engine/clock.js';
import { EPOCH_MIN } from '../engine/travellers.js';
import { coreRegistry, coreSystems, newGame } from './lib/helpers.js';

const TURNS = Number(process.env.ALLQUERY_ECON_TURNS ?? 1500);
// about one and a half world hours a turn: 1500 turns is two world years
const STEP = Math.ceil((2 * YEAR_DAYS * realMsFor(24 * 60)) / 1500);

describe('two world years of play', () => {
  for (const bot of ['worker', 'trader', 'thief']) for (const seed of ['allquery-1', 'moss']) {
    it(bot + ' on ' + seed, async () => {
      const r = await simulate({ registry: coreRegistry(), systems: coreSystems, seed, bot, turns: TURNS, clockStep: STEP, startInTown: false });
      expect(r.failures).toEqual([]);
      if (TURNS >= 1500) expect(r.days).toBeGreaterThanOrEqual(2 * YEAR_DAYS - 1);
      // the report adds up: per currency, made less sunk is the supply, and none is negative
      const sum: Record<string, number> = {};
      for (const row of r.flows.rows) {
        expect(row.net).toBe(row.made - row.sunk);
        expect(Object.values(row.faucets).reduce((a, b) => a + b, 0)).toBe(row.made);
        expect(Object.values(row.sinks).reduce((a, b) => a + b, 0)).toBe(row.sunk);
        for (const f of Object.keys(row.faucets)) expect(f).toMatch(/^faucet:[a-z-]+(\/[a-z0-9-]+)?$/);
        for (const s of Object.keys(row.sinks)) expect(s).toMatch(/^sink:[a-z-]+$/);
        sum[row.cur] = (sum[row.cur] ?? 0) + row.net;
      }
      expect(sum).toEqual(r.flows.supply);
      for (const v of Object.values(r.flows.supply)) expect(v).toBeGreaterThanOrEqual(0);
      // wages are paid at most once a world day
      expect(r.ops['faucet:wage'] ?? 0).toBeLessThanOrEqual(r.days + 1);
      if (bot === 'worker') {
        const wages = r.flows.rows.reduce((a, row) => a + (row.faucets['faucet:wage'] ?? 0), 0);
        const sunk = r.flows.rows.reduce((a, row) => a + row.sunk, 0);
        expect(wages, 'the worker earned wages').toBeGreaterThan(0);
        // money sinks keep pace: a good share of what is earned leaves the economy again
        expect(sunk / wages).toBeGreaterThan(0.2);
      }
    }, 60000);
  }
});

describe('finite regional stock', () => {
  it('a merchant sells only the load they carry, once, and goods come from nowhere else', () => {
    for (const seed of ['allquery-1', 'moss', 'x7']) {
      const g = newGame(seed);
      g.game.command('look');
      const T = g.game.ctx.travellers, [x, y] = g.game.player.pos!;
      let checked = 0;
      for (let e = 1; e <= 6; e++) for (const { t } of T.near(x, y, g.clock.now() + realMsFor(e * EPOCH_MIN))) {
        const j = T.journey(t, e);
        const left = T.goodsLeft(t, e);
        if (j.outcome === 'robbed' || !j.goods) { expect(left).toEqual([]); continue; }
        expect(left.length).toBe(j.load);
        expect(new Set(left).size).toBe(left.length);
        // sell one: it is gone from the stock for good
        const sell = () => g.game.store.record({ op: 'spawn', id: left[0]!, kind: j.goods!, at: 'inv:' + g.game.player.id, v: 4, source: 'merchant' }, 'world', g.clock.now(), 4);
        sell();
        expect(T.goodsLeft(t, e)).toEqual(left.slice(1));
        expect(sell, 'the same crate cannot be sold twice').toThrow(/already exists/);
        checked++;
      }
      expect(checked, seed + ': some merchants with goods').toBeGreaterThan(0);
    }
  });
});
