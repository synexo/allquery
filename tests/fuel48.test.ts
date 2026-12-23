/**
 * Version 48 (#146): a town that sells a vehicle that burns fuel sells its fuel too, and riding one that runs low with
 * nothing to feed it, the stable's fuel is offered. Round 18 bought a steam carriage and found no fuel anywhere.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import type { Line } from '../engine/systems.js';
import { localCurrency, playerAccount } from '../engine/economy.js';
import { forSale, FUEL_V, fuelFor, fuelOf, riding } from '../systems/transport.js';

type Game = ReturnType<typeof newGame>['game'];
const ctxOf = (g: Game) => (g as unknown as { ctx: GameContext }).ctx;
const taps = (ls: Line[]) => ls.flatMap((l) => l.opts ?? []);

function inTown(seed: string, fixedVersion?: number) {
  const { game } = newGame(seed, { startInTown: true, ...(fixedVersion ? { fixedVersion } : {}) });
  play(game, ['look', 'hints off']);
  const c = ctxOf(game);
  c.record({ op: 'pay', from: 'faucet:test', to: playerAccount(c.player.id), amount: 500, cur: localCurrency(c), why: 'test' });
  return { game, c };
}

describe('version 48: fuel where vehicles are sold', () => {
  it('gates at 48', () => expect(FUEL_V).toBe(48));

  it('each vehicle that burns something has a fuel in its own kind, and mounts and boats have none', () => {
    const { c } = inTown('salt');
    const T = (id: string) => c.registry.get<Parameters<typeof fuelFor>[1]>('transports', id)!;
    expect(fuelFor(c, T('steam carriage'))?.id).toBe('coal sack');
    expect(fuelFor(c, T('hoverbike'))?.id).toBe('power cell');
    expect(fuelFor(c, T('horse'))).toBeUndefined();
    expect(fuelFor(c, T('rowboat'))).toBeUndefined();
  });

  it('a steampunk town sells coal for its steam carriage, and the carriage running low offers to buy it', () => {
    const { game, c } = inTown('salt');
    expect(forSale(c).map((T) => T.id)).toContain('steam carriage');
    expect(play(game, ['buy steam carriage']).join('\n')).toMatch(/is yours/);
    play(game, ['ride steam carriage']);
    const r = riding(c)!;
    c.record({ op: 'set', id: r.o.id, prop: 'fuel', value: { n: 0, t: c.clock.now() } });
    const ls = game.command('look').lines as Line[];
    expect(taps(ls)).toContain('buy coal sack');
    expect(play(game, ['buy coal sack']).join('\n')).toMatch(/You pay .* for a coal sack/);
    expect(c.inventory().some((o) => o.kind === 'coal sack')).toBe(true);
    play(game, ['refuel']);
    expect(fuelOf(c, r.o, r.T)).toBe(r.T.max);
  });

  it('older games sell no fuel', () => {
    const { game } = inTown('salt', FUEL_V - 1);
    expect(play(game, ['buy coal sack']).join('\n')).not.toMatch(/You pay .* for a coal sack/);
  });
});
