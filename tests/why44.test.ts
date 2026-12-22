/**
 * Version 44 (issue #84): every step the game offers says why: where it leads, what it is for below ground, or why this
 * way on a stroll (the road, or the way gone longest ago). A bare "You could try: go east." told a goal from a wander.
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { WHY_V } from '../engine/next.js';
import type { Line } from '../engine/systems.js';

/** Bare step offers over a tap-only run. */
function bare(seed: string, version?: number): number {
  const { game } = newGame(seed, version ? { fixedVersion: version } : {});
  let cmd = 'look', n = 0;
  for (let i = 0; i < 500; i++) {
    const w = (game.command(cmd).lines as Line[]).filter((l) => l.opts?.length);
    for (const l of w) if (l.t === 'suggest' && /^You could try: go [a-z]+\.$/.test(String(l.s))) n++;
    cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
  }
  return n;
}

describe('version 45: every step says why', () => {
  it('gates at 45 and has its words', () => {
    expect(WHY_V).toBe(45);
  });

  it('a player who only taps is told why each step, where older games said only the step', () => {
    let now = 0, before = 0;
    for (const seed of ['moss', 'lantern', 'copper']) { now += bare(seed); before += bare(seed, WHY_V - 1); }
    expect(before).toBeGreaterThan(10);
    expect(now).toBeLessThan(before / 5);
  });
});
