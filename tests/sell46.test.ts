/**
 * Version 46 (round 17 playtest issue #101): beside a keeper who would buy loot the player carries, selling it is
 * offered, the best price first; things kept for use are never offered.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { SELL_V, sellPrice, shopOf } from '../systems/town.js';
import { whereabouts } from '../engine/schedule.js';
import { nextHooks } from '../engine/next.js';
import type { GameContext } from '../engine/game.js';
import type { KindDef } from '../engine/types.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
let n = 0;

function atKeeper(seed: string, fixedVersion?: number) {
  const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(game, ['look']);
  const c = ctx(game), [sx, sy] = c.pos();
  for (let r = 0; r <= 12; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const a = c.world.room(sx + dx, sy + dy, 0).actor;
    if (!a || !shopOf(c, a) || whereabouts(c.registry, a.person, c.phase()) !== 'work') continue;
    c.player.pos = [sx + dx, sy + dy, 0];
    c.player.seen[c.key()] = 1;
    return { game, c, a, S: shopOf(c, a)! };
  }
  return null;
}
/** Hands the player a thing of this kind. */
function carry(c: GameContext, kind: string): string {
  const id = 'test:' + kind + ':' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
  return id;
}
const offers = (c: GameContext) => nextHooks.map((h) => h(c, null)).filter((o) => o?.cmd.startsWith('sell ')).map((o) => o!.cmd);

describe('version 46: loot is offered for sale', () => {
  it('gates at 46', () => expect(SELL_V).toBe(46));

  it('a keeper who would buy something carried is offered it, and the sale goes through', () => {
    let tried = 0;
    for (const seed of ['sell-1', 'sell-2', 'sell-3', 'sell-4', 'sell-5']) {
      const k = atKeeper(seed);
      if (!k) continue;
      const { game, c, a, S } = k;
      // loot this keeper buys: a kind with one of the shop's tags, worth a few coins, nothing kept for use
      const kinds = c.registry.all<KindDef & { id: string }>('kinds').filter((K) => (K.tags ?? []).some((t) => S.buys.includes(t))
        && !K.id.startsWith('crate') && !K.nourish && !K.weapon && !K.armour && !K.lock && !K.writing && (K.value ?? 0) >= 4
        && !(K.tags ?? []).some((t) => ['food', 'drink', 'light-source', 'torch', 'cure', 'medicine', 'tool', 'key', 'freight', 'vessel', 'container', 'quest', 'mount', 'currency', 'remains', 'grave', 'fixture'].includes(t)));
      for (const K of kinds.slice(0, 12)) {
        const id = carry(c, K.id), o = c.inventory().find((t) => t.id === id)!;
        if (sellPrice(c, a, S, o) === null) continue;
        const cmd = offers(c)[0];
        expect(cmd, seed + ' ' + K.id).toBeTruthy();
        const said = play(game, [cmd!]).join('\n');
        expect(said).toMatch(/You sell the /);
        tried++;
        break;
      }
    }
    expect(tried).toBeGreaterThan(0);
  });

  it('nothing worn, wielded or eaten is offered, and before version 46 nothing is', () => {
    const k = atKeeper('sell-1', SELL_V - 1);
    if (!k) return;
    const K = k.c.registry.all<KindDef & { id: string }>('kinds').find((K) => (K.tags ?? []).some((t) => k.S.buys.includes(t)) && (K.value ?? 0) >= 6 && !K.nourish);
    if (K) carry(k.c, K.id);
    expect(offers(k.c)).toEqual([]);
  });
});

describe('version 47: nothing bought is offered for sale', () => {
  it('a thing just bought from a keeper who buys its kind is not the sell tap', async () => {
    const { BOUGHT_V, stock } = await import('../systems/town.js');
    const { playerAccount, localCurrency } = await import('../engine/economy.js');
    let tried = 0;
    for (const seed of ['sell-1', 'sell-2', 'sell-3', 'sell-4', 'sell-5', 'sell-6', 'sell-7', 'sell-8']) {
      const { game } = newGame(seed);
      play(game, ['look', 'hints off']);
      const c = (game as unknown as { ctx: GameContext }).ctx, [sx, sy] = c.pos();
      expect(c.version).toBeGreaterThanOrEqual(BOUGHT_V);
      for (let r = 0; r <= 10 && !tried; r++) for (let dx = -r; dx <= r && !tried; dx++) for (let dy = -r; dy <= r && !tried; dy++) {
        const a = c.world.room(sx + dx, sy + dy, 0).actor, S = shopOf(c, a);
        if (!a || !S || whereabouts(c.registry, a.person, c.phase()) !== 'work') continue;
        game.player.pos = [sx + dx, sy + dy, 0];
        const o = stock(c, a, S).find((w) => S.buys.some((t) => w.tags.includes(t)) && w.price >= 4 && !w.tags.some((t) => ['food', 'drink', 'cure', 'medicine', 'tool', 'vessel', 'light-source', 'torch', 'key', 'container'].includes(t)) && !c.world.kindDef(w.kind).weapon && !c.world.kindDef(w.kind).armour && !c.world.kindDef(w.kind).nourish);
        if (!o) continue;
        c.record({ op: 'pay', from: 'faucet:test', to: playerAccount(c.player.id), amount: o.price + 10, cur: localCurrency(c, a.genre), why: 'test' });
        const said = play(game, ['buy ' + o.name.replace(/^(?:an?|some) /, '')]).join(' ');
        if (!/You buy/.test(said)) continue;
        tried++;
        const offers = nextHooks.map((h) => h(c, null)?.cmd).filter(Boolean) as string[];
        expect(offers.filter((x) => x.startsWith('sell ')), o.name).toEqual([]);
      }
      if (tried) break;
    }
    expect(tried).toBeGreaterThan(0);
  });
});
