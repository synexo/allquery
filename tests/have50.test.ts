/**
 * Version 50: a journey doesn't stop for a find of a kind already carried, a light with one carried, or a weapon no better
 * than the best carried (round 29 stopped for six rusty crude blades with one in hand).
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { HAVE_V } from '../systems/transport.js';

type L = { s?: string; opts?: string[] };
const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;

function stops(fixedVersion: number) {
  let all = 0, had = 0;
  for (const seed of ['lantern', 'copper', 'moss', 'salt']) {
    const { game } = newGame(seed, { fixedVersion });
    const c = ctx(game);
    let cmd = 'look';
    for (let i = 0; i < 600; i++) {
      const kinds = new Set(c.inventory().map((o) => o.kind));
      const lines = game.command(cmd).lines as L[];
      const spot = /^travel to /.test(cmd) ? lines.find((l) => l.opts?.[0]?.startsWith('take ') && /by the way/.test(l.s ?? '')) : undefined;
      if (spot) { all++; const it = c.roomThings(c.key()).find((o) => o.portable && spot.opts![0]!.includes(o.name.split(' ').pop()!)); if (it && kinds.has(it.kind)) had++; }
      const w = lines.filter((l) => l.opts?.length);
      cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
    }
  }
  return { all, had };
}

describe('version 50: no stop for a find already carried', () => {
  it('gates at 50', () => expect(HAVE_V).toBe(50));
  it('a journey never stops for something of a kind already carried', () => {
    const now = stops(HAVE_V), old = stops(HAVE_V - 1);
    expect(now.had).toBe(0);
    expect(old.had).toBeGreaterThan(0);
  }, 600_000);
});
