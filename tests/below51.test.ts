/**
 * Version 51, below ground (#414): a trap's sign is forgotten once the trap is made safe or set off, and below ground with
 * nothing new the way up found by a search is the step (on your guard past a sign), so a player who only taps doesn't go
 * round rooms already walked.
 */
import { describe, expect, it } from 'vitest';
import { coreRegistry, coreSystems } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { UP_SEARCH_V } from '../engine/next.js';
import { SIGN_GONE_V } from '../systems/society.js';
import { playDestiny } from '../tools/destiny.js';
import { playtestPlan } from '../tools/playtest.js';

const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;

describe('version 51: below ground (#414)', () => {
  it('gates at the open version', () => { for (const v of [UP_SEARCH_V, SIGN_GONE_V]) expect(v).toBe(51); });

  it('below ground, no long walks over rooms already walked, and no sign kept for a trap made safe', async () => {
    let below = 0, longest = 0, stale = 0;
    for (const destiny of ['artistry', 'lineage']) {
      const job = playtestPlan().find((j) => j.destiny === destiny)!;
      const seen = new Set<string>();
      let run = 0;
      await playDestiny({ registry: coreRegistry(), systems: coreSystems, seed: job.seed, destiny, botSeed: job.botSeed, turns: 800, story: 'on',
        record: (_t, input, _r, g) => {
          const c = ctxOf(g), k = c.key(), z = c.pos()[2];
          if (z < 0) below++;
          if (z < 0 && (/^go /.test(input) || input === 'press on') && seen.has(k)) run++;
          else { longest = Math.max(longest, run); run = 0; }
          seen.add(k);
          for (const s of Object.keys(c.player.signs ?? {})) if (c.store.prop('trap@' + s, 'state')) stale++;
        } });
    }
    expect(below).toBeGreaterThan(20);
    // (version 51, creatures in cousins: five, once a walk toward a locked door turned back on seeing what waits past it)
    expect(longest).toBeLessThanOrEqual(5);
    expect(stale).toBe(0);
  }, 400_000);
});
