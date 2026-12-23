/**
 * Version 48 (issue #176): a job ready to hand in to someone who is out until later isn't walked back to their door until
 * they are due, and at the door it is said once when they will be back. Round 21 walked back to an empty house 18 times
 * in 57 turns before its farmer came home at dusk.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { DUE_V } from '../systems/quests.js';
import { whereabouts } from '../engine/schedule.js';
import { realMsFor, worldHour, phaseOf } from '../engine/clock.js';
import type { Actor } from '../engine/world.js';
import type { Line } from '../engine/systems.js';
import type { QuestRecord } from '../engine/body.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
const goTo = (g: Game, k: string) => { const [x, y, z] = xyz(k); g.player.pos = [x, y, z]; g.player.seen[k] = 1; };
const text = (ls: Line[]) => ls.map((l) => l.s).join(' ');

/** Someone near the start who is out in the day and in at dusk, with a cull done for them; the clock at midday. */
function setUp(fixedVersion?: number) {
  for (const seed of ['moss', 'lantern', 'copper', 'allquery-1', 'playtest']) {
    const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
    play(r.game, ['look', 'hints off']);
    const c = ctxOf(r.game), [sx, sy] = c.world.start();
    let a: Actor | null = null;
    for (let x = sx - 40; x <= sx + 40 && !a; x++) for (let y = sy - 40; y <= sy + 40 && !a; y++) {
      const p = c.world.room(x, y, 0).actor;
      if (p?.person && c.world.room(x, y, 0).v >= 3 && !['home', 'work'].includes(whereabouts(c.registry, p.person, 'day')) && ['home', 'work'].includes(whereabouts(c.registry, p.person, 'dusk'))) a = p;
    }
    if (a) return made(r, c, a);
  }
  throw new Error('nobody out in the day near the start');
}
function made(r: ReturnType<typeof newGame>, c: Ctx, a: Actor) {
  while (phaseOf(worldHour(r.clock.now())) !== 'day' || worldHour(r.clock.now()) > 12) r.clock.advance(realMsFor(60));
  const q: QuestRecord = { id: 'cull@x', need: 'cull', actor: a.id, actorName: a.name, home: keyOf(a), epoch: 0, type: 'cull', state: 'open', progress: 1, until: r.clock.now() + realMsFor(3 * 24 * 60) };
  r.game.player.quests = [q];
  const [hx, hy] = xyz(keyOf(a));
  return { ...r, c, a, q, near: (hx + 3) + ',' + hy + ',0' };
}
const who = (a: Actor) => a.name.split(/[ ,]/)[0]!;

describe('version 48: someone out until later is not walked back to', () => {
  it('gates at 48', () => expect(DUE_V).toBe(48));

  it('while they are out no way leads back to their door, and at the door it is said once when they are due', () => {
    const { game, a, near } = setUp();
    goTo(game, near);
    expect(text(game.command('look').lines)).not.toContain(who(a) + '\'s home');
    goTo(game, keyOf(a));
    expect(text(game.command('look').lines)).toContain(who(a) + ' won\'t be back until dusk');
    expect(text(game.command('wait').lines)).not.toContain('won\'t be back until');
  });

  it('once they are due, the way back is shown again', () => {
    const { game, clock, a, near } = setUp();
    while (phaseOf(worldHour(clock.now())) !== 'dusk') clock.advance(realMsFor(60));
    goTo(game, near);
    expect(text(game.command('look').lines)).toContain(who(a) + '\'s home');
  });

  it('before 48 the way back is shown while they are out', () => {
    const { game, a, near } = setUp(DUE_V - 1);
    goTo(game, near);
    expect(text(game.command('look').lines)).toContain(who(a) + '\'s home');
  });
});
