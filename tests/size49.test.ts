/**
 * Version 49 (#143): a creature is sized up once a turn, as it stands at the end of the turn: never "no match for you" and
 * "too much for you" in the same turn.
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { SIZE_NOW_V, resizeHooks } from '../engine/next.js';
import { sizeUp } from '../systems/combat.js';
import type { GameContext } from '../engine/game.js';

type L = { t?: string; s?: string; opts?: string[] };
const EASY = /would be no match for you|looks easy prey for you/, HARD = /too much for you|would likely hurt you badly|would surely kill you|far too strong for you/;

function flips(fixedVersion: number) {
  let n = 0;
  for (const seed of ['lantern', 'copper', 'moss', 'allquery-1', 'salt']) {
    const { game } = newGame(seed, { fixedVersion });
    let cmd = 'look';
    for (let i = 0; i < 400; i++) {
      const lines = game.command(cmd).lines as L[];
      const words = new Map<string, Set<string>>();
      for (const l of lines) {
        const m = /^The ([a-z -]+?) (?:would|looks|is)/.exec(l.s ?? '');
        if (!m) continue;
        const k = EASY.test(l.s!) ? 'easy' : HARD.test(l.s!) ? 'hard' : '';
        if (k) (words.get(m[1]!) ?? words.set(m[1]!, new Set()).get(m[1]!)!).add(k);
      }
      for (const v of words.values()) if (v.size > 1) n++;
      const w = lines.filter((l) => l.opts?.length);
      cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
    }
  }
  return n;
}

describe('version 49: one rating a turn', () => {
  it('gates at 49', () => expect(SIZE_NOW_V).toBe(49));
  it('a creature is never both easy and too strong in one turn\'s lines', () => {
    expect(flips(SIZE_NOW_V)).toBe(0);
  });

  it('a size-up said before the turn\'s blows is said again as things stand at its end', () => {
    let tried = 0;
    for (const seed of ['size-1', 'size-2', 'size-3', 'size-4', 'size-5']) {
      const { game } = newGame(seed, { startInTown: false, fixedVersion: SIZE_NOW_V });
      game.command('look');
      const c = (game as unknown as { ctx: GameContext }).ctx, [sx, sy] = c.pos();
      for (let r = 1; r <= 30 && !tried; r++) for (let dx = -r; dx <= r && !tried; dx++) for (let dy = -r; dy <= r && !tried; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const k = c.creatures.creaturesAt(sx + dx, sy + dy, 0, c.clock.now()).find((k) => k.def.behaviour === 'predator' || k.def.behaviour === 'territorial');
        if (!k) continue;
        game.player.pos = [sx + dx, sy + dy, 0];
        const before = sizeUp(c, k);
        if (!before || !EASY.test(before)) continue;
        c.player.body!.hp = 1;
        const after = sizeUp(c, k)!;
        if (after === before) continue;
        tried++;
        expect(resizeHooks.map((h) => h(c, before)).find(Boolean)).toBe(after);
        expect(resizeHooks.map((h) => h(c, 'The ' + k.def.word + ' sniffs the air.')).find(Boolean) ?? null).toBeNull();
      }
      if (tried) break;
    }
    expect(tried).toBeGreaterThan(0);
  });
});
