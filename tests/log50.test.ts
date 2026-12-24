/**
 * Version 50: a long journey says in one line what it passed on the way (towns gone through, sights by the way), at most
 * three, without stopping for them.
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { LOG_MAX, LOG_V } from '../systems/transport.js';

type L = { s?: string; opts?: string[] };

function journeys(seed: string, fixedVersion?: number) {
  const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
  let cmd = 'look', travels = 0;
  const logs: string[] = [];
  for (let i = 0; i < 300; i++) {
    const lines = game.command(cmd).lines as L[];
    if (/^travel to /.test(cmd)) { travels++; const l = lines.find((x) => /^On the way you pass /.test(x.s ?? '')); if (l) logs.push(l.s!); }
    const w = lines.filter((l) => l.opts?.length);
    cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
  }
  return { travels, logs };
}

describe('version 50: journeys that read like journeys', () => {
  it('gates at 50', () => expect(LOG_V).toBe(50));
  it('a long journey says what it passed, in one line of at most three things', () => {
    const r = journeys('lantern');
    expect(r.logs.length).toBeGreaterThan(5);
    for (const l of r.logs) expect(l.split(/, | and /).length).toBeLessThanOrEqual(LOG_MAX);
  });
  it('older games say nothing of it', () => expect(journeys('lantern', LOG_V - 1).logs).toEqual([]));
});
