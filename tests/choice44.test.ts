/**
 * Version 44 (issue #67): in a town, the offer comes with up to two other kinds of next step beside it (someone to talk
 * to, work, a job, a lesson, a trouble's way), so a player who taps has a real choice and not one road.
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { CHOICE_V, CHOICES } from '../engine/next.js';
import { CURATE_V } from '../engine/curator.js';
import type { Line } from '../engine/systems.js';

const kind = (o: string) => /^(?:go|travel to) /.test(o) ? 'walk' : o.split(' ')[0]!;

/** Over a tap-only run, the offers made with more than one kind of step, and any made with two of one kind. */
function run(seed: string, version?: number): { real: number; same: number; most: number } {
  const { game } = newGame(seed, version ? { fixedVersion: version } : {});
  let cmd = 'look', real = 0, same = 0, most = 0;
  for (let i = 0; i < 500; i++) {
    const lines = game.command(cmd).lines as Line[];
    for (const l of lines) {
      if (l.t !== 'suggest' || !l.opts?.length || !/Or you could: /.test(l.s as string)) continue;
      const k = l.opts.map(kind);
      if (new Set(k).size > 1) real++;
      // (version 51: two ways to go with purposes of their own may stand side by side when there is nothing else, and a
      // scene's answers are the ways to answer one choice, beside something else to do)
      const k2 = (version ?? 99) >= CURATE_V ? k.filter((x) => x !== 'walk' && x !== 'choose') : k;
      if (new Set(k2).size < k2.length) same++;
      most = Math.max(most, l.opts.length);
    }
    const w = lines.filter((l) => l.opts?.length);
    // a tapper that takes the last choice offered, to walk the other roads too
    cmd = w.length ? w[w.length - 1]!.opts![i % 2 ? w[w.length - 1]!.opts!.length - 1 : 0]! : 'look';
  }
  return { real, same, most };
}

describe('version 45: real choices in town', () => {
  it('offers other kinds of step beside the first, never two of a kind, never more than three', () => {
    expect(CHOICE_V).toBe(45);
    let real = 0;
    for (const seed of ['moss', 'lantern']) {
      const r = run(seed);
      real += r.real;
      expect(r.same, seed).toBe(0);
      expect(r.most, seed).toBeLessThanOrEqual(1 + CHOICES);
    }
    expect(real).toBeGreaterThan(5);
  });

  it('older games offer one step as before', () => {
    expect(run('moss', CHOICE_V - 1).real).toBe(0);
  });
});
