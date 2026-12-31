/**
 * Version 47 (round 26 playtest issue #225): fame changes how strangers meet the player. Where news of enough of their
 * good deeds has reached, keepers ask less and say why, and strangers greet them by what they have heard. Read only
 * from the public news (Nemesis rule 2).
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { shopOf, stock } from '../systems/town.js';
import { FAME_V, FAMED, fameHere } from '../systems/identity.js';
import { recordDeed } from '../engine/rumours.js';
import { whereabouts } from '../engine/schedule.js';
import { realMsFor } from '../engine/clock.js';
import type { GameContext } from '../engine/game.js';
import type { Actor } from '../engine/world.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
const text = (r: string[]) => r.join('\n');

function atKeeper(seed: string): { game: ReturnType<typeof newGame>['game']; clock: ReturnType<typeof newGame>['clock']; c: GameContext; a: Actor } | null {
  const { game, clock } = newGame(seed);
  play(game, ['look', 'hints off']);
  const c = ctx(game), [sx, sy] = c.pos();
  for (let r = 0; r <= 12; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const a = c.world.room(sx + dx, sy + dy, 0).actor;
    if (!a || !shopOf(c, a) || whereabouts(c.registry, a.person, c.phase()) !== 'work') continue;
    c.player.pos = [sx + dx, sy + dy, 0];
    c.player.seen[c.key()] = 1;
    return { game, clock, c, a };
  }
  return null;
}

describe('version 47: fame changes how strangers meet you (#225)', () => {
  it('a keeper who has heard of your good deeds asks less, says so, and greets you by them', () => {
    expect(FAME_V).toBe(47);
    for (const seed of ['fame-1', 'fame-2', 'fame-3', 'fame-4']) {
      const k = atKeeper(seed);
      if (!k) continue;
      const { game, clock, c, a } = k;
      if (c.version < FAME_V) return;
      const S = shopOf(c, a)!;
      expect(fameHere(c)).toBe(0);
      const before = new Map(stock(c, a, S).map((o) => [o.kind, o.price]));
      for (let i = 0; i < FAMED; i++) recordDeed(c, 'finish-need', 'a neighbour ' + i);
      // news of a deed done here is heard here within the hour
      for (let h = 0; h < 6 && fameHere(c) < FAMED; h++) { clock.advance(realMsFor(20)); c.player.turn++; }
      if (whereabouts(c.registry, a.person, c.phase()) !== 'work') continue;
      expect(fameHere(c)).toBeGreaterThanOrEqual(FAMED);
      const both = stock(c, a, S).filter((o) => before.has(o.kind));
      for (const o of both) expect(o.price).toBeLessThanOrEqual(before.get(o.kind)!);
      expect(text(play(game, ['wares']))).toContain('asks less of you');
      const greet = text(play(game, ['talk to ' + a.name.split(/[ ,]/)[0]!.toLowerCase()]));
      expect(greet).toMatch(/what they say of you|people talk about|heard what you did|greet|looks up/);
      return;
    }
    throw new Error('no keeper found');
  });

  it('a deed that does harm makes nobody famous', () => {
    const k = atKeeper('fame-5') ?? atKeeper('fame-6');
    if (!k) return;
    const { clock, c } = k;
    for (let i = 0; i < FAMED + 2; i++) recordDeed(c, 'steal', 'a loaf ' + i);
    clock.advance(realMsFor(2 * 1440));
    c.player.turn++;
    expect(fameHere(c)).toBe(0);
  });
});

describe('version 47 (#222): costly last choices for wealth and lineage', () => {
  it('a venture with a trader costs coin now and comes back more than twice over, or is lost, by a draw', async () => {
    const { COSTLY_V, VENTURE_COIN, VENTURE_BACK, VENTURE_DAYS } = await import('../systems/destiny.js');
    const { pay, localCurrency, playerAccount } = await import('../engine/economy.js');
    const { conservation } = await import('../engine/deltas.js');
    for (const seed of ['venture-1', 'venture-2', 'venture-3', 'venture-4']) {
      const k = atKeeper(seed);
      if (!k) continue;
      const { game, clock, c } = k;
      if (c.version < COSTLY_V) return;
      pay(c, 'faucet:test', playerAccount(c.player.id), VENTURE_COIN * 2, localCurrency(c), 'test');
      expect(text(play(game, ['venture']))).toContain('caravan');
      expect(text(play(game, ['venture']))).toContain('already');
      clock.advance(realMsFor((VENTURE_DAYS + 1) * 1440));
      const back = text(play(game, ['wait']));
      expect(back).toMatch(/caravan is home|caravan was lost/);
      expect((c.player as { venture?: unknown }).venture).toBeUndefined();
      const paid = c.store.log.filter((d) => d.op === 'pay' && (d as { from?: string }).from === 'faucet:venture');
      expect(paid.length).toBe(/caravan is home/.test(back) ? 1 : 0);
      if (paid.length) expect((paid[0] as { amount?: number }).amount).toBe(VENTURE_BACK);
      expect(conservation(c.store.log).problems).toEqual([]);
      return;
    }
    throw new Error('no keeper found');
  });

  it('a child sent away to learn a trade comes home grown, for coin', async () => {
    const { COSTLY_V, FOSTER_COIN } = await import('../systems/destiny.js');
    const { pay, localCurrency, playerAccount } = await import('../engine/economy.js');
    const { worldDay } = await import('../engine/calendar.js');
    const { game, clock } = newGame('apprentice-1');
    play(game, ['look', 'hints off']);
    const c = ctx(game);
    if (c.version < COSTLY_V) return;
    const day = worldDay(c.clock.now());
    (c.player as { household?: unknown }).household = { spouse: { actor: 'actor:test', name: 'Mara', gen: 0, day, at: c.key() }, children: [{ name: 'Ama', born: day - 7 }], home: day };
    pay(c, 'faucet:test', playerAccount(c.player.id), FOSTER_COIN * 2, localCurrency(c), 'test');
    expect(text(play(game, ['apprentice ama']))).toContain('send Ama off to learn a trade');
    clock.advance(realMsFor(2 * 1440));
    play(game, ['wait']);
    const h = (c.player as { household?: { children: { grown?: boolean }[] } }).household!;
    expect(h.children[0]!.grown).toBe(true);
  });
});
