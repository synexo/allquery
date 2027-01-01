/**
 * Round 36's three slips (generator v51): the odds of something not yet at you count the blow it strikes as you come in,
 * so a delve doesn't press on into a room that would likely kill; after a dodge, a big move shown that would leave you
 * badly hurt is dodged again, not struck into; and below ground, heading back up and out is a real second choice.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { Game } from '../engine/game.js';
import type { GameContext } from '../engine/game.js';
import type { Creature } from '../engine/creatures.js';
import type { CreatureDef } from '../engine/types.js';
import { ensureLife } from '../engine/life.js';
import { answerFor, blowMax, moveOf, odds, FIRST_BLOW_V } from '../systems/combat.js';
import { outOffer, OUT_V } from '../systems/onward.js';

const ctxOf = (g: Game) => (g as unknown as { ctx: GameContext }).ctx;
function spider(c: GameContext): Creature {
  const def = c.registry.get<CreatureDef>('creatures', 'cave-spider')!;
  return { id: 'test:spider', def, at: c.key(), hp: def.hp } as unknown as Creature;
}

describe('round 36: fights that are weighed as they come', () => {
  it('gates at the open version', () => { for (const v of [FIRST_BLOW_V, OUT_V]) expect(v).toBe(51); });

  it('something not yet at you is weighed after the blow it strikes first', () => {
    const { game } = newGame('r36-odds');
    play(game, ['look']);
    const c = ctxOf(game), k = spider(c), b = ensureLife(c);
    expect(blowMax(c, k, false)).toBeGreaterThan(0);
    const before: number[] = [];
    for (let hp = 4; hp <= 40; hp += 2) { b.hp = hp; before.push(odds(c, k)!); }
    c.record({ op: 'set', id: k.id, prop: 'angry', value: c.player.id });
    const atYou: number[] = [];
    for (let hp = 4; hp <= 40; hp += 2) { b.hp = hp; atYou.push(odds(c, k)!); }
    // never better before it is at you, and somewhere worse
    expect(before.every((w, i) => w <= atYou[i]!)).toBe(true);
    expect(before.some((w, i) => w < atYou[i]!)).toBe(true);
  });

  it('after a dodge, a big move that would leave you badly hurt is dodged again, not struck into', () => {
    const { game } = newGame('r36-dodge');
    play(game, ['look']);
    const c = ctxOf(game), k = spider(c), b = ensureLife(c);
    let turn = c.player.turn;
    while (!['spring', 'charge', 'aim'].includes(moveOf(c, k, turn + 1))) turn++;
    c.player.turn = turn;
    c.player.told = [k.id, turn + 1];
    c.player.recent = [...(c.player.recent ?? []), 'dodge'];
    b.hp = 6;
    expect(answerFor(c, k)?.cmd).toBe('dodge');
    b.hp = 25;
    expect(answerFor(c, k)?.cmd).toBe('attack ' + k.def.word);
  });
});

describe('round 36: heading back up', () => {
  it('below ground, head back takes the way up, and is offered beside pressing on', () => {
    const r = newGame('lantern');
    play(r.game, ['look']);
    const c = ctxOf(r.game);
    const [sx, sy] = c.world.regionCoords(...(c.world.start().slice(0, 2) as [number, number]));
    let D;
    for (let rad = 2; rad < 10 && !D; rad++) for (let dx = -rad; dx <= rad && !D; dx++) for (let dy = -rad; dy <= rad && !D; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
      const d = c.world.dungeons.inRegion(sx + dx, sy + dy);
      if (d && d.depth >= 2) D = d;
    }
    expect(D).toBeTruthy();
    expect(outOffer(c)).toBeNull();
    const L = c.world.dungeons.level(D!, 2);
    const [x, y] = L.entry.split(',').map(Number) as [number, number];
    r.game.player.pos = [x, y, -2];
    ensureLife(c).hp = 9999;
    expect(outOffer(c)?.cmd).toBe('head back');
    play(r.game, ['head back']);
    expect(r.game.player.pos![2]).toBeGreaterThan(-2);
  });
});
