/**
 * Version 40 (round 15 playtest reviews): offers that walk the player back and forth are set aside, fights are weighed
 * against what is left of a creature, a hazard's way out takes the way up and not the room just left, a quarantine
 * guard's line is a whole sentence, and a courtship is carried through to the one courted.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { FLOW_V, failed, LOOP_STEPS } from '../engine/next.js';
import { odds } from '../systems/combat.js';
import type { GameContext } from '../engine/game.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;

describe('version 40: smoother play', () => {
  it('gates at 40 and has the turned-fight line', () => {
    expect(FLOW_V).toBe(40);
    const { game } = newGame('flow-1');
    play(game, ['look']);
    expect(ctx(game).world.phrases('fight.turned')[0]).toContain('{it}');
  });

  it('two commands that only walk between two rooms are both set aside', () => {
    let ran = 0;
    for (const fixed of [FLOW_V, FLOW_V - 1]) {
      const { game } = newGame('flow-2', fixed === FLOW_V ? {} : { fixedVersion: fixed });
      play(game, ['look']);
      const c = ctx(game), ex = c.world.exits(...c.pos());
      const [d, e] = Object.entries(ex).find(([, e]) => e.to && !e.blocked && e.to[2] === c.pos()[2])!;
      const back = c.world.exits(...e.to!), r = Object.entries(back).find(([, b]) => b.to?.join(',') === c.key())?.[0];
      if (!r) continue;
      const name = (k: string) => c.registry.require<{ id: string; name: string }>('directions', k).name;
      const there = 'go ' + name(d), home = 'go ' + name(r);
      const cmds: string[] = [];
      for (let i = 0; i < LOOP_STEPS + 1; i++) cmds.push(i % 2 ? home : there);
      play(game, cmds);
      expect(failed(c, there) && failed(c, home), 'version ' + fixed).toBe(fixed >= FLOW_V);
      ran++;
    }
    expect(ran).toBe(2);
  });

  it('a hurt creature is easier to beat than a fresh one', () => {
    const { game } = newGame('flow-3');
    play(game, ['look']);
    const c = ctx(game);
    let k = null as ReturnType<typeof c.creatures.creaturesAt>[number] | null;
    for (let x = -30; x <= 30 && !k; x++) for (let y = -30; y <= 30 && !k; y++) {
      k = c.creatures.creaturesAt(x, y, 0, c.clock.now()).find((o) => (o.def.behaviour === 'predator' || o.def.behaviour === 'territorial') && o.def.hp >= 6) ?? null;
    }
    expect(k).toBeTruthy();
    const fresh = odds(c, { ...k!, at: '' })!, hurt = odds(c, { ...k!, at: '', hp: 1 })!;
    expect(hurt).toBeGreaterThan(fresh);
    expect(hurt).toBeGreaterThan(0.6);
  });
});
