/**
 * Version 47 (round 26, #169): riding a mount, `travel to` a trouble, a quarry or a person (a walk's way, not a place you
 * know) goes there as on foot, the mount along with you. Before, every such tap was refused once a mount was bought.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { walkHooks, type GameContext } from '../engine/game.js';
import { RIDE_WAY_V, riding } from '../systems/transport.js';

type Game = ReturnType<typeof newGame>['game'];
const ctxOf = (g: Game) => (g as unknown as { ctx: GameContext }).ctx;

function mounted(fixedVersion?: number) {
  const { game } = newGame('ride-47', { startInTown: false, ...(fixedVersion ? { fixedVersion } : {}) });
  play(game, ['look', 'hints off']);
  const c = ctxOf(game), id = 'test:camel';
  c.record({ op: 'spawn', id, kind: 'camel', at: c.key(), v: c.version, source: 'faucet:test' });
  c.record({ op: 'set', id, prop: 'owner', value: c.player.id });
  play(game, ['ride camel']);
  expect(riding(c)).not.toBeNull();
  // a way the game shows, four rooms off along open ground
  const [x, y] = c.pos();
  let to: string | undefined;
  for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) if (c.world.room(x + dx, y + dy, 0).exists) { to = x + dx + ',' + (y + dy) + ',0'; break; }
  expect(to).toBeDefined();
  const hook = () => [{ name: 'Testa\'s trouble', at: to! }];
  return { game, c, to: to!, hook };
}

describe('version 47: riding, travel to a trouble', () => {
  it('gates at 47', () => expect(RIDE_WAY_V).toBe(47));

  it('walks there with the mount, not "You could travel to ..."', () => {
    const { game, c, hook } = mounted();
    walkHooks.push(hook);
    try {
      const [x0, y0] = c.pos();
      const out = play(game, ['travel to testas trouble']).join('\n');
      expect(out).not.toMatch(/^You could travel to /m);
      expect(c.pos().slice(0, 2)).not.toEqual([x0, y0]);
      expect(riding(c)).not.toBeNull();
    } finally { walkHooks.splice(walkHooks.indexOf(hook), 1); }
  });

  it('older games refuse as before', () => {
    const { game, hook } = mounted(RIDE_WAY_V - 1);
    walkHooks.push(hook);
    try { expect(play(game, ['travel to testas trouble']).join('\n')).toMatch(/You could travel to |know of nowhere/); }
    finally { walkHooks.splice(walkHooks.indexOf(hook), 1); }
  });
});
