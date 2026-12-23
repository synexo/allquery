/**
 * Version 48 (round 27 playtest, #259): a book of power carried is offered to study, and is never used up as the
 * paper for a work while it still has a spell to teach.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { BOOK_V, unlearned } from '../systems/powers.js';
import { materialFor, type ArtFormDef } from '../systems/lore.js';
import { asideHooks } from '../engine/next.js';
import type { GameContext } from '../engine/game.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
let n = 0;
function give(c: GameContext, kind: string): string {
  const id = 'test:book:' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
  return id;
}
/** A game standing in a town square (by daylight or lamplight). */
function inSquare(seed: string) {
  for (let s = 0; s < 20; s++) {
    const { game } = newGame(seed + '-' + s, { startInTown: true, fixedVersion: BOOK_V });
    const c = ctx(game), [x, y] = game.player.pos!, st = c.world.places.settlementAt(x, y)?.s;
    if (!st?.cells[0]) continue;
    const [sx, sy] = st.cells[0].split(',').map(Number) as [number, number];
    game.player.pos = [sx, sy, 0];
    play(game, ['hints off']);
    if (c.lightHere() === 'dark') continue;
    return { game, c };
  }
  throw new Error('no town square found');
}
const offers = (c: GameContext) => asideHooks.map((h) => h(c)).filter((o) => o).map((o) => o!.cmd);

describe('version 48: books of power are studied, not written over (#259)', () => {
  it('a grimoire carried is offered beside the turn\'s offer, in the middle game, until it has taught what it can', () => {
    const { game, c } = inSquare('books-1');
    const id = give(c, 'grimoire');
    expect(offers(c)).not.toContain('learn from grimoire');
    c.player.turn = 200;
    expect(unlearned(c, c.inventory().find((o) => o.id === id)!)).toBeDefined();
    expect(offers(c)).toContain('learn from grimoire');
    play(game, ['learn from grimoire']);
    if (unlearned(c, c.inventory().find((o) => o.id === id)!)) expect(offers(c)).not.toContain('learn from grimoire');
    c.record({ op: 'set', id, prop: 'studied:' + c.player.id, value: true });
    c.player.turn += 500;
    expect(offers(c)).not.toContain('learn from grimoire');
  });

  it('a book still to learn from is not paper for a poem; once learned from, it may be', () => {
    const { game } = newGame('books-1', { fixedVersion: BOOK_V });
    play(game, ['look', 'hints off']);
    const c = ctx(game);
    for (const o of c.inventory().filter((t) => t.tags.includes('paper'))) c.transfer(o.id, c.invKey, c.key());
    const id = give(c, 'grimoire');
    const paper = c.registry.at<ArtFormDef>('artforms', c.version).find((f) => (f.tags ?? []).includes('paper'));
    expect(paper).toBeDefined();
    expect(materialFor(c, paper!)?.id).not.toBe(id);
    c.record({ op: 'set', id, prop: 'studied:' + c.player.id, value: true });
    expect(materialFor(c, paper!)?.id).toBe(id);
  });

  it('an older game offers no study', () => {
    const { game } = newGame('books-1', { fixedVersion: 47 });
    play(game, ['look', 'hints off']);
    const c = ctx(game);
    give(c, 'grimoire');
    c.player.turn = 200;
    expect(offers(c)).not.toContain('learn from grimoire');
  });
});
