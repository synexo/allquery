/**
 * Version 44 (issue #64): when something could kill the player, its offer is the only one a turn shows. A trouble's way,
 * a sight or a person no longer pulls the other way on a second line, so a player who taps isn't swung back and forth.
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { ONE_LINE_V, oneLine } from '../engine/next.js';
import type { GameContext } from '../engine/game.js';

import type { Line } from '../engine/systems.js';
const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;

/** Turns, over a tap-only run, whose lines offer walks that lead different ways. */
function clashes(seed: string, version?: number): number {
  const { game } = newGame(seed, version ? { fixedVersion: version } : {});
  let cmd = 'look', n = 0;
  for (let i = 0; i < 600; i++) {
    const w = (game.command(cmd).lines as Line[]).filter((l) => l.opts?.length);
    if (new Set(w.map((l) => l.opts![0]).filter((o) => /^(?:go|travel to) /.test(o))).size > 1) n++;
    cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
  }
  return n;
}

describe('version 45: one line when it matters', () => {
  it('takes every other walk off, keeps what the lines say, and a suggestion left with no tap is plain text', () => {
    expect(ONE_LINE_V).toBe(45);
    const { game } = newGame('oneline-1');
    const c = ctx(game);
    const out: Line[] = [
      { t: 'text', s: 'You see a path.' },
      { t: 'suggest', s: 'The way to Naenmi goes south. You could try: go s.', opts: ['go s', 'travel to naenmi'] },
      { t: 'hint', s: 'Ask where water is.', opts: ['where is water'] },
      { t: 'suggest', s: 'You are parched.', opts: ['go north', 'drink water'] },
    ];
    oneLine(c, out, 'go north');
    expect(out.map((l) => l.t)).toEqual(['text', 'dim', 'hint', 'suggest']);
    expect(out[1]!.opts).toBeUndefined();
    expect(out[2]!.opts).toEqual(['where is water']);
    expect(out[3]!.opts).toEqual(['go north', 'drink water']);
  });

  it('a player who only taps is never offered two ways to walk at once in a danger', () => {
    let before = 0;
    for (const seed of ['moss', 'lantern']) {
      expect(clashes(seed), seed).toBe(0);
      before += clashes(seed, ONE_LINE_V - 1);
    }
    expect(before).toBeGreaterThan(0);
  });
});
