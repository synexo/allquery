/**
 * Version 50 (round 28, #312): small slips in words. Home is gone to, never "to home"; "one more job"; "them" for a pair
 * worn; "1 Hudrag crown"; and a nutrient cube or a ration pack is counted, never "some pale nutrient cube".
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { WORDS50_V, words50, type GameContext } from '../engine/game.js';
import { COUNTED_V } from '../engine/world.js';
import { loadRegistry } from '../tools/packs.js';

const reg = loadRegistry();
const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;

describe('version 50: small slips in words', () => {
  it('gates at 50', () => expect([WORDS50_V, COUNTED_V]).toEqual([50, 50]));

  it('mends the words', () => {
    expect(words50(reg, 'You walk a long way, and come at last to home.')).toBe('You walk a long way, and come home at last.');
    expect(words50(reg, 'You were on your way to home.')).toBe('You were on your way home.');
    expect(words50(reg, "its court doesn't count it: 1 more jobs like that in Tebin.")).toBe("its court doesn't count it: one more job like that in Tebin.");
    expect(words50(reg, "You carry the scratched brass goggles and aren't wearing it.")).toBe("You carry the scratched brass goggles and aren't wearing them.");
    expect(words50(reg, "You carry the oiled chain shirt and aren't wearing it.")).toBe("You carry the oiled chain shirt and aren't wearing it.");
    expect(words50(reg, 'You pay a toll of 1 Nelelaeae time credits.')).toBe('You pay a toll of 1 Nelelaeae time credit.');
    expect(words50(reg, 'You sell it for 4 Tebin sovereigns.')).toBe('You sell it for 4 Tebin sovereigns.');
  });

  for (const v of [COUNTED_V, COUNTED_V - 1]) it('at ' + v + ' a nutrient cube is ' + (v >= COUNTED_V ? 'counted' : 'some'), () => {
    const { game } = newGame('words-50', { fixedVersion: v });
    play(game, ['look']);
    const c = ctx(game);
    c.record({ op: 'spawn', id: 'cube:1', kind: 'nutrient cube', at: c.key(), v: c.version, source: 'faucet:test' });
    const said = game.command('look').lines.map((l) => String(l.s ?? '')).join('\n');
    expect(said).toMatch(v >= COUNTED_V ? /\ban? [a-z]+ nutrient cube\b/ : /\bsome [a-z]+ nutrient cube\b/);
  });
});
