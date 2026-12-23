/**
 * Version 48 (#184): for a while after a death, no place near where you fell is offered as a way to go.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { offerToward } from '../engine/next.js';
import { FELL_NEAR, FELL_TURNS, FELL_V, hurt } from '../engine/life.js';
import type { GameContext } from '../engine/game.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;

function setup(fixedVersion: number) {
  const { game } = newGame('fell-48', { fixedVersion });
  play(game, ['look', 'hints off']);
  const c = ctx(game), [x, y] = c.pos();
  const place = { id: 'test:stones', name: 'the test stones', x: x + 8, y, type: 'landmark' };
  return { c, place, x, y };
}

describe('version 48: not straight back to where you fell', () => {
  it('gates at 48', () => expect(FELL_V).toBe(48));

  it('a place where you fell a little while ago is not offered; later, or elsewhere, it is', () => {
    const { c, place, x, y } = setup(FELL_V);
    expect(offerToward(c, place, 'Go.')).not.toBeNull();
    c.player.fell = [(place.x + FELL_NEAR) + ',' + y + ',-1', c.player.turn];
    expect(offerToward(c, place, 'Go.')).toBeNull();
    c.player.fell = [(x - 20) + ',' + y + ',0', c.player.turn];
    expect(offerToward(c, place, 'Go.')).not.toBeNull();
    c.player.fell = [place.x + ',' + y + ',0', c.player.turn - FELL_TURNS - 1];
    expect(offerToward(c, place, 'Go.')).not.toBeNull();
  });

  it('a death notes where you fell', () => {
    const { c } = setup(FELL_V);
    const at = c.key();
    hurt(c, 9999, 'a test');
    expect(c.player.fell?.[0]).toBe(at);
  });

  it('older games offer it as before', () => {
    const { c, place } = setup(FELL_V - 1);
    c.player.fell = [place.x + ',' + place.y + ',0', c.player.turn];
    expect(offerToward(c, place, 'Go.')).not.toBeNull();
  });
});
