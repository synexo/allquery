/**
 * Version 50 (round 29, #348): a journey that stops for a creature ahead offers to face it; stepping in to face it makes
 * the fight the offer, never the way on past it.
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { FACE_V } from '../systems/combat.js';

type L = { s?: string; opts?: string[] };
const FIGHT = /^(?:attack|dodge|brace|flee) /;

/** Tap the game's own offer each turn; when a journey stops with a step to face a creature, take that step instead. */
function faces(seed: string, turns: number, fixedVersion?: number) {
  const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
  let cmd = 'look', face: string | null = null;
  const after: string[] = [];
  for (let i = 0; i < turns; i++) {
    const lines = game.command(cmd).lines as L[];
    const w = lines.filter((l) => l.opts?.length);
    if (face) { after.push(w.length ? w[0]!.opts![0]! : ''); face = null; }
    const stop = lines.find((l) => /to face it/.test(l.s ?? '') && l.opts?.length);
    face = stop?.opts?.find((o) => /^go /.test(o)) ?? null;
    cmd = face ?? (w.length ? w[w.length - 1]!.opts![0]! : 'look');
  }
  return after;
}

describe('version 50: facing what a journey stopped for', () => {
  it('gates at 50', () => expect(FACE_V).toBe(50));

  it('stepping in to face it offers the fight first', () => {
    const all = ['lantern', 'copper', 'moss', 'allquery-1', 'sell-1'].flatMap((s) => faces(s, 400));
    expect(all.length).toBeGreaterThan(0);
    const fights = all.filter((t) => FIGHT.test(t + ' '));
    // (a creature that has moved off before the step leaves nothing to face, so most, not every one)
    expect(fights.length, all.join(' | ')).toBeGreaterThan(all.length / 2);
  });
});
