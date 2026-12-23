/**
 * Version 48 (#146): a vehicle that can't go any further (out of fuel with none carried, or broken) is left where it
 * stands, and `travel to` goes on foot instead of being refused again and again.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { walkHooks, type GameContext } from '../engine/game.js';
import { LEAVE_V, riding } from '../systems/transport.js';

const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;

function stranded(fixedVersion: number) {
  const { game } = newGame('leave-48', { startInTown: false, fixedVersion });
  play(game, ['look', 'hints off']);
  const c = ctxOf(game), id = 'test:buggy';
  c.record({ op: 'spawn', id, kind: 'dune buggy', at: c.key(), v: c.version, source: 'faucet:test' });
  c.record({ op: 'set', id, prop: 'owner', value: c.player.id });
  c.record({ op: 'set', id, prop: 'fuel', value: { n: 0, t: c.clock.now() } });
  play(game, ['ride dune buggy']);
  expect(riding(c)).not.toBeNull();
  const [x, y] = c.pos();
  let to: string | undefined;
  for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) if (c.world.room(x + dx, y + dy, 0).exists) { to = x + dx + ',' + (y + dy) + ',0'; break; }
  const hook = () => [{ name: 'Testa\'s trouble', at: to! }];
  walkHooks.push(hook);
  try {
    const at = c.key(), out = play(game, ['travel to testas trouble']).join('\n');
    return { c, at, out, id };
  } finally { walkHooks.splice(walkHooks.indexOf(hook), 1); }
}

describe('version 48: a vehicle that can go no further is left', () => {
  it('gates at 48', () => expect(LEAVE_V).toBe(48));

  it('out of fuel, travel leaves the buggy where it stands and walks on', () => {
    const { c, at, out, id } = stranded(LEAVE_V);
    expect(out).toMatch(/leave it here and go on foot/);
    expect(riding(c)).toBeNull();
    expect(c.store.locationOf(id)).toBe(at);
    expect(c.key()).not.toBe(at);
  });

  it('older games keep the buggy as before', () => {
    const { c } = stranded(LEAVE_V - 1);
    expect(riding(c)).not.toBeNull();
  });
});
