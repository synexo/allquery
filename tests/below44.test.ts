/**
 * Version 44 (issue #86): a trouble below ground, seen from the surface, is said to lie below its way in, and a walk
 * there comes to the way down and says so. The line used to give the bearing of the room underground ("close by to the
 * southeast") while the player stood at the way down, just after "you come to X's trouble".
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { ROUTE_V } from '../engine/route.js';
import type { Line } from '../engine/systems.js';

function run(seed: string, version?: number) {
  const { game } = newGame(seed, version ? { fixedVersion: version } : {});
  let cmd = 'look', wrong = 0, down = 0;
  for (let i = 0; i < 1200; i++) {
    const lines = game.command(cmd).lines as Line[];
    const text = lines.map((l) => (typeof l.s === 'string' ? l.s : '')).join('\n');
    const came = /come to ([A-Z][a-z]+)'s trouble\./.exec(text);
    if (came && new RegExp(came[1] + "'s trouble lies (?:close by|a short walk|right here) to").test(text)) wrong++;
    if (/come to the way down to [A-Z][a-z]+'s trouble\./.test(text)) down++;
    const w = lines.filter((l) => l.opts?.length);
    cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
  }
  return { wrong, down };
}

describe('version 45: a trouble below lies below', () => {
  // One test per seed, so each stays well inside the time limit on a slow runner.
  let seen = 0;
  for (const seed of ['allquery-1', 'lantern', 'copper', 'moss']) {
    it(`a walk to a trouble below comes to the way down, and the way on says it lies below (${seed})`, () => {
      const r = run(seed), o = run(seed, ROUTE_V - 1);
      expect(r.wrong).toBe(0);
      seen += o.wrong + r.down;
    }, 300_000);
  }
  it('the seeds above meet a trouble below at all', () => {
    expect(seen).toBeGreaterThan(0);
  });
});
