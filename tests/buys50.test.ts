/**
 * Version 50 (#351): a mount just bought is ridden at once (its tap is the turn's, whatever else the turn offers), one of
 * yours here is offered before a long journey on foot, and the first ride on it says what it saved.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { offerNext } from '../engine/next.js';
import { localCurrency, playerAccount } from '../engine/economy.js';
import { RIDE_NOW_V, forSale, riding } from '../systems/transport.js';

const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;
type L = { t?: string; s?: string; opts?: string[] };

function inStable(fixedVersion: number) {
  const { game } = newGame('copper', { fixedVersion });
  play(game, ['look', 'hints off']);
  const c = ctxOf(game);
  for (const e of c.world.places.near(c.pos()[0], c.pos()[1], 2).filter((p) => p.type === 'settlement')) {
    c.player.pos = [e.x, e.y, 0];
    const T = forSale(c).find((t) => t.id === 'camel');
    if (!T) continue;
    c.record({ op: 'pay', from: 'faucet:test', to: playerAccount(c.player.id), amount: T.price + 50, cur: localCurrency(c), why: 'test' });
    return { game, c, T };
  }
  throw new Error('no town here sells a mount');
}

describe('version 50: purchases change play', () => {
  it('gates at 50', () => expect(RIDE_NOW_V).toBe(50));

  it('buying a mount makes riding it the turn\'s tap', () => {
    const { game, c, T } = inStable(RIDE_NOW_V);
    const lines = game.command('buy ' + T.id).lines as L[];
    const last = lines.filter((l) => l.opts?.length).pop();
    expect(last?.opts?.[0]).toBe('ride ' + T.id);
    play(game, ['ride ' + T.id]);
    expect(riding(c)).not.toBeNull();
  });

  it('the tap set as the turn\'s own goes last, ahead of any other offer', () => {
    const { c } = inStable(RIDE_NOW_V);
    c.player.tapFirst = ['ride camel', c.player.turn - 1];
    const out = [{ t: 'suggest', s: 'Yours.', opts: ['ride camel'] }, { t: 'suggest', s: 'A day\'s work.', opts: ['work'] }] as never[];
    offerNext(c, null, out);
    expect((out as L[]).filter((l) => l.opts?.length).pop()?.opts?.[0]).toBe('ride camel');
  });

  it('the first ride says what it saved, and a mount of yours is offered before a long walk', () => {
    const { game, c, T } = inStable(RIDE_NOW_V);
    play(game, ['buy ' + T.id]);
    const far = c.world.places.near(c.pos()[0], c.pos()[1], 2).find((e) => e.type === 'settlement' && Math.max(Math.abs(e.x - c.pos()[0]), Math.abs(e.y - c.pos()[1])) >= 10)!;
    c.player.seen[far.x + ',' + far.y + ',0'] = 1;
    const asked = game.command('travel to ' + far.name.toLowerCase()).lines as L[];
    expect(asked.find((l) => l.opts?.length)?.opts?.[0]).toBe('ride camel');
    play(game, ['ride camel']);
    const rode = play(game, ['travel to ' + far.name.toLowerCase()]).join('\n');
    expect(rode).toMatch(/would have been \d+ rooms of walking/);
  });

  it('older games say to type it', () => {
    const { game, T } = inStable(RIDE_NOW_V - 1);
    const lines = game.command('buy ' + T.id).lines as L[];
    expect(lines.map((l) => l.s ?? '').join(' ')).toMatch(/type ride/);
  });
});
