/**
 * Version 50 (issue #157): a cure job with no shop seen selling a cure leads to the nearest town known whose keepers sell
 * one for the sickness (round 18: a cure job was taken and ran out, with no way to anyone who sold medicine ever shown).
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { CURE_TOWN_V, needOf, type Need } from '../systems/quests.js';
import { realMsFor } from '../engine/clock.js';
import type { Actor } from '../engine/world.js';
import type { Line } from '../engine/systems.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
const goTo = (g: Game, k: string) => { const [x, y, z] = xyz(k); g.player.pos = [x, y, z]; g.player.seen[k] = 1; };
const text = (ls: Line[]) => ls.map((l) => l.s).join(' ');
const taps = (ls: Line[]) => ls.flatMap((l) => l.opts ?? []);

function find(test: (n: Need) => boolean, fixedVersion?: number, seeds = ['moss', 'lantern', 'allquery-1', 'copper']) {
  for (const seed of seeds) {
    const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
    play(r.game, ['look', 'hints off']);
    const c = ctxOf(r.game), [sx, sy] = c.world.start();
    for (let d = 0; d < 12; d++) {
      for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
        const a = c.world.room(x, y, 0).actor, n = a?.person ? needOf(c, a) : null;
        if (a && n && test(n) && !n.met && !n.failed && c.clock.now() < n.ends) return { ...r, c, a, n };
      }
      r.clock.advance(realMsFor(24 * 60));
    }
  }
  throw new Error('no such need');
}
/** Standing with someone asking for a cure, no shop seen, every town nearby seen. */
function asking(seeds: string[], fixedVersion?: number) {
  const r = find((n) => n.N.type === 'cure', fixedVersion, seeds);
  const { game, c, a } = r;
  goTo(game, keyOf(a));
  game.player.cureShops = [];
  const [x, y] = xyz(keyOf(a));
  for (const p of c.world.places.near(x, y, 1)) if (p.type === 'settlement') game.player.seen[p.x + ',' + p.y + ',0'] = 1;
  return r;
}
// (cure-a has a town near its first cure need whose keepers sell a cure that week; moss has none within reach)
describe('version 50: a cure job leads to a town that sells one', () => {
  it('gates at 50', () => expect(CURE_TOWN_V).toBe(50));

  it('with no shop seen, the way to a keeper in a known town who sells a cure', () => {
    const { game } = asking(['cure-a']);
    const asked = game.command('talk').lines;
    expect(taps(asked)).toContain('accept');
    game.command('accept');
    expect(game.player.quests!.some((q) => q.type === 'cure' && q.state === 'open')).toBe(true);
    expect(text(game.command('look').lines)).toMatch(/[A-Z][a-z]+'s shop/);
  });

  it('with nobody near selling a cure and none carried, the job is said and not tapped', () => {
    const { game } = asking(['moss']);
    const asked = game.command('talk').lines;
    expect(text(asked)).toMatch(/nobody you know of near here sells a cure/);
    expect(taps(asked)).not.toContain('accept');
    expect(text(asked)).not.toMatch(/Type accept/);
  });

  it('before 50 no way was shown, and the job was offered', () => {
    const { game } = asking(['cure-a'], CURE_TOWN_V - 1);
    game.command('talk'); game.command('accept');
    expect(text(game.command('look').lines)).not.toMatch(/[A-Z][a-z]+'s shop/);
    const m = asking(['moss'], CURE_TOWN_V - 1);
    expect(text(m.game.command('talk').lines)).not.toMatch(/nobody you know of/);
  });
});
