/**
 * Version 50 (round 29, #344): a long journey is told in one line that names the country it went through, besides what it
 * passed; no stop and no tap.
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { ROAD_LOG_V } from '../systems/transport.js';

type L = { s?: string; opts?: string[] };
function told(seed: string, turns: number, fixedVersion?: number) {
  const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
  let cmd = 'look', long = 0, through = 0;
  for (let i = 0; i < turns; i++) {
    const lines = game.command(cmd).lines as L[];
    if (/^travel to /.test(cmd) && lines.some((l) => /^You walk a long way/.test(l.s ?? ''))) {
      long++;
      if (lines.some((l) => /^(?:Your way goes through|On the way through) /.test(l.s ?? ''))) through++;
    }
    const w = lines.filter((l) => l.opts?.length);
    cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
  }
  return { long, through };
}

describe('version 50: long journeys name the country they cross', () => {
  it('gates at 50', () => expect(ROAD_LOG_V).toBe(50));
  it('some long journeys are told by the lands they went through', () => {
    const r = ['lantern', 'copper', 'moss'].map((s) => told(s, 400));
    expect(r.reduce((a, b) => a + b.through, 0), JSON.stringify(r)).toBeGreaterThan(0);
  });
  it('before 50 none were', () => {
    const r = told('lantern', 400, ROAD_LOG_V - 1);
    expect(r.through).toBe(0);
  });
});
