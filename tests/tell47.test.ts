/**
 * Version 47 (#224): fights as small puzzles. A creature at you shows its next move each round, from its kind alone; a
 * dodge meets a spring, charge or shot and leaves it open, a brace halves a blow, and the offer answers what was shown.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { ensureLife, limits } from '../engine/life.js';
import { moveOf, answerFor, TELL_V } from '../systems/combat.js';
import type { GameContext } from '../engine/game.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;

/** A game with the player beside a predator that is at them, made hardy so the fight lasts. */
function inFight(seed: string) {
  const { game } = newGame(seed);
  play(game, ['look', 'hints off']);
  const c = ctx(game), [sx, sy] = game.world.start();
  for (let d = 1; d < 60; d++) for (let dx = -d; dx <= d; dx++) for (const dy of [-d, d]) {
    const x = sx + dx, y = sy + dy;
    const k = c.creatures.creaturesAt(x, y, 0, c.clock.now()).find((o) => o.def.behaviour === 'predator');
    // (version 51: not on ground that hurts, whose way out rightly comes before any answer to a move)
    if (!k || c.calendar.hazardAt(x, y, 0)) continue;
    game.player.pos = [x, y, 0]; game.player.seen[x + ',' + y + ',0'] = 1;
    c.record({ op: 'set', id: k.id, prop: 'angry', value: c.player.id });
    const b = ensureLife(c); b.hp = limits(c).hp; b.hunger = 0; b.thirst = 0; b.fatigue = 0;
    return { game, c, k };
  }
  throw new Error('no predator near ' + seed);
}

describe('version 47: fights as small puzzles', () => {
  it('a creature at you shows its next move, and the offer answers it', () => {
    const { game, c, k } = inFight('tell-1');
    expect(c.version).toBeGreaterThanOrEqual(TELL_V);
    const seen = new Set<string>();
    for (let i = 0; i < 12 && !c.diedNow(); i++) {
      const lines = game.command('wait').lines.map((l) => l.s ?? '').join(' ');
      if (!c.player.told) continue;
      const m = moveOf(c, k, c.player.told[1]);
      seen.add(m);
      expect(lines).toMatch(/drops low|lowers its head|takes aim|circles|feints and snaps/);
      const a = answerFor(c, k);
      if (['spring', 'charge', 'aim'].includes(m)) expect(a?.cmd).toBe('dodge');
      if (m === 'circle') expect(a?.cmd).toMatch(/^attack /);
      ensureLife(c).hp = limits(c).hp;
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it('a dodge meets a spring and leaves it open', () => {
    const { game, c, k } = inFight('tell-2');
    let done = false;
    for (let i = 0; i < 30 && !done; i++) {
      game.command('wait');
      ensureLife(c).hp = limits(c).hp;
      if (!c.player.told || !['spring', 'charge', 'aim'].includes(moveOf(c, k, c.player.told[1]))) continue;
      const before = ensureLife(c).hp;
      const said = game.command('dodge').lines.map((l) => l.s ?? '').join(' ');
      expect(said).toMatch(/meets only air|meets that instead/);
      expect(said).not.toMatch(/lands full|on your guard/);
      expect(ensureLife(c).hp).toBeGreaterThanOrEqual(before - 1);
      expect(c.player.opening?.[0]).toBe(k.id);
      done = true;
    }
    expect(done).toBe(true);
  });

  it('dodge and brace are not words in older games', () => {
    const { game } = newGame('tell-3', { fixedVersion: TELL_V - 1 });
    expect(play(game, ['look', 'dodge']).join(' ')).toMatch(/don't know the word|Did you mean/);
  });
});
