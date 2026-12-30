/**
 * Version 51 (#432, from #224): richer fights. A dodge with cover to hand (a tree, a boulder, a doorway) meets that and
 * leaves the creature wider open; something small thrown at it as it gathers for a big move spoils the move; and while
 * it circles, backing off costs no free blow, which the offer gives when badly hurt.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { ensureLife, limits } from '../engine/life.js';
import { answerFor, coverHere, moveOf, GROUND_V } from '../systems/combat.js';
import type { GameContext } from '../engine/game.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;
const BIG = ['spring', 'charge', 'aim'];

/** The player beside a predator that is at them, made hardy so the fight lasts; `covered` picks a room with or without cover. */
function inFight(seed: string, covered: boolean) {
  for (let s = 0; s < 12; s++) {
    const { game } = newGame(seed + '-' + s);
    play(game, ['look', 'hints off']);
    const c = ctx(game), [sx, sy] = game.world.start();
    for (let d = 1; d < 60; d++) for (let dx = -d; dx <= d; dx++) for (const dy of [-d, d]) {
      const x = sx + dx, y = sy + dy;
      const k = c.creatures.creaturesAt(x, y, 0, c.clock.now()).find((o) => o.def.behaviour === 'predator');
      if (!k) continue;
      game.player.pos = [x, y, 0]; game.player.seen[x + ',' + y + ',0'] = 1;
      if (!!coverHere(c) !== covered) continue;
      c.record({ op: 'set', id: k.id, prop: 'angry', value: c.player.id });
      const b = ensureLife(c); b.hp = limits(c).hp; b.hunger = 0; b.thirst = 0; b.fatigue = 0;
      return { game, c, k };
    }
  }
  throw new Error('no predator found');
}
const said = (r: { lines: { s?: unknown }[] }) => r.lines.map((l) => String(l.s ?? '')).join(' ');
/** Wait until the creature shows the move wanted next. */
function waitFor(game: ReturnType<typeof newGame>['game'], c: GameContext, k: { id: string }, want: (m: string) => boolean): boolean {
  for (let i = 0; i < 40; i++) {
    game.command('wait');
    ensureLife(c).hp = limits(c).hp;
    if (c.player.told && c.player.told[0] === k.id && want(moveOf(c, k as never, c.player.told[1]))) return true;
  }
  return false;
}

describe('version 51: richer fights (#432)', () => {
  it('gates at the open version', () => expect(GROUND_V).toBe(51));

  it('with cover to hand, a dodge meets the cover and the offer names it', () => {
    const { game, c, k } = inFight('ground-1', true);
    expect(waitFor(game, c, k, (m) => BIG.includes(m))).toBe(true);
    expect(answerFor(c, k)?.note).toMatch(/to put between you/);
    const out = said(game.command('dodge'));
    expect(out).toMatch(/between you and the .*, and it meets that instead\. It is wide open\./);
  });

  it('something small thrown as it gathers itself spoils the move', () => {
    const { game, c, k } = inFight('ground-2', false);
    const id = 'test:ground:stone';
    c.record({ op: 'spawn', id, kind: 'flint', at: c.key(), v: c.version, source: 'faucet:test' });
    c.transfer(id, c.key(), c.invKey);
    expect(waitFor(game, c, k, (m) => BIG.includes(m))).toBe(true);
    const name = c.inventory().find((o) => o.id === id)!.name.replace(/^(?:an?|the) /, '');
    const out = said(game.command('throw ' + name + ' at ' + k.def.word));
    expect(out).toMatch(/You throw the .* at the /);
    expect(out).toMatch(/catches the .* as it gathers itself/);
    expect(c.roomThings(c.key()).some((o) => o.id === id)).toBe(true);
  });

  it('while it circles, backing off costs no blow, and badly hurt that is the offer', () => {
    const { game, c, k } = inFight('ground-3', false);
    expect(waitFor(game, c, k, (m) => m === 'circle')).toBe(true);
    ensureLife(c).hp = Math.floor(limits(c).hp / 3);
    expect(answerFor(c, k)?.cmd).toBe('back off');
    const before = ensureLife(c).hp;
    const out = said(game.command('back off'));
    expect(out).toMatch(/You back away while the .* circles, and it lets you go\./);
    expect(ensureLife(c).hp).toBe(before);
  });
});
