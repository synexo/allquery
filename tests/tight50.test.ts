/**
 * Version 50 (issue #345): a job is offered as a tap only with time to spare: its way there and back `TIME_SLACK` times
 * over, plus the trips of open jobs that run out before it. Round 29 took on jobs with hours left beside five others,
 * and they ran out on the way.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { ROOM_MINUTES, TIGHT_JOB_V, TIME_SLACK, jobFits, needOf } from '../systems/quests.js';
import { realMsFor } from '../engine/clock.js';
import type { Actor } from '../engine/world.js';
import type { Line } from '../engine/systems.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
const taps = (ls: Line[]) => ls.flatMap((l) => l.opts ?? []);
const said = (ls: Line[]) => ls.map((l) => l.s).join(' ');

/** Standing with someone whose open need has time for the way there and back, but not `TIME_SLACK` times over. */
function tight(seed: string, fixedVersion?: number) {
  const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look', 'hints off']);
  const c = ctxOf(r.game), [sx, sy] = c.world.start(), folk: Actor[] = [];
  for (let x = sx - 24; x <= sx + 24; x++) for (let y = sy - 24; y <= sy + 24; y++) { const a = c.world.room(x, y, 0).actor; if (a?.person) folk.push(a); }
  for (let i = 0; i < 4000; i++) {
    for (const a of folk) {
      const m = needOf(c, a);
      if (!m || m.met || m.failed || !m.target || c.clock.now() >= m.ends) continue;
      const [x, y, z] = xyz(keyOf(a)); r.game.player.pos = [x, y, z]; r.game.player.seen[keyOf(a)] = 1;
      const f = jobFits(c, m), left = (m.ends - c.clock.now()) / realMsFor(1);
      if (c.actorHere()?.id === a.id && f.minutes > 0 && f.minutes <= left && f.minutes * TIME_SLACK > left) return { ...r, c, a };
    }
    r.clock.advance(realMsFor(20));
  }
  return null;
}

describe('version 50: jobs offered with time to spare', () => {
  it('gates at 50', () => { expect(TIGHT_JOB_V).toBe(50); expect(TIME_SLACK).toBeGreaterThan(1); });

  it('a job with time for the way but none to spare is said, not tapped', () => {
    for (const seed of ['tight50', 'moss', 'lantern']) {
      const t = tight(seed);
      if (!t) continue;
      const out = t.game.command('talk to ' + t.a.name.split(/[ ,]/)[0]!.toLowerCase()).lines;
      expect(said(out)).toMatch(/no time to spare/);
      expect(taps(out)).not.toContain('accept');
      return;
    }
    throw new Error('no tight job found');
  });

  it('the trips of jobs taken on that run out sooner count against a new one', () => {
    const r = newGame('moss'); play(r.game, ['look', 'hints off']);
    const c = ctxOf(r.game), [sx, sy] = c.world.start();
    for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
      const a = c.world.room(x, y, 0).actor, n = a?.person ? needOf(c, a) : null;
      if (!a || !n || n.met || n.failed || c.clock.now() >= n.ends) continue;
      const [hx, hy, hz] = xyz(keyOf(a)); r.game.player.pos = [hx, hy, hz]; r.game.player.seen[keyOf(a)] = 1;
      if (!jobFits(c, n).fits) continue;
      // a job far enough off to take up most of the time left, which runs out first but can still be done
      const left = (n.ends - c.clock.now()) / realMsFor(1), far = Math.floor((left - 2) / ROOM_MINUTES);
      const at = (hx + far) + ',' + hy + ',0';
      (c.player.quests ??= []).push({ id: 'far-job', need: 'investigate-lights', actor: 'actor@' + at, actorName: 'Aru', home: at, epoch: 0,
        type: 'investigate', state: 'open', target: at, until: n.ends - realMsFor(1) } as never);
      expect(jobFits(c, n).fits).toBe(false);
      const out = r.game.command('talk').lines;
      expect(said(out)).toMatch(/no time to spare/);
      expect(taps(out)).not.toContain('accept');
      return;
    }
    throw new Error('no fitting job found');
  });

  it('before 50 the same job was tapped', () => {
    for (const seed of ['tight50', 'moss', 'lantern']) {
      const t = tight(seed, TIGHT_JOB_V - 1);
      if (!t) continue;
      const out = t.game.command('talk to ' + t.a.name.split(/[ ,]/)[0]!.toLowerCase()).lines;
      expect(said(out)).not.toMatch(/no time to spare/);
      return;
    }
    throw new Error('no tight job found');
  });
});
