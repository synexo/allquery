/**
 * Version 48 (round 18 playtest issue #163): making never uses up a thing a job waits for, as eating and selling don't.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { plan, SPARE_MAKE_V } from '../systems/craft.js';
import { promisedHooks } from '../engine/next.js';
import type { GameContext } from '../engine/game.js';
import type { RecipeDef } from '../engine/types.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
let n = 0;
function give(c: GameContext, kind: string): string {
  const id = 'test:spare:' + kind + ':' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
  return id;
}

describe('version 48: making keeps what a job waits for (#163)', () => {
  it('a recipe lacks a part that is promised to someone, and has it once it is not', () => {
    const { game } = newGame('spare-1', { fixedVersion: SPARE_MAKE_V });
    play(game, ['look', 'hints off']);
    const c = ctx(game);
    const R = c.registry.get<RecipeDef>('recipes', 'bandage')!;
    give(c, 'knife');
    for (const o of c.inventory().filter((t) => t.tags.includes('cloth'))) c.transfer(o.id, c.invKey, c.key());
    const cloth = give(c, 'ribbon');
    expect(plan(c, R).missing).toEqual([]);
    let promised = cloth;
    const hook = (_c: GameContext, o: { id: string }) => o.id === promised;
    promisedHooks.push(hook);
    try {
      expect(plan(c, R).missing.length).toBe(1);
      expect(plan(c, R).inputs.some((o) => o.id === cloth)).toBe(false);
      expect(play(game, ['make bandage']).join('\n')).toMatch(/still need/);
      expect(c.inventory().some((o) => o.id === cloth)).toBe(true);
      promised = '';
      expect(plan(c, R).inputs.some((o) => o.id === cloth)).toBe(true);
    } finally { promisedHooks.splice(promisedHooks.indexOf(hook), 1); }
  });

  it('an older game is as it was', () => {
    const { game } = newGame('spare-1', { fixedVersion: 47 });
    play(game, ['look', 'hints off']);
    const c = ctx(game);
    const R = c.registry.get<RecipeDef>('recipes', 'bandage')!;
    give(c, 'knife');
    for (const o of c.inventory().filter((t) => t.tags.includes('cloth'))) c.transfer(o.id, c.invKey, c.key());
    const cloth = give(c, 'ribbon');
    const hook = (_c: GameContext, o: { id: string }) => o.id === cloth;
    promisedHooks.push(hook);
    try { expect(plan(c, R).missing).toEqual([]); } finally { promisedHooks.splice(promisedHooks.indexOf(hook), 1); }
  });
});
