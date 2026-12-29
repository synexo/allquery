/**
 * Version 51, loops (#299): short back-and-forth stretches between two rooms that the loop breaker let run four or five
 * steps. A cull's tracks are followed, not walked back to the empty lair; a way round a room left out goes on round it, and
 * a place that is itself left out (the room just fled) gets no way; calling on someone counts as seeing them; someone is
 * pointed to only for a need that could be taken on, and someone here with a need not yet heard is talked to first; the
 * bounty's nearest fair quarry is the one gone to; and the destiny's way to work goes only to work taken on.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play, coreRegistry, coreSystems } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { ROUND_KEPT_V } from '../engine/next.js';
import { jobPlaces, NEAR_FITS_V, NEED_TALK_V, ON_TRACK_V } from '../systems/quests.js';
import { NEAREST_QUARRY_V } from '../systems/earn.js';
import { STOP_SAID_V } from '../systems/transport.js';
import { CHOOSING_SAID_V, HOME_NEXT_V } from '../systems/destiny.js';
import { REALM_JOB_V } from '../systems/quests.js';
import { playDestiny } from '../tools/destiny.js';
import { playtestPlan } from '../tools/playtest.js';

const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;

/** Stretches of four steps or more that only go back and forth between two rooms. */
function pingPongs(keys: string[]): number[] {
  const out: number[] = [];
  for (let i = 0; i + 3 < keys.length;) {
    const a = keys[i], b = keys[i + 1];
    let j = i + 2;
    if (a !== b) while (j < keys.length && keys[j] === ((j - i) % 2 === 0 ? a : b)) j++;
    if (a !== b && j - i >= 4) { out.push(i + 1); i = j; } else i++;
  }
  return out;
}

describe('version 51: loops (#299)', () => {
  it('gates at the open version', () => { for (const v of [ON_TRACK_V, ROUND_KEPT_V, NEAR_FITS_V, NEED_TALK_V, NEAREST_QUARRY_V, STOP_SAID_V, REALM_JOB_V, CHOOSING_SAID_V, HOME_NEXT_V]) expect(v).toBe(51); });

  it('wealth names a home as its next step until one is had (#402)', () => {
    for (const v of [HOME_NEXT_V, HOME_NEXT_V - 1]) {
      const { game } = newGame('allquery-1', { startInTown: true, fixedVersion: v });
      play(game, ['look', 'hints off', 'destiny wealth']);
      const line = (game.command('destiny').lines as { s?: string }[]).map((l) => String(l.s)).find((s) => /^> Wealth/.test(s)) ?? '';
      expect(line).toMatch(v >= HOME_NEXT_V ? /next, a home\./ : /next, a mount/);
    }
  });

  it('with no work taken on, there is no place of work to walk to', () => {
    const { game } = newGame('allquery-1', { startInTown: true });
    play(game, ['look', 'hints off']);
    expect(jobPlaces(ctxOf(game))).toEqual([]);
  });

  it('a player who only taps goes back and forth between two rooms for four steps at most rarely', async () => {
    const found: Record<string, number[]> = {};
    for (const destiny of ['wealth', 'lineage']) {
      const job = playtestPlan().find((j) => j.destiny === destiny)!;
      const keys: string[] = [];
      await playDestiny({ registry: coreRegistry(), systems: coreSystems, seed: job.seed, destiny, botSeed: job.botSeed, turns: 1000,
        record: (_t, _input, _r, g) => { keys.push(ctxOf(g).key()); } });
      found[destiny] = pingPongs(keys);
    }
    // (main before this pass: wealth 2 and lineage 1, the tracks and the calls on Pipemo)
    expect(found).toEqual({ wealth: [], lineage: [] });
  }, 600_000);
});
