/**
 * Version 44 (round 17 playtest issues #94 and #95): what a death leaves is named. Your own grave is called yours and
 * offered back when you stand at it, `take all from grave` takes only what is in it, death says which skills it took
 * and to what, and a blessing or curse says when it will pass.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import { die, ensureLife, GRAVE_V } from '../engine/life.js';
import { afflict } from '../engine/powerplay.js';

type G = ReturnType<typeof newGame>['game'];
const ctxOf = (g: G) => (g as unknown as { ctx: GameContext }).ctx;
const opts = (g: G, cmd = 'wait') => g.command(cmd).lines.flatMap((l) => l.opts ?? []);

/** A player who died where they woke, carrying their flask, now standing at the grave. */
function atGrave(version?: number) {
  const { game } = newGame('grave-1', version ? { fixedVersion: version } : {});
  play(game, ['look', 'hints off']);
  const c = ctxOf(game);
  const fell = c.key();
  const had = c.inventory().map((o) => o.id);
  die(c, 'of a test');
  game.player.pos = fell.split(',').map(Number) as [number, number, number];
  const b = ensureLife(c); b.hunger = 0; b.thirst = 0; b.fatigue = 0; b.hp = 10;
  return { game, c, had };
}

describe('version 44: what a death leaves', () => {
  it('gates at 44', () => expect(GRAVE_V).toBe(44));

  it('your grave is named yours and offered back, and taking from it takes only what is in it', () => {
    const { game, c, had } = atGrave();
    expect(had.length).toBeGreaterThan(0);
    expect(play(game, ['look']).join('\n')).toMatch(/In your grave: /);
    expect(play(game, ['examine grave']).join(' ')).toMatch(/your own grave/);
    expect(opts(game)).toContain('take all from grave');
    const loose = c.roomThings(c.key()).filter((o) => o.portable).map((o) => o.id);
    play(game, ['take all from grave']);
    const inv = c.inventory().map((o) => o.id);
    for (const id of had) expect(inv).toContain(id);
    for (const id of loose) expect(inv).not.toContain(id);
    expect(opts(game)).not.toContain('take all from grave');
  });

  it('one thing can be taken from a grave by name', () => {
    const { game, c } = atGrave();
    const first = c.contentsOf(c.roomThings(c.key()).find((o) => o.kind === 'grave')!)[0]!;
    expect(play(game, ['take ' + first.noun + ' from grave']).join(' ')).toMatch(/from the .*grave/);
    expect(c.inventory().map((o) => o.id)).toContain(first.id);
  });

  it('death says which skills fell, and to what', () => {
    const { game } = newGame('grave-1');
    play(game, ['look']);
    const c = ctxOf(game);
    ensureLife(c);
    (c.player as { skills?: Record<string, number> }).skills = { craft: 100 };
    expect(die(c, 'of a test').map((l) => l.s).join(' ')).toMatch(/falls to \d/);
  });

  it('a blessing says when it will pass', () => {
    const { game } = newGame('grave-1');
    play(game, ['look']);
    expect(afflict(ctxOf(game), 'plenty').map((l) => l.s).join(' ')).toMatch(/will pass (in \d+ days|within a day)/);
  });

  it('an older game is as it was', () => {
    const { game, c } = atGrave(43);
    expect(play(game, ['look']).join('\n')).not.toMatch(/In your grave/);
    expect(opts(game)).not.toContain('take all from grave');
    const loose = c.roomThings(c.key()).filter((o) => o.portable).length;
    play(game, ['take all from grave']);
    expect(c.roomThings(c.key()).filter((o) => o.portable).length).toBeLessThanOrEqual(Math.max(0, loose - 1));
  });
});
