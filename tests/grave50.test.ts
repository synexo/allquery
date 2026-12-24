/**
 * Version 50 (#151): your grave a few rooms off with things still in it is offered the way back to, not only on its own
 * square (round 18 stood one room from it and nothing said so).
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { GRAVE_WAY_V } from '../systems/survival.js';

const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;
type L = { s?: string; opts?: string[] };

function buried(fixedVersion?: number) {
  const { game } = newGame('copper', { startInTown: false, ...(fixedVersion ? { fixedVersion } : {}) });
  play(game, ['look', 'hints off']);
  const c = ctxOf(game), [x, y] = c.pos();
  let at: string | undefined;
  for (const [dx, dy] of [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 0], [-2, 0]]) if (c.world.room(x + dx!, y + dy!, 0).exists) { at = (x + dx!) + ',' + (y + dy!) + ',0'; break; }
  c.player.deaths = 1;
  const id = 'grave:' + c.player.id + ':1';
  c.record({ op: 'spawn', id, kind: 'grave', at: at!, v: c.version, source: 'death' });
  c.record({ op: 'set', id, prop: 'of', value: c.player.id });
  c.record({ op: 'spawn', id: 'test:blade', kind: 'torch', at: at!, v: c.version, source: 'faucet:test' });
  c.transfer('test:blade', at!, id);
  return { game, c };
}

describe('version 50: the way back to your grave', () => {
  it('gates at 50', () => expect(GRAVE_WAY_V).toBe(50));
  it('a few rooms off, the way to it is offered', () => {
    const { game } = buried();
    const said = (game.command('look').lines as L[]).map((l) => l.s ?? '').join('\n');
    expect(said).toMatch(/Your grave is near/);
  });
  it('older games say nothing of it', () => {
    const { game } = buried(GRAVE_WAY_V - 1);
    expect((game.command('look').lines as L[]).map((l) => l.s ?? '').join('\n')).not.toMatch(/Your grave is near/);
  });
});
