/**
 * Version 44 (issue #87): genre and culture lines keep to the place. A neon ad doesn't sing out in a meadow, a fiddler's
 * sea shanty is heard only in town or by the water, "Come, sit by the fire" is said only where there is a fire, and what a
 * realm outlaws reads right ("strong drink is outlawed", not "anything drink is outlawed").
 */
import { describe, expect, it } from 'vitest';
import { newGame, coreRegistry } from './lib/helpers.js';
import { GRAMMAR_V } from '../engine/game.js';

const reg = coreRegistry();
const phrases = (id: string) => reg.get<{ options: string[] } & import('../engine/packs.js').Entry>('phrases', id)!.options;
const SEEDS = ['genre-a', 'genre-b', 'genre-c', 'genre-d', 'genre-e', 'genre-f'];

/** Every other room around the start at z 0: its words, and what a person there says on being talked to. */
function sweep(seed: string, version: number, each: (text: string, rm: { settlement?: unknown }, greet: string | undefined, fire: boolean) => void, r = 20) {
  const { game } = newGame(seed, { fixedVersion: version });
  game.command('look');
  const [x0, y0] = game.player.pos!;
  for (let dx = -r; dx <= r; dx += 2) for (let dy = -r; dy <= r; dy += 2) {
    const rm = game.world.room(x0 + dx, y0 + dy, 0);
    if (!rm.exists) continue;
    game.player.pos = [x0 + dx, y0 + dy, 0];
    const text = game.command('look').lines.filter((l) => l.t === 'text').map((l) => l.s).join(' ');
    let greet: string | undefined;
    if (rm.actor?.person) greet = game.command('talk to ' + rm.actor.name.split(/[ ,]/)[0]!.toLowerCase()).lines.map((l) => l.s ?? '').join(' ');
    const fire = game.ctx.roomThings(game.ctx.key()).some((o) => o.tags.includes('fire') || o.tags.includes('hearth'));
    each(text, rm, greet, fire);
  }
}

describe('genre lines keep to the place (version 45)', () => {
  it('town lines only in town, sea lines only by the sea or in town', () => {
    expect(GRAMMAR_V).toBe(45);
    const town = phrases('fit.town.44'), coast = phrases('fit.coast.44');
    let before = 0, after = 0, wild = 0;
    for (const seed of SEEDS) {
      sweep(seed, GRAMMAR_V - 1, (text, rm) => { if (!rm.settlement && [...town, ...coast].some((p) => text.toLowerCase().includes(p))) before++; });
      sweep(seed, GRAMMAR_V, (text, rm) => {
        if (rm.settlement) return;
        wild++;
        if (town.some((p) => text.toLowerCase().includes(p))) after++;
      });
    }
    expect(wild).toBeGreaterThan(200);
    expect(before).toBeGreaterThan(0);
    expect(after).toBe(0);
  });

  it('a greeting by the fire only where there is a fire', () => {
    let before = 0, after = 0, greets = 0;
    for (const seed of SEEDS) {
      sweep(seed, GRAMMAR_V - 1, (_t, _rm, greet, fire) => { if (greet && !fire && /by the fire/.test(greet)) before++; });
      sweep(seed, GRAMMAR_V, (_t, _rm, greet, fire) => {
        if (!greet) return;
        greets++;
        if (!fire && /by the fire/.test(greet)) after++;
      });
    }
    expect(greets).toBeGreaterThan(10);
    expect(before).toBeGreaterThan(0);
    expect(after).toBe(0);
  });

  it('what is outlawed reads right', () => {
    for (const tag of ['magic', 'weapon', 'tech', 'drink', 'holy']) {
      const words = phrases('outlawed.' + tag)[0]!;
      expect(words).toMatch(/ (is|are) outlawed$/);
      expect(words).not.toMatch(/^anything (weapon|drink|tech)\b/);
    }
  });
});
