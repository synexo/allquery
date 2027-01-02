/**
 * Version 50 (#342): at a creature's told spring, charge or shot, a fight going your way offers `dodge`, the answer to the
 * move. The answer was taken off as not fight or flight, and `flee` offered in its place.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { ensureLife, limits } from '../engine/life.js';
import { moveOf, odds } from '../systems/combat.js';
import { ANSWER_V } from '../engine/next.js';
import type { GameContext } from '../engine/game.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;

/** A game with the player beside a predator worn down until they would beat it, at them. */
function inFight(seed: string, fixedVersion?: number) {
  const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(game, ['look', 'hints off']);
  const c = ctx(game), [sx, sy] = game.world.start();
  for (let d = 1; d < 60; d++) for (let dx = -d; dx <= d; dx++) for (const dy of [-d, d]) {
    const x = sx + dx, y = sy + dy;
    const k = c.creatures.creaturesAt(x, y, 0, c.clock.now()).find((o) => o.def.behaviour === 'predator');
    // (version 51: not on ground that hurts, whose way out rightly comes before any answer to a move)
    if (!k || c.calendar.hazardAt(x, y, 0)) continue;
    game.player.pos = [x, y, 0]; game.player.seen[x + ',' + y + ',0'] = 1;
    { const b = ensureLife(c); b.hp = limits(c).hp; }
    // (worn down to a third, so the fight is going the player's way)
    const worn = () => c.creatures.creaturesAt(x, y, 0, c.clock.now()).find((o) => o.id === k.id)!;
    for (let hp = Math.max(1, Math.floor(k.def.hp / 3)); hp >= 1 && (odds(c, worn()) ?? 0) < 0.6; hp--) c.record({ op: 'set', id: k.id, prop: 'hp', value: hp });
    if ((odds(c, worn()) ?? 0) < 0.6) continue;
    c.record({ op: 'set', id: k.id, prop: 'angry', value: c.player.id });
    const b = ensureLife(c); b.hp = limits(c).hp; b.hunger = 0; b.thirst = 0; b.fatigue = 0;
    return { game, c, k };
  }
  throw new Error('no predator near ' + seed);
}

/** The taps offered on the first turn where the creature at the player shows a big move. */
function tapsAtSpring(seed: string, fixedVersion?: number): string[] | null {
  const { game, c, k } = inFight(seed, fixedVersion);
  for (let i = 0; i < 40 && !c.diedNow(); i++) {
    ensureLife(c).hp = limits(c).hp;
    const lines = game.command('wait').lines;
    if (!c.player.told || !['spring', 'charge', 'aim'].includes(moveOf(c, k, c.player.told[1]))) continue;
    // (not where the ground itself would kill sooner, whose way out rightly comes first)
    if (ensureLife(c).hp * 3 <= limits(c).hp || c.calendar.hazardAt(...c.pos())) continue;
    // (round 36: and only while whole: bitten this turn, getting clear is a fair second choice beside the dodge)
    if (ensureLife(c).hp < limits(c).hp) continue;
    // (and only while the fight, all that is in the room counted, is going the player's way)
    const now = c.creatures.creaturesAt(...c.pos(), c.clock.now()).find((o) => o.id === k.id);
    if (!now || (odds(c, now) ?? 0) < 0.5) continue;
    return lines.flatMap((l) => l.opts ?? []);
  }
  return null;
}

describe('version 50: the answer to a told move is offered', () => {
  it('gates at 50', () => { expect(ANSWER_V).toBe(50); });

  it('offers dodge, not flee, at a spring', () => {
    let checked = 0;
    for (const seed of ['dodge50-1', 'dodge50-2', 'dodge50-3', 'dodge50-4']) {
      const taps = tapsAtSpring(seed);
      if (!taps) continue;
      checked++;
      expect(taps[0]).toBe('dodge');
      // (from version 51 the curator offers a second tap beside the first, and with a foe at you that is the way out, so
      // flee may come second: never first)
      expect(taps.slice(0, 1)).not.toContain('flee');
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('leaves a game before 50 as it was', () => {
    const taps = ['dodge50-1', 'dodge50-2', 'dodge50-3', 'dodge50-4'].map((s) => tapsAtSpring(s, 49)).find((t) => t);
    expect(taps).toBeDefined();
    expect(taps).not.toContain('dodge');
  });
});
