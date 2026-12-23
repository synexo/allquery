/**
 * Version 48 (round 27 playtest, #259): a book of power carried is offered to study, and is never used up as the
 * paper for a work while it still has a spell to teach.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { BOOK_V, unlearned } from '../systems/powers.js';
import { materialFor, type ArtFormDef } from '../systems/lore.js';
import { nextHooks } from '../engine/next.js';
import type { GameContext } from '../engine/game.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
let n = 0;
function give(c: GameContext, kind: string): string {
  const id = 'test:book:' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
  return id;
}
const offers = (c: GameContext) => nextHooks.map((h) => h(c, null)).filter((o) => o).map((o) => o!.cmd);

describe('version 48: books of power are studied, not written over (#259)', () => {
  it('a grimoire carried is offered to study until it has taught what it can', () => {
    const { game } = newGame('books-1', { fixedVersion: BOOK_V });
    play(game, ['look', 'hints off']);
    const c = ctx(game);
    const id = give(c, 'grimoire');
    expect(unlearned(c, c.inventory().find((o) => o.id === id)!)).toBeDefined();
    expect(offers(c)).toContain('learn from grimoire');
    c.record({ op: 'set', id, prop: 'studied:' + c.player.id, value: true });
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
    expect(offers(c)).not.toContain('learn from grimoire');
  });
});
