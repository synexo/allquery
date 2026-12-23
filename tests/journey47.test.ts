/**
 * Version 47 (#220): travel is a journey. A walk goes round creatures that would fight when there is a way round, goes
 * on to the end, stops only for someone with a need, a creature in the way with no way round or one at you, and says
 * what it kept clear of.
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { JOURNEY_V } from '../systems/transport.js';

/** Tap the game's own offer each turn; count travels, and travels that arrived. */
function trips(seed: string, turns: number, fixedVersion?: number) {
  const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
  let cmd = 'look', travels = 0, arrived = 0, skirted = 0;
  for (let i = 0; i < turns; i++) {
    const lines = game.command(cmd).lines as { s?: string; opts?: string[] }[];
    const text = lines.map((l) => l.s ?? '').join(' ');
    if (/^travel to /.test(cmd)) { travels++; if (/come (?:at last )?to /.test(text)) arrived++; if (/keep clear of/.test(text)) skirted++; }
    const w = lines.filter((l) => l.opts?.length);
    cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
  }
  return { travels, arrived, skirted };
}

describe('version 47: travel is a journey', () => {
  it('most travels arrive, and say what they kept clear of', () => {
    for (const seed of ['lantern', 'copper']) {
      const now = trips(seed, 250), before = trips(seed, 250, JOURNEY_V - 1);
      expect(now.travels, seed).toBeGreaterThan(10);
      expect(now.arrived / now.travels, seed).toBeGreaterThan(0.6);
      expect(now.arrived / now.travels, seed).toBeGreaterThan(before.arrived / Math.max(1, before.travels));
      expect(now.skirted, seed).toBeGreaterThan(0);
      expect(before.skirted, seed).toBe(0);
    }
  });

  it('a creature in the way that would likely win is never offered as "face it" (#207)', () => {
    for (const seed of ['lantern', 'copper', 'moss', 'allquery-1']) {
      const { game } = newGame(seed);
      let cmd = 'look', bad = 0;
      for (let i = 0; i < 300; i++) {
        const lines = game.command(cmd).lines as { s?: string; opts?: string[] }[];
        const text = lines.map((l) => l.s ?? '').join(' ');
        if (/surely kill you|likely hurt you badly/.test(text) && /to face it/.test(text)) bad++;
        const w = lines.filter((l) => l.opts?.length);
        cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
      }
      expect(bad, seed).toBe(0);
    }
  });
});
