/** Rarity tiers for places (stage 4): most rooms are plain, a few remarkable, and wonders are rare. */
import { describe, expect, it } from 'vitest';
import { rarityLine, rarityOf, rarityScore, tierOf, TIERS } from '../engine/rarity.js';
import { newGame } from './lib/helpers.js';

describe.each(['allquery-1', 'moss', 'x7'])('rarity, seed %s', (seed) => {
  const g = newGame(seed);
  g.game.command('look');
  const W = g.game.world, K = g.game.ctx.creatures;

  it('keeps its promise: mostly plain, a few remarkable, wonders rare but there', () => {
    const n: Record<string, number> = { plain: 0, notable: 0, remarkable: 0, wondrous: 0 };
    let total = 0;
    for (let x = -64; x < 64; x++) for (let y = -64; y < 64; y += 2) {
      if (!W.room(x, y, 0).exists) continue;
      n[rarityOf(W, x, y, 0, K)]!++;
      total++;
    }
    expect(total).toBeGreaterThan(4000);
    expect(n.plain! / total).toBeGreaterThan(0.75);
    expect((n.remarkable! + n.wondrous!) / total).toBeLessThan(0.15);
    expect(n.wondrous! / total).toBeLessThan(0.015);
    expect(n.wondrous).toBeGreaterThan(0);
    expect(n.notable! + n.remarkable!).toBeGreaterThan(n.wondrous!);
  });

  it('comes from facts: the same in a fresh world, and only remarkable places get a line', () => {
    const h = newGame(seed).game;
    h.command('look');
    for (let x = -20; x < 20; x++) for (let y = -20; y < 20; y++) expect(rarityScore(h.world, x, y, 0, h.ctx.creatures)).toBe(rarityScore(W, x, y, 0, K));
    expect(TIERS.map((t) => rarityLine(t) !== null)).toEqual([false, false, true, true]);
    expect([0, 1, 2, 3, 4, 9].map(tierOf)).toEqual(['plain', 'notable', 'remarkable', 'remarkable', 'wondrous', 'wondrous']);
  });
});

it('a version 3 game says nothing about rarity', () => {
  const { game } = newGame('allquery-1', { fixedVersion: 3 });
  const lines = game.command('look').lines.map((l) => l.s).join('\n');
  expect(lines).not.toMatch(/nowhere else like this|stands out from the country/);
});
