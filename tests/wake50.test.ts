/**
 * Version 50: the healers never bring a player back somewhere with no way on (a tapper on the moss seed woke in a town
 * ringed by deep water and stood there for the rest of the run).
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { WAKE_OUT_V, die } from '../engine/life.js';

type L = { s?: string; opts?: string[] };
const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;

describe('version 50: waking with a way on', () => {
  it('gates at 50', () => expect(WAKE_OUT_V).toBe(50));
  it('every waking after a death has a way on', () => {
    let wakes = 0;
    for (const seed of ['moss', 'lantern', 'copper']) {
      const { game } = newGame(seed, {});
      const c = ctx(game);
      let cmd = 'look';
      for (let i = 0; i < 600; i++) {
        const d0 = c.player.deaths ?? 0;
        const lines = game.command(cmd).lines as L[];
        // (a death now and then, since a player who only taps may not die at all: since version 50 these seeds don't)
        if (i % 150 === 149 && (c.player.deaths ?? 0) === d0) die(c, 'a fall');
        if ((c.player.deaths ?? 0) > d0) {
          wakes++;
          expect(Object.values(c.world.exits(...c.pos())).some((e) => e?.to && !e.blocked), seed + ' at ' + c.key()).toBe(true);
        }
        const w = lines.filter((l) => l.opts?.length);
        cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
      }
    }
    expect(wakes).toBeGreaterThan(0);
  }, 300_000);
});
