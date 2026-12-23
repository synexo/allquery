/**
 * Version 49 (#257; Joseph: "only real decisions"): a journey stops only for a choice worth making: a foe ahead, someone
 * in trouble, or a find the player lacks or that is worth a good deal; never for a sight, and the "bearings" line goes.
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { REAL_V } from '../systems/transport.js';

type L = { s?: string; opts?: string[] };
function run(seed: string, turns: number, fixedVersion: number) {
  const { game } = newGame(seed, { fixedVersion });
  let cmd = 'look', travels = 0, sights = 0, bearings = 0, finds = 0;
  for (let i = 0; i < turns; i++) {
    const lines = game.command(cmd).lines as L[], text = lines.map((l) => l.s ?? '').join('\n');
    if (/^travel to /.test(cmd)) {
      travels++;
      if (/^You come upon /m.test(text)) sights++;
      if (/You stop to get your bearings/.test(text)) bearings++;
      if (/^You spot .* by the way/m.test(text)) finds++;
    }
    const w = lines.filter((l) => l.opts?.length);
    cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
  }
  return { travels, sights, bearings, finds };
}

describe('version 49: journeys stop only for real decisions', () => {
  it('gates at 49', () => expect(REAL_V).toBe(49));

  it('no stops for sights, fewer bearings lines and no more stops for finds than before', () => {
    let now = { travels: 0, sights: 0, bearings: 0, finds: 0 }, before = { ...now };
    for (const seed of ['lantern', 'copper', 'moss']) {
      const a = run(seed, 300, REAL_V), b = run(seed, 300, REAL_V - 1);
      for (const k of Object.keys(now) as (keyof typeof now)[]) { now[k] += a[k]; before[k] += b[k]; }
    }
    expect(now.travels).toBeGreaterThan(10);
    expect(now.sights).toBe(0);
    // (the bearings line stays for a journey that walked its full length; it no longer comes with a stop's own choice)
    expect(now.bearings).toBeLessThan(before.bearings);
    expect(before.sights).toBeGreaterThan(0);
    expect(now.finds).toBeLessThanOrEqual(before.finds);
  });
});
