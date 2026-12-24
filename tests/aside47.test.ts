/** Version 47 (issue #208): a suggestion that puts a place one way and steps another says the way there turns aside. */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import type { Line } from '../engine/systems.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;

describe('version 47: a step that turns aside says so', () => {
  it('a line that puts a place one way and steps another says the way there turns aside', async () => {
    const { offerNext } = await import('../engine/next.js');
    const { game } = newGame('menu-turn');
    game.command('look');
    const c = ctx(game);
    const out: Line[] = [{ t: 'suggest', s: 'You are badly hurt. Naenmi is to the north. You could try: go west.', opts: ['go west'] }];
    offerNext(c, null, out);
    // (version 51: the curator may add a second option after it)
    // (from version 51 the step is pressing on, its way named in the words)
    const plain = (l: Line) => String(l.s).replace('press on (west first)', 'go west');
    expect(plain(out[0]!).startsWith('You are badly hurt. Naenmi is to the north, but the way there goes west from here. You could try: go west.')).toBe(true);
    const diag: Line[] = [{ t: 'suggest', s: 'Naenmi is to the northwest. You could try: go west.', opts: ['go west'] }];
    offerNext(c, null, diag);
    expect(plain(diag[0]!).startsWith('Naenmi is to the northwest. You could try: go west.')).toBe(true);
  });
});
