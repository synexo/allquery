/**
 * Version 45 (round 19 playtest, issue 170): jobs found out of reach (a door with no key, a way something blocks) no
 * longer fill a hand of jobs, so someone offering work still gets an accept; a full hand says whose job would wait.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { BUSY, CROWD_V, needOf } from '../systems/quests.js';
import { realMsFor } from '../engine/clock.js';
import type { Actor } from '../engine/world.js';
import type { QuestRecord } from '../engine/body.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
const goTo = (g: Game, k: string) => { const [x, y, z] = xyz(k); g.player.pos = [x, y, z]; g.player.seen[k] = 1; };

function find(seed: string, fixedVersion?: number) {
  const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look', 'hints off']);
  const c = ctxOf(r.game), [sx, sy] = c.world.start();
  for (let d = 0; d < 14; d++) {
    for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
      const a = c.world.room(x, y, 0).actor;
      const n = a?.person ? needOf(c, a) : null;
      if (a && n && !n.met && !n.failed && c.clock.now() < n.ends) return { ...r, c, a };
    }
    r.clock.advance(realMsFor(24 * 60));
  }
  throw new Error('no need near the start of ' + seed);
}
/** Open jobs for made-up people, each with a place below ground. */
function jobs(c: Ctx, k: number): QuestRecord[] {
  const out = Array.from({ length: k }, (_, i) => ({
    id: 'job' + i, need: 'cull', actor: 'actor@' + (900 + i) + ',0,0', actorName: ['Aru', 'Bel', 'Cim', 'Dov'][i]!, home: (900 + i) + ',0,0',
    epoch: 0, type: 'cull', state: 'open', target: (900 + i) + ',0,-2', until: c.clock.now() + realMsFor((i + 8) * 24 * 60), // (from version 50, after the new job runs out: the trips of jobs that run out sooner are time it can't have, tests/tight50.test.ts)
  }) as QuestRecord);
  (c.player.quests ??= []).push(...out);
  return out;
}

describe('version 45: jobs out of reach leave room for more', () => {
  it('gates at 45', () => expect(CROWD_V).toBe(45));

  it('a job parked as out of reach does not fill a hand of jobs, so accept is offered', () => {
    const { game, c, a } = find('moss');
    const js = jobs(c, BUSY);
    c.player.parked = [js[0]!.target!, c.player.turn];
    goTo(game, keyOf(a));
    const ls = game.command('talk').lines;
    const s = ls.map((l) => l.s).join(' ');
    expect(s).not.toContain('jobs on your hands');
    expect(ls.flatMap((l) => l.opts ?? [])).toContain('accept');
    expect(js[0]!.stuck).toBe(true);
  });

  it('a full hand of jobs that can be done says whose would wait', () => {
    // (from version 48 jobs this far off offer to give one up: tests/swap48.test.ts)
    const { game, c, a } = find('moss', 47);
    jobs(c, BUSY);
    goTo(game, keyOf(a));
    const s = game.command('talk').lines.map((l) => l.s).join(' ');
    expect(s).toContain('4 jobs on your hands, and Dov\'s would have to wait');
  });

  it('before 45 the parked job still counts', () => {
    const { game, c, a } = find('moss', CROWD_V - 1);
    const js = jobs(c, BUSY);
    c.player.parked = [js[0]!.target!, c.player.turn];
    goTo(game, keyOf(a));
    const s = game.command('talk').lines.map((l) => l.s).join(' ');
    expect(s).toContain('You already have 4 jobs on your hands. Type accept');
  });
});
