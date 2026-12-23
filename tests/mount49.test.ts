/**
 * Version 49 (#305): a mount tires by every eight rooms led or ridden a step at a time, as a ride does, and a mount too
 * tired to carry you is led on foot by `travel` instead of refusing.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { walkHooks, type GameContext } from '../engine/game.js';
import { MOUNT_PACE_V, fuelOf, riding } from '../systems/transport.js';

const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;

function mounted(fixedVersion: number, fuel?: number) {
  const { game } = newGame('mount-49', { startInTown: false, fixedVersion });
  play(game, ['look', 'hints off']);
  const c = ctxOf(game), id = 'test:camel';
  c.record({ op: 'spawn', id, kind: 'camel', at: c.key(), v: c.version, source: 'faucet:test' });
  c.record({ op: 'set', id, prop: 'owner', value: c.player.id });
  if (fuel !== undefined) c.record({ op: 'set', id, prop: 'fuel', value: { n: fuel, t: c.clock.now() } });
  play(game, ['ride camel']);
  expect(riding(c)).not.toBeNull();
  return { game, c };
}

const open = (c: GameContext) => Object.entries(c.world.exits(...c.pos())).find(([, e]) => e?.to && !e.blocked)?.[0];
const NAME: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west' };

describe('version 49: a mount that tires at a ride\'s pace, and is led when spent', () => {
  it('gates at 49', () => expect(MOUNT_PACE_V).toBe(49));

  it('eight steps ridden cost what one ride of eight rooms does', () => {
    const { game, c } = mounted(MOUNT_PACE_V);
    const r = riding(c)!, before = fuelOf(c, r.o, r.T);
    for (let i = 0; i < 8; i++) { const d = open(c); if (d) play(game, ['go ' + NAME[d]]); }
    expect(before - fuelOf(c, r.o, r.T)).toBeLessThanOrEqual(r.T.cost);
  });

  it('older games tire a mount by every step', () => {
    const { game, c } = mounted(MOUNT_PACE_V - 1);
    const r = riding(c)!, before = fuelOf(c, r.o, r.T);
    for (let i = 0; i < 8; i++) { const d = open(c); if (d) play(game, ['go ' + NAME[d]]); }
    expect(before - fuelOf(c, r.o, r.T)).toBeGreaterThan(r.T.cost);
  });

  it('too tired to carry you, travel leads it on foot', () => {
    const { game, c } = mounted(MOUNT_PACE_V, 0);
    const [x, y] = c.pos();
    let to: string | undefined;
    for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) if (c.world.room(x + dx, y + dy, 0).exists) { to = x + dx + ',' + (y + dy) + ',0'; break; }
    const hook = () => [{ name: 'Testa\'s trouble', at: to! }];
    walkHooks.push(hook);
    try {
      const at = c.key(), out = play(game, ['travel to testas trouble']).join('\n');
      expect(out).toMatch(/lead it on foot/);
      expect(c.key()).not.toBe(at);
      expect(riding(c)).not.toBeNull();
    } finally { walkHooks.splice(walkHooks.indexOf(hook), 1); }
  });
});
