/**
 * Version 50 (#351): after the house, wealth says how far the purse is from a mount and 100 besides, and once it is there,
 * the way to the nearest town seen that sells one.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { localCurrency, playerAccount, worthIn } from '../engine/economy.js';
import { forSale } from '../systems/transport.js';
import { COUNT_V, RICH_38, offerFor, type DestinyState } from '../systems/destiny.js';

const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;
type Me = { destiny?: DestinyState };

/** Wealth chosen, a house already had, a town seen that sells a mount, and the player a few rooms out of it. */
function afterHouse() {
  const { game } = newGame('copper', { fixedVersion: COUNT_V });
  play(game, ['look', 'hints off', 'destiny wealth']);
  const c = ctxOf(game);
  for (const e of c.world.places.near(c.pos()[0], c.pos()[1], 2).filter((p) => p.type === 'settlement')) {
    c.player.pos = [e.x, e.y, 0];
    const T = forSale(c).filter((t) => t.ability.includes('land')).sort((a, b) => a.price - b.price)[0];
    if (!T) continue;
    c.player.seen[e.x + ',' + e.y + ',0'] = 1;
    (c.player as Me).destiny!.marks.wealth = { home: 1 };
    // out of town, on open ground
    for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4], [6, 0], [0, 6]] as const) {
      const rm = c.world.room(e.x + dx, e.y + dy, 0);
      if (rm.exists && !rm.settlement) { c.player.pos = [e.x + dx, e.y + dy, 0]; c.player.seen[c.key()] = 1; break; }
    }
    return { game, c, T, town: e.name };
  }
  throw new Error('no town here sells a mount');
}
const purse = (c: GameContext) => worthIn(c, playerAccount(c.player.id), localCurrency(c));
const give = (c: GameContext, n: number) => c.record({ op: 'pay', from: 'faucet:test', to: playerAccount(c.player.id), amount: n, cur: localCurrency(c), why: 'test' });

describe('version 50: counting toward a mount and 100 besides', () => {
  it('gates at 50', () => expect(COUNT_V).toBe(50));

  it('short of it, the work offer says how far the purse is', () => {
    const { c, T } = afterHouse();
    give(c, 30);
    const o = offerFor(c, 'wealth');
    expect(o?.say).toMatch(/You could try: (?:work|travel to)/);
    expect(o!.say).toContain('You have ' + purse(c) + ' of the ' + (T.price + RICH_38) + ' a mount and ' + RICH_38 + ' besides would take.');
  });

  it('with enough, the way to the town that sells one', () => {
    const { c, T, town } = afterHouse();
    give(c, T.price + RICH_38 + 5);
    const o = offerFor(c, 'wealth');
    expect(o?.say).toContain(town + ' sells them');
    expect(o?.to).toBe(town);
    expect(o?.keep).toBe(true);
  });

  it('before version 50, no count and no way to a stable', () => {
    const { game } = newGame('copper', { fixedVersion: COUNT_V - 1 });
    play(game, ['look', 'hints off', 'destiny wealth']);
    const c = ctxOf(game);
    (c.player as Me).destiny!.marks.wealth = { home: 1 };
    give(c, 400);
    expect(offerFor(c, 'wealth')?.say ?? '').not.toMatch(/sells them|besides would take/);
  });
});

describe('version 51 (#402): the count goes on after the mount', () => {
  it('after the mount, the offer says how far the purse is from the hundred besides', async () => {
    const { RICH_COUNT_V } = await import('../systems/destiny.js');
    expect(RICH_COUNT_V).toBe(51);
    const { game } = newGame('copper', { fixedVersion: RICH_COUNT_V });
    play(game, ['look', 'hints off', 'destiny wealth']);
    const c = ctxOf(game);
    (c.player as Me).destiny!.marks.wealth = { home: 1, mount: 2 };
    give(c, 30);
    const o = offerFor(c, 'wealth');
    expect(o?.say).toContain('You have ' + purse(c) + ' of the ' + RICH_38 + ' you want besides your home and your mount.');
  });
});
