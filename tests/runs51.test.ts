/**
 * Version 51 (#432, from #316): wealth as trade. Loading a crate says where it would sell and for how much more than it
 * cost; unloading says what the run made; a crate carried offers the way to the town that pays most for it; in a town
 * that would take it, unloading is a way to earn.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { localCurrency, pay, playerAccount } from '../engine/economy.js';
import { earnHooks, poolHooks } from '../engine/next.js';
import { RUNS_V, buyersOf } from '../systems/freight.js';

const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;

/** allquery-1: Renso makes tools and Cadermere, of the same realm, would pay for them. */
function world(fixedVersion?: number) {
  const { game, clock } = newGame('allquery-1', { startInTown: true, ...(fixedVersion ? { fixedVersion } : {}) });
  const c = ctxOf(game), [x, y] = c.pos();
  const towns = c.world.places.near(x, y, 1).filter((e) => e.type === 'settlement');
  for (const t of towns) for (const k of c.world.places.settlementAt(t.x, t.y)!.s.cells) c.player.seen[k + ',0'] = 1;
  const at = (name: string) => { const t = towns.find((e) => c.world.places.settlementAt(e.x, e.y)!.s.name === name)!; c.player.pos = [t.x, t.y, 0]; };
  return { game, clock, c, at };
}

describe('version 51: wealth as trade (#432)', () => {
  it('gates at the open version', () => expect(RUNS_V).toBe(51));

  it('a crate loaded says where it would sell and for how much more, and the run says what it made', () => {
    const { game, c, at } = world();
    at('Renso');
    pay(c, 'faucet:test', playerAccount(c.player.id), 40, localCurrency(c), 'test');
    const tools = c.registry.get<{ id: string; crate: string; price: number } & import('../engine/packs.js').Entry>('freight', 'tools')!;
    expect(buyersOf(c, tools)[0]?.name).toBe('Cadermere');
    const loaded = play(game, ['load tools']).join(' ');
    expect(loaded).toMatch(/Cadermere needs tools and would pay \d+ Daramere crowns? for the crate, \d+ Daramere crowns? more than it cost you\./);
    // carrying it, the way to the town that pays most is one of the other ways on
    const offers = poolHooks.flatMap((h) => h(c)).filter(Boolean).map((o) => o!.cmd);
    expect(offers).toContain('travel to cadermere');
    at('Cadermere');
    expect(earnHooks.map((h) => h(c)?.cmd).filter((x) => x?.startsWith('unload'))).toEqual(['unload tools']);
    const sold = play(game, ['unload tools']).join(' ');
    expect(sold).toMatch(/That is \d+ Daramere crowns? more than the \d+ Daramere crowns? it cost in Renso\./);
  });

  it('a town of another realm names its price without a profit in another coin', () => {
    const { game, c, at } = world();
    at('Renso');
    pay(c, 'faucet:test', playerAccount(c.player.id), 40, localCurrency(c), 'test');
    const r = play(game, ['load timber']).join(' ');
    expect(r).toMatch(/Zoxkinon needs timber and would pay \d+ Zytzixix compute for the crate\./);
  });

  it('older games are as they were', () => {
    const { game, c, at } = world(50);
    at('Renso');
    pay(c, 'faucet:test', playerAccount(c.player.id), 40, localCurrency(c), 'test');
    expect(play(game, ['load tools']).join(' ')).toMatch(/Ask a town's goods to see what it lacks/);
    expect(earnHooks.map((h) => h(c)?.cmd).filter((x) => x?.startsWith('unload'))).toEqual([]);
  });
});
