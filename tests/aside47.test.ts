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
    expect(out[0]!.s).toBe('You are badly hurt. Naenmi is to the north, but the way there goes west from here. You could try: go west.');
    const diag: Line[] = [{ t: 'suggest', s: 'Naenmi is to the northwest. You could try: go west.', opts: ['go west'] }];
    offerNext(c, null, diag);
    expect(diag[0]!.s).toBe('Naenmi is to the northwest. You could try: go west.');
  });
});
