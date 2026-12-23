/**
 * Version 48 (playtest issue #219): out of town too, in the middle game, the game's offer comes with other kinds of step
 * beside it, each saying in a few words what it is for. The first tap is unchanged, so a player who only taps goes the
 * same way.
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { AGENDA_V, MIDDLE_TURNS } from '../engine/next.js';
import type { GameContext } from '../engine/game.js';

type L = { t: string; s?: string; opts?: string[] };
const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;

function tap(seed: string, turns: number, fixedVersion?: number) {
  const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
  const c = ctx(game);
  let cmd = 'look';
  const menus: { s: string; opts: string[] }[] = [];
  for (let i = 0; i < turns; i++) {
    const lines = game.command(cmd).lines as L[];
    const [x, y, z] = c.pos();
    const out = z === 0 && !c.world.room(x, y, 0).settlement;
    for (const l of lines) if (out && (c.player.turn ?? 0) >= MIDDLE_TURNS && l.t === 'suggest' && (l.opts?.length ?? 0) > 1 && /Other ways on: /.test(l.s ?? '')) menus.push({ s: l.s ?? '', opts: l.opts! });
    const w = lines.filter((l) => l.opts?.length);
    cmd = w.length ? w[w.length - 1]!.opts![0]! : 'look';
  }
  return menus;
}

describe('version 48: other kinds of step beside the offer, out of town too (#219)', () => {
  it('offers more than one kind of step out of town in the middle game, each extra with what it is for', () => {
    const menus = tap('copper', 600, AGENDA_V);
    expect(menus.length).toBeGreaterThan(4);
    for (const m of menus) {
      expect(m.s).toMatch(/Other ways on: /);
      const kinds = new Set(m.opts.map((o) => /^(?:go|travel to) /.test(o) ? 'walk' : o.split(' ')[0]));
      expect(kinds.size, m.s).toBe(m.opts.length);
    }
    // something beside a journey says what it is for
    expect(menus.some((m) => /\((?:[a-z' ,]+)\)/.test(m.s.split('Other ways on:')[1] ?? ''))).toBe(true);
  });

  it('an older game offers them only in town', () => {
    expect(tap('copper', 600, 47)).toEqual([]);
  });
});
