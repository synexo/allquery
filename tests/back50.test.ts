/**
 * Version 50 (#338): a journey never steps straight back into the room it just left (round 29 walked west and east 72
 * times and ended where it began), and one that comes back to where it set out is set aside and said plainly.
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { BACKSTEP_V } from '../systems/transport.js';

type L = { s?: string; opts?: string[] };
const PAIRS = /(north|south|east|west), (north|south|east|west), \1, \2, \1, \2/;

function run(fixedVersion: number) {
  let travels = 0, bounces = 0;
  for (const seed of ['lantern', 'copper', 'moss', 'allquery-1', 'salt', 'playtest']) {
    const { game } = newGame(seed, { fixedVersion });
    let cmd = 'look';
    for (let i = 0; i < 400; i++) {
      const lines = game.command(cmd).lines as L[], text = lines.map((l) => l.s ?? '').join('\n');
      if (/^travel to /.test(cmd)) { travels++; if (PAIRS.test(text)) bounces++; }
      const w = lines.filter((l) => l.opts?.length);
      cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
    }
  }
  return { travels, bounces };
}

describe('version 50: no journey back and forth', () => {
  it('gates at 50', () => expect(BACKSTEP_V).toBe(50));
  it('no journey walks the same two steps back and forth', () => {
    const r = run(BACKSTEP_V);
    expect(r.travels).toBeGreaterThan(20);
    expect(r.bounces).toBe(0);
    expect(run(BACKSTEP_V - 1).bounces).toBeGreaterThan(0);
  });
});
