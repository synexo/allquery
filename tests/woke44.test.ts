/**
 * Version 44 (round 16, #125): pictures and words agree at death and arrival. Woken somewhere other than the place a
 * death's words name, the words are true anywhere; someone found this turn is "here" in the picture's words, not
 * already walking beside you before the words that find them.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { die, WOKE_V } from '../engine/life.js';
import { followHooks, joinHooks, JOINED_V, type GameContext } from '../engine/game.js';

const ctxOf = (g: ReturnType<typeof newGame>['game']) => (g as unknown as { ctx: GameContext }).ctx;
const SHRINE = /beside an old shrine/;

function deaths(seed: string, version?: number) {
  const { game } = newGame(seed, version ? { fixedVersion: version } : {}); play(game, ['look']);
  const c = ctxOf(game), [sx, sy] = game.world.start(), seen: { text: string; site?: string; town?: string }[] = [];
  for (let i = 0; i < 80; i++) {
    const x = sx + ((i * 37) % 300) - 150, y = sy + ((i * 53) % 300) - 150;
    if (game.world.room(x, y, 0).settlement) continue;
    game.player.pos = [x, y, 0];
    const out = die(c, 'to a test');
    const rm = game.world.room(...game.player.pos!);
    seen.push({ text: out.find((l) => l.t === 'event' && !/^You die/.test(l.s))!.s, site: rm.site?.name, town: rm.settlement?.name });
  }
  return { c, seen };
}

describe('pictures and words agree at death and arrival (version 44)', () => {
  it('a death says where you wake only when you wake there', () => {
    const { c, seen } = deaths('woke-1');
    expect(c.version).toBeGreaterThanOrEqual(WOKE_V);
    const elsewhere = c.registry.get<{ id: string; options: string[] }>('phrases', 'death.elsewhere')!.options[0]!;
    for (const s of seen) if (SHRINE.test(s.text)) expect(s.site ?? '').toMatch(/shrine/);
    expect(seen.some((s) => s.text === elsewhere && !!s.town)).toBe(true);
  });

  it('older games keep the death\'s own words', () => {
    const { seen } = deaths('woke-1', WOKE_V - 1);
    expect(seen.some((s) => SHRINE.test(s.text) && !!s.town)).toBe(true);
  });

  it('someone found this turn is here in the picture\'s words; after that, beside you', () => {
    const { game } = newGame('woke-2'); play(game, ['look']);
    const c = ctxOf(game);
    expect(c.version).toBeGreaterThanOrEqual(JOINED_V);
    let met = -1;
    const follow = () => ['Zela'], join = (x: GameContext) => (x.player.turn === met ? ['Zela'] : []);
    followHooks.push(follow); joinHooks.push(join);
    try {
      met = game.player.turn;
      expect(game.sceneAlt()).toContain('Zela is here.');
      expect(game.sceneAlt()).not.toContain('beside you');
      met = -1;
      expect(game.sceneAlt()).toContain('Zela walks beside you.');
    } finally {
      followHooks.splice(followHooks.indexOf(follow), 1); joinHooks.splice(joinHooks.indexOf(join), 1);
    }
  });
});
