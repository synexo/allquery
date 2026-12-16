/**
 * Generator v36 (round 12 of the destiny loop): ways out of danger offered as taps, walks that find their way round,
 * a waterskin that can be drunk, healers who bring you back somewhere safe, bounties as a way to wealth, and the
 * renown and wealth goals made reachable within about a week of play.
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { STEPS, stepsFor, RENOWN_V } from '../systems/destiny.js';
import { DRINK_V, OUT_V, THIRST_AT } from '../systems/survival.js';
import { FAR_WAY_V, wayFar, wayFor, type GameContext } from '../engine/game.js';
import { PERIL_V } from '../engine/next.js';
import { WAKE_V } from '../engine/life.js';
import { HUNT_V, HUNGER_AT } from '../systems/earn.js';
import { ensureLife } from '../engine/life.js';

const opts = (r: { lines: unknown[] }) => (r.lines as { opts?: string[] }[]).flatMap((l) => l.opts ?? []);
const text = (r: { lines: { s?: string }[] }) => r.lines.map((l) => l.s ?? '').join('\n');

describe('generator v36', () => {
  it('is one version for every part of it', () => {
    for (const v of [RENOWN_V, DRINK_V, OUT_V, FAR_WAY_V, PERIL_V, WAKE_V, HUNT_V]) expect(v).toBe(36);
  });

  it('asks renown for four different deeds sung of, and wealth for 100 coin besides; older games keep the old goals', () => {
    expect(stepsFor(35)).toBe(STEPS);
    expect(stepsFor(36).renown.goal).toContain('four different deeds');
    expect(stepsFor(36).wealth.goal).toContain('100 coin');
    expect(stepsFor(36).wealth.steps.map((s) => s.id)).toEqual(STEPS.wealth.steps.map((s) => s.id));
    expect(stepsFor(36).renown.steps.map((s) => s.id)).toEqual(STEPS.renown.steps.map((s) => s.id));
  });

  it('finds the way to a room a few steps off, and following it gets there', () => {
    const { game } = newGame('moss');
    game.command('look');
    const c = game.ctx as GameContext;
    const [x, y, z] = c.pos();
    // a room a short way off that can be reached
    let target: [number, number] | null = null;
    for (const [dx, dy] of [[4, 3], [-4, 3], [4, -3], [-4, -3], [5, 0], [0, 5], [-5, 0], [0, -5]] as const) {
      if (c.world.room(x + dx, y + dy, z).exists) { target = [x + dx, y + dy]; break; }
    }
    expect(target).not.toBeNull();
    const [tx, ty] = target!;
    let at: [number, number, number] = [x, y, z];
    for (let i = 0; i < 60 && !(at[0] === tx && at[1] === ty); i++) {
      const d = wayFar(c.world, ...at, tx, ty);
      if (!d) break;
      at = c.world.exits(...at)[d]!.to as [number, number, number];
    }
    expect(at[0] === tx && at[1] === ty).toBe(true);
    // the same finder by version: wayFar from 36, the old greedy step before
    expect(wayFor(36, c.world, x, y, z, tx, ty)).toBe(wayFar(c.world, x, y, z, tx, ty));
  });

  it('a waterskin is drunk, not refused as no food', () => {
    const { game } = newGame('moss');
    game.command('look');
    const c = game.ctx as GameContext;
    const b = ensureLife(c);
    b.thirst = 70;
    c.record({ op: 'spawn', id: 'test:skin', kind: 'waterskin', at: c.key(), v: c.version, source: 'faucet:test' });
    c.transfer('test:skin', c.key(), c.invKey);
    const r = game.command('eat waterskin');
    expect(text(r)).not.toContain('not food');
    expect(b.thirst).toBeLessThan(70);
  });

  it('offers a drink, or the way to water, once thirst is high', () => {
    const { game } = newGame('moss');
    game.command('look');
    const c = game.ctx as GameContext;
    game.command('hints off');
    const b = ensureLife(c);
    b.thirst = THIRST_AT + 15;
    const o = opts(game.command('wait'));
    expect(o.some((x) => x === 'drink' || /^(go|travel to) /.test(x) || x.startsWith('drink '))).toBe(true);
  });

  it('offers food carried, or a way to food, once hunger is high', () => {
    const { game } = newGame('moss');
    game.command('look');
    game.command('hints off');
    const c = game.ctx as GameContext;
    const b = ensureLife(c);
    b.hunger = HUNGER_AT + 5;
    c.record({ op: 'spawn', id: 'test:bread', kind: 'bread', at: c.key(), v: c.version, source: 'faucet:test' });
    c.transfer('test:bread', c.key(), c.invKey);
    expect(opts(game.command('wait'))).toContain('eat bread');
    game.command('eat bread');
    b.hunger = HUNGER_AT + 5;
    // nothing to eat: gather or search the country (or eat what lies here), buy food, or walk toward a town
    const o = opts(game.command('wait'));
    expect(o.some((x) => x === 'search' || x === 'gather' || x.startsWith('eat ') || x.startsWith('buy ') || /^(go|travel to) /.test(x))).toBe(true);
  });

  it('offers rest to a player badly hurt with nothing on them, until they are mended', () => {
    const { game } = newGame('moss', { startInTown: true });
    game.command('look');
    const c = game.ctx as GameContext;
    const b = ensureLife(c);
    b.hp = 1;
    b.thirst = 0; b.hunger = 0; b.fatigue = 0;
    const o = opts(game.command('wait'));
    expect(o.includes('rest') || o.includes('sleep')).toBe(true);
  });
});
