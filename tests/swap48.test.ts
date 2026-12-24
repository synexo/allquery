/**
 * Version 48 (issue #264): taking on a job is a trade-off. Past a full hand, accepting says whose job would wait; a
 * full hand with a job out of reach offers to give that one up for the new one (`abandon`); and a job given up or left
 * to run out lets its asker down, in their opinion and as news where they live, never as a song. Round 27: four jobs
 * ran out on one turn with nothing said but "too late", and a full hand turned askers away twenty times.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { BUSY, LET_DOWN, SWAP_V, needOf, LEAVE_IT_V } from '../systems/quests.js';
import { opinion } from '../engine/opinion.js';
import { deedsOf } from '../engine/rumours.js';
import { singable } from '../systems/legends.js';
import { realMsFor } from '../engine/clock.js';
import type { Actor } from '../engine/world.js';
import type { QuestRecord } from '../engine/body.js';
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
      if (a && n && !n.met && !n.failed && c.clock.now() < n.ends) return { ...r, c, a };
    }
    r.clock.advance(realMsFor(24 * 60));
  }
  throw new Error('no need near the start of ' + seed);
}
/** Open jobs for made-up people, at `place(i)`, the last running out last. */
function jobs(c: Ctx, k: number, place: (i: number) => string): QuestRecord[] {
  const out = Array.from({ length: k }, (_, i) => ({
    id: 'job' + i, need: 'investigate-lights', actor: 'actor@' + place(i), actorName: ['Aru', 'Bel', 'Cim', 'Dov'][i]!, home: place(i),
    epoch: 0, type: 'investigate', state: 'open', target: place(i), until: c.clock.now() + realMsFor((i + 8) * 24 * 60), // (from version 50, after the new job runs out: the trips of jobs that run out sooner are time it can't have, tests/tight50.test.ts)
  }) as QuestRecord);
  (c.player.quests ??= []).push(...out);
  return out;
}
const failDeeds = (c: Ctx) => deedsOf(c).filter((d) => d.act === 'fail-need');

describe('version 48: a job taken on is a trade-off, and one let down matters', () => {
  it('gates at 48', () => expect(SWAP_V).toBe(48));

  it('version 50 (#339): at a full hand, leaving the new one comes first and giving one up is never the tap', () => {
    const { game, c, a } = find('moss');
    jobs(c, BUSY, (i) => (900 + i) + ',0,0');
    goTo(game, keyOf(a));
    const ls = game.command('talk').lines;
    expect(text(ls)).toContain('keep on and leave this one for someone else');
    expect(taps(ls)).not.toContain('abandon dov');
  });

  it('version 50 (#308): on a journey, keeping on is the only tap, so giving one up is never left as one', () => {
    const { game, c, a } = find('moss');
    jobs(c, BUSY, (i) => (900 + i) + ',0,0');
    goTo(game, keyOf(a));
    const [x, y] = xyz(keyOf(a));
    c.player.journey = { name: 'Farholm', to: (x + 30) + ',' + y + ',0', avoid: '', turn: c.player.turn ?? 0 };
    const ls = game.command('talk').lines;
    expect(text(ls)).toContain('abandon dov');
    expect(taps(ls).some((t) => t.startsWith('abandon'))).toBe(false);
  });

  it('version 50 (#308): a job given up is named without its article after the asker\'s name', () => {
    const { game, c } = find('moss');
    const [j] = jobs(c, 1, () => '905,0,0');
    j!.need = 'smuggle-goods'; j!.type = 'smuggle';
    const out = text(game.command('abandon aru').lines);
    expect(out).toContain('You give up Aru\'s parcel to smuggle.');
    expect(out).not.toContain('Aru\'s a parcel');
  });

  it('a full hand with a job out of reach offers to give it up, and the new one can then be taken', () => {
    const { game, c, a } = find('moss', LEAVE_IT_V - 1);
    jobs(c, BUSY, (i) => (900 + i) + ',0,0');
    goTo(game, keyOf(a));
    const ls = game.command('talk').lines;
    expect(text(ls)).toContain('4 jobs on your hands, and Dov\'s is out of reach from here');
    expect(taps(ls)).toEqual(['abandon dov']);
    const gave = game.command('abandon dov').lines;
    expect(text(gave)).toMatch(/You give up Dov's/);
    expect(c.player.quests!.find((q) => q.id === 'job3')!.state).toBe('failed');
    expect(opinion(c, 'actor@903,0,0')).toBe(LET_DOWN);
    expect(failDeeds(c).map((d) => [d.what, d.at])).toEqual([['Dov', '903,0,0']]);
    expect(taps(gave)).toContain('accept');
    expect(text(game.command('accept').lines)).toContain('Good. Thank you.');
  });

  it('a full hand of jobs in reach takes on another only on accept, and says whose would wait', () => {
    const { game, c, a } = find('moss');
    const [x, y] = xyz(keyOf(a));
    jobs(c, BUSY, (i) => (x + i + 1) + ',' + y + ',0');
    goTo(game, keyOf(a));
    const ls = game.command('talk').lines;
    expect(taps(ls)).not.toContain('abandon dov');
    expect(text(ls)).toContain('Dov\'s would have to wait');
    expect(text(game.command('accept').lines)).toMatch(/Dov's [a-z ]+ will have to wait/);
  });

  it('a job left to run out lowers its asker\'s opinion and is talked of where they live, never sung', () => {
    const { game, c } = find('moss');
    const [j] = jobs(c, 1, () => '905,0,0');
    j!.until = c.clock.now() - 1;
    expect(text(game.command('wait').lines)).toMatch(/Too late/);
    expect(j!.state).toBe('failed');
    expect(opinion(c, 'actor@905,0,0')).toBe(LET_DOWN);
    const ds = failDeeds(c);
    expect(ds.map((d) => d.at)).toEqual(['905,0,0']);
    expect(singable(c, ds[0]!)).toBe(false);
  });

  it('with nothing taken on, there is nothing to give up', () => {
    const { game } = find('moss');
    expect(text(game.command('abandon').lines)).toContain('You haven\'t taken on any job');
  });

  it('before 48 a job run out changes nothing but the job, and a full hand offers no swap', () => {
    const { game, c, a } = find('moss', SWAP_V - 1);
    const js = jobs(c, BUSY, (i) => (900 + i) + ',0,0');
    goTo(game, keyOf(a));
    expect(taps(game.command('talk').lines)).not.toContain('abandon dov');
    js[0]!.until = c.clock.now() - 1;
    game.command('wait');
    expect(js[0]!.state).toBe('failed');
    expect(opinion(c, 'actor@900,0,0')).toBe(0);
    expect(failDeeds(c)).toEqual([]);
  });
});
