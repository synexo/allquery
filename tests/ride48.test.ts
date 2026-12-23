/**
 * Version 48 (#169): on mounting, the line named "type travel to and the place", and the tap taken from it was bare
 * `travel` (a step with no way: "Go which way?"). Now the line names a real place and taps `travel to` it, the way the
 * game is showing first.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { walkHooks, type GameContext } from '../engine/game.js';
import type { Line } from '../engine/systems.js';
import { RIDE_TAP_V, riding } from '../systems/transport.js';

type Game = ReturnType<typeof newGame>['game'];
const ctxOf = (g: Game) => (g as unknown as { ctx: GameContext }).ctx;
const taps = (ls: Line[]) => ls.flatMap((l) => l.opts ?? []);

function camel(fixedVersion?: number) {
  const { game } = newGame('ride-48', { startInTown: false, ...(fixedVersion ? { fixedVersion } : {}) });
  play(game, ['look', 'hints off']);
  const c = ctxOf(game), id = 'test:camel';
  c.record({ op: 'spawn', id, kind: 'camel', at: c.key(), v: c.version, source: 'faucet:test' });
  c.record({ op: 'set', id, prop: 'owner', value: c.player.id });
  return { game, c };
}

describe('version 48: mounting names a place to travel to', () => {
  it('gates at 48', () => expect(RIDE_TAP_V).toBe(48));

  it('taps travel to the way shown, never bare travel', () => {
    const { game, c } = camel();
    const [x, y] = c.pos();
    const hook = () => [{ name: 'Testa\'s trouble', at: x + 4 + ',' + y + ',0' }];
    walkHooks.push(hook);
    try {
      const ls = game.command('ride camel').lines;
      expect(riding(c)).not.toBeNull();
      const t = taps(ls);
      expect(t).toContain('travel to testa\'s trouble');
      expect(t).not.toContain('travel');
      expect(ls.map((l) => l.s).join(' ')).not.toMatch(/type travel to and the place/);
    } finally { walkHooks.splice(walkHooks.indexOf(hook), 1); }
  });

  it('with nowhere to name, no tap of bare travel', () => {
    const { game } = camel();
    const t = taps(game.command('ride camel').lines);
    expect(t).not.toContain('travel');
    for (const x of t) expect(x).not.toMatch(/^(?:go|travel)$/);
  });

  it("older games keep the old words (and the bare travel tap)", () => {
    const { game } = camel(RIDE_TAP_V - 1);
    const ls = game.command('ride camel').lines;
    expect(ls.map((l) => l.s).join(' ')).toMatch(/type travel to and the place/);
    expect(taps(ls)).toContain('travel');
  });
});
