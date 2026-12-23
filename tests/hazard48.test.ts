/**
 * Version 48 (#255): no tap leads into what the game warned of. A way out of a hazard keeps out of rooms with a trap still
 * set while there is another; hurt to half or less where every way on was warned of (or hurts), the tap is to mend first;
 * and a journey never stops to ask while standing on ground that hurts.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { TRAP_OUT_V } from '../systems/survival.js';
import { limits } from '../engine/life.js';
import type { GameContext } from '../engine/game.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;
type L = { s?: string; opts?: string[] };

describe('version 48: no tap into what was warned of', () => {
  it('gates at 48', () => expect(TRAP_OUT_V).toBe(48));

  it('hurt to half beside rooms all warned of, the tap is to mend before going on', () => {
    const run = (fixedVersion?: number) => {
      const { game } = newGame('hazard-255', { fixedVersion: fixedVersion ?? TRAP_OUT_V });
      play(game, ['look', 'hints off']);
      const c = ctx(game);
      for (const e of Object.values(c.world.exits(...c.pos()))) if (e?.to && !e.blocked) (c.player.signs ??= {})[e.to.join(',')] = 1;
      c.player.body!.hp = Math.floor(limits(c).hp * 0.45);
      const lines = game.command('look').lines as L[];
      return lines.filter((l) => l.opts?.length).pop()?.opts?.[0] ?? '';
    };
    expect(run()).toMatch(/^(rest|sleep)$/);
    expect(run(TRAP_OUT_V - 1)).not.toMatch(/^(rest|sleep)$/);
  });
});
