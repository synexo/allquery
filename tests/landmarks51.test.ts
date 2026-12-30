/**
 * Version 51 (#432, from #262): landmarks with a use. A well gives news, standing stones a piece of the deep history, a
 * cabin something left in it, a tower or great tree a climb, a camp someone by the fire; a sight is offered only when it
 * holds something for this player now, and said with what it holds.
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { useAt, USE_V } from '../engine/landmarks.js';

const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;
/** Sites in the allquery-1 world near its start. */
const SITE: Record<string, [number, number]> = { cairn: [-7, 8], tower: [-8, 7], bigtree: [0, 8], camp: [5, 2], stones: [-15, -8], cabin: [9, -8], well: [18, -22] };
const lines = (r: { lines: { s: unknown }[] }) => r.lines.map((l) => String(l.s));

describe('version 51: landmarks with a use (#432)', () => {
  it('gates at the open version', () => expect(USE_V).toBe(51));

  it('each kind of landmark holds what it holds, and a cairn holds nothing', () => {
    const { game } = newGame('allquery-1');
    const c = ctxOf(game);
    expect(c.world.siteAt(...SITE.cairn!)?.id).toBe('cairn');
    expect(useAt(c, ...SITE.cairn!)).toBeNull();
    expect(useAt(c, ...SITE.tower!)?.cmd).toBe('go up');
    expect(useAt(c, ...SITE.bigtree!)?.cmd).toBe('go up');
    expect(useAt(c, ...SITE.camp!)?.cmd).toMatch(/^talk to /);
    expect(useAt(c, ...SITE.stones!)?.cmd).toBe('read standing stone');
    expect(useAt(c, ...SITE.cabin!)?.cmd).toMatch(/^open .*chest$/);
    expect(useAt(c, ...SITE.well!)?.cmd).toBe('news');
  });

  it('the standing stones tell a piece of the deep history once, and teach where it happened', () => {
    const { game } = newGame('allquery-1');
    const c = ctxOf(game);
    game.player.pos = [...SITE.stones!, 0];
    const out = lines(game.command('read standing stone')).join('\n');
    expect(out).toMatch(/The marks show/);
    expect(out).toMatch(/older words are cut[^.]*\. Made out slowly, they tell how, \d+ years ago, /);
    expect(Object.keys(game.player.known ?? {}).some((k) => k.startsWith('hist:'))).toBe(true);
    expect(useAt(c, ...SITE.stones!)).toBeNull();
  });

  it('a stone well has news with nobody there, once a day', () => {
    const { game, clock } = newGame('allquery-1');
    const c = ctxOf(game);
    game.player.pos = [...SITE.well!, 0];
    const out = lines(game.command('news'));
    expect(out.some((l) => /^News in /.test(l))).toBe(true);
    expect(out.join(' ')).toMatch(/talk as they draw the water/);
    expect(useAt(c, ...SITE.well!)).toBeNull();
    clock.advance(26 * 60 * 60 * 1000);
    expect(useAt(c, ...SITE.well!)?.cmd).toBe('news');
  });

  it('a cabin holds something until it is emptied', () => {
    const { game } = newGame('allquery-1');
    const c = ctxOf(game);
    game.player.pos = [...SITE.cabin!, 0];
    for (let i = 0; i < 6 && useAt(c, ...SITE.cabin!); i++) game.command(useAt(c, ...SITE.cabin!)!.cmd);
    expect(useAt(c, ...SITE.cabin!)).toBeNull();
  });

  it('older games are as they were', () => {
    const { game } = newGame('allquery-1', { fixedVersion: 50 });
    const c = ctxOf(game);
    expect(useAt(c, ...SITE.well!)).toBeNull();
    game.player.pos = [...SITE.stones!, 0];
    expect(lines(game.command('read standing stone')).join(' ')).not.toMatch(/older words/);
  });
});
