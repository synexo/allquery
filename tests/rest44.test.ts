/**
 * Version 44 (round 17 playtest issue #98): rest and sleep say how you are after them, the offer to mend says how hurt
 * you are, waking badly hurt isn't called only rested, and a sickness is offered the cure you carry.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { ensureLife, limits } from '../engine/life.js';
import { MEND_V, REST_V } from '../systems/survival.js';
import { CURE_V } from '../systems/earn.js';

type G = ReturnType<typeof newGame>['game'];
const ctxOf = (g: G) => (g as unknown as { ctx: GameContext }).ctx;
const said = (g: G, cmd: string) => g.command(cmd).lines;

function start(version?: number) {
  const { game, clock } = newGame('rest-1', { startInTown: true, ...(version ? { fixedVersion: version } : {}) });
  play(game, ['look', 'hints off']);
  const c = ctxOf(game), b = ensureLife(c);
  b.hunger = 0; b.thirst = 0; b.fatigue = 0;
  return { game, clock, c, b };
}

describe('version 44: rest that says how you are', () => {
  it('gates at 44', () => { expect(REST_V).toBe(44); expect(CURE_V).toBe(44); });

  it('rest and sleep say your health, and a badly hurt waking says so', () => {
    // version 46 mends in one rest (tests/mend46.test.ts); this is the one point a rest gave before it
    const { game, c, b } = start(MEND_V - 1);
    b.hp = 2;
    expect(said(game, 'rest').map((l) => l.s).join(' ')).toMatch(/Health 3 of \d+\./);
    b.fatigue = 80; b.hp = 1;
    const out = said(game, 'sleep').map((l) => l.s).join(' ');
    expect(out).toMatch(7 * 3 <= limits(c).hp ? /still badly hurt/ : /You wake rested\./);
    expect(out).toMatch(/Health 7 of \d+/);
    b.hp = limits(c).hp - 1;
    expect(said(game, 'rest').map((l) => l.s).join(' ')).toMatch(/whole again/);
  });

  it('the offer to mend says how hurt you are', () => {
    const { game, b } = start();
    b.hp = 2;
    const l = said(game, 'wait').find((x) => x.opts?.includes('rest') || x.opts?.includes('sleep'));
    expect(l?.s).toMatch(/health 2 of \d+/);
  });

  it('a sickness is offered the cure you carry', () => {
    const { game, c } = start();
    c.player.sick = { disease: 'marsh-fever', since: c.clock.now(), until: c.clock.now() + 1e9 };
    c.record({ op: 'spawn', id: 'test:tonic', kind: 'fever draught', at: c.key(), v: c.version, source: 'faucet:test' });
    c.transfer('test:tonic', c.key(), c.invKey);
    const t = c.inventory().find((o) => o.id === 'test:tonic')!;
    expect(t).toBeTruthy();
    const opts = said(game, 'wait').flatMap((l) => l.opts ?? []);
    expect(opts.some((o) => o.startsWith('eat ') && t.name.includes(o.slice(4).split(' ').pop()!))).toBe(true);
    expect(said(game, opts.find((o) => o.startsWith('eat '))!).map((l) => l.s).join(' ')).toMatch(/lifts/);
  });

  it('an older game is as it was', () => {
    const { game, b } = start(43);
    b.hp = 2;
    expect(said(game, 'rest').map((l) => l.s).join(' ')).not.toMatch(/Health/);
  });
});
