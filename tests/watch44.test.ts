/**
 * Version 44 (round 17 playtests, issues 91 and 120): a watch is kept in one wait at the house; what it is about comes
 * close and goes; it ends when its count does, whether or not the one who asked is in; and a house that is itself a
 * lair has no watch to keep.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { needOf, WATCH_V, type Need } from '../systems/quests.js';
import { ensureLife } from '../engine/life.js';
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

function find(seed: string, fixedVersion?: number) {
  const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look', 'hints off']);
  const c = ctxOf(r.game), [sx, sy] = c.world.start();
  for (let d = 0; d < 14; d++) {
    for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
      const a = c.world.room(x, y, 0).actor;
      const n = a?.person ? needOf(c, a) : null;
      if (a && n && n.N.type === 'guard' && !n.met && !n.failed && c.clock.now() < n.ends) return { ...r, c, a, n: n as Need };
    }
    r.clock.advance(realMsFor(24 * 60));
  }
  throw new Error('no watch near the start of ' + seed);
}

describe('version 44: a watch kept in one go', () => {
  it('the version gate', () => expect(WATCH_V).toBe(44));

  it('one wait at the house keeps the watch to its end, and what it is about comes close and goes', () => {
    // (pinned at 46: from 47 a region's cast changes who has which need, and this seed's watch is now a smuggler's)
    const { game, c, a } = find('lantern', 46);
    goTo(game, keyOf(a));
    play(game, ['talk', 'accept']);
    const q = game.player.quests!.find((x) => x.type === 'guard')!;
    ensureLife(c).hunger = 10; ensureLife(c).thirst = 10;
    const look = game.command('look').lines;
    expect(taps(look)).toContain('wait');
    expect(text(look)).toMatch(/Keep it till it is done/);
    const w = text(game.command('wait').lines);
    expect(q.state).toBe('done');
    expect(w).toMatch(/comes close to the house, sees you standing watch/);
    expect(w).toMatch(/Your watch is over/);
    expect(w).toMatch(/You are paid/);
  });

  it('the watch ends when its count does even with the one who asked away, and pays', () => {
    const { game, c, a } = find('lantern');
    goTo(game, keyOf(a));
    play(game, ['talk', 'accept']);
    const q = game.player.quests!.find((x) => x.type === 'guard')!;
    // they have gone out: the house is still theirs, the watch still counts
    c.actorHere = () => null;
    q.progress = (q.turns ?? 30) - 1;
    const out = text(game.command('look').lines.concat(game.command('sing').lines));
    expect(q.state).toBe('done');
    expect(out).toMatch(/is out, but left your pay/);
  });

  it('before version 44 a wait is one turn of the watch', () => {
    const { game, c, a } = find('lantern', 43);
    goTo(game, keyOf(a));
    play(game, ['talk', 'accept']);
    const q = game.player.quests!.find((x) => x.type === 'guard')!;
    ensureLife(c).hunger = 10; ensureLife(c).thirst = 10;
    const before = q.progress ?? 0;
    play(game, ['wait']);
    expect(q.progress).toBe(before + 1);
    expect(q.state).toBe('open');
  });

  it('no watch is ever asked for at a house that is the lair itself', () => {
    for (const seed of ['lantern', 'moss', 'allquery-1']) {
      const r = newGame(seed);
      play(r.game, ['look']);
      const c = ctxOf(r.game), [sx, sy] = c.world.start();
      for (let d = 0; d < 6; d++) {
        for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
          const a = c.world.room(x, y, 0).actor;
          const n = a?.person ? needOf(c, a) : null;
          if (n && n.N.type === 'guard') expect(n.target).not.toBe(keyOf(a!));
        }
        r.clock.advance(realMsFor(24 * 60));
      }
    }
  });
});
