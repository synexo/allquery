/**
 * Version 25: something to do and fair warning. A person with nothing to ask points a newcomer to a neighbour who
 * has a trouble, "quests" names the nearest one, a trap shows a sign one room before it, and a whole word of a
 * thing's name picks it over things whose words only start the same.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { needNear, AIM_V, POINT_RANGE } from '../systems/quests.js';
import { trapAt, SIGN_V } from '../systems/society.js';

describe('an aim for the first hour (version 25)', () => {
  it('someone with nothing to ask points to a neighbour who has a trouble, and that neighbour has one', () => {
    const { game } = newGame('allquery-1', { startInTown: true });
    const out = play(game, ['look', 'talk']).join('\n');
    const m = /"[^"]*?([A-Z][a-z]+) the [a-z ]+?, (?:right here|[a-z ]+ to the [a-z]+)[^"]*"/.exec(out);
    expect(m, out).not.toBeNull();
    const o = needNear(game.ctx, game.ctx.key());
    expect(o).not.toBeNull();
    expect(out).toContain(o!.name);
    expect(play(game, ['quests']).join(' ')).toContain(o!.name + ' the ' + o!.a.role);
  });
  it('older games say nothing of the kind', () => {
    const { game } = newGame('allquery-1', { startInTown: true, fixedVersion: AIM_V - 1 });
    expect(play(game, ['look', 'talk', 'quests']).join('\n')).not.toMatch(/has a trouble|could use a hand|Go and see/);
  });
  it('points only as far as people know their neighbours', () => {
    const { game } = newGame('allquery-1', { startInTown: true });
    game.command('look');
    const o = needNear(game.ctx, game.ctx.key())!;
    const [x, y] = game.player.pos!, [ax, ay] = o.a.id.slice('actor@'.length).split(',').map(Number) as [number, number];
    expect(Math.max(Math.abs(ax - x), Math.abs(ay - y))).toBeLessThanOrEqual(POINT_RANGE);
  });
});

describe('a sign before a trap (version 25)', () => {
  it('standing next to an unknown trap underground, the player is told to be careful that way', () => {
    const { game } = newGame('allquery-1');
    game.command('look');
    const [x, y] = game.player.pos!;
    let found = 0;
    for (let dx = -12; dx <= 12 && found < 3; dx++) for (let dy = -12; dy <= 12 && found < 3; dy++) {
      const k = (x + dx) + ',' + (y + dy) + ',-1';
      if (!trapAt(game.ctx, k)) continue;
      for (const [d, from] of [['east', [x + dx - 1, y + dy]], ['west', [x + dx + 1, y + dy]], ['south', [x + dx, y + dy - 1]], ['north', [x + dx, y + dy + 1]]] as const) {
        const fk = from[0] + ',' + from[1] + ',-1';
        const ex = game.world.exits(from[0], from[1], -1);
        if (!game.world.room(from[0], from[1], -1).exists || trapAt(game.ctx, fk) || !Object.values(ex).some((e) => e.to?.join(',') === k && !e.blocked)) continue;
        game.player.pos = [from[0], from[1], -1];
        const out = play(game, ['look']).join(' ');
        expect(out).toMatch(new RegExp('Careful: .*' + d));
        expect(game.player.signs?.[k]).toBe(1);
        found++;
        break;
      }
    }
    expect(found).toBeGreaterThan(0);
    expect(SIGN_V).toBe(25);
  });
});

describe('a whole word of the name (version 25)', () => {
  it('"examine clock" means the clock tower, not the clockwork bench', () => {
    const { game } = newGame('allquery-1', { startInTown: true });
    const now = play(game, ['look', 'examine clock']).join(' ');
    expect(now).toContain('A close look at the ticking clock tower');
    const old = newGame('allquery-1', { startInTown: true, fixedVersion: 24 }).game;
    expect(play(old, ['look', 'examine clock']).join(' ')).toContain('Which clock tower');
  });
});
