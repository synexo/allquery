/**
 * Version 47 (issue #213): a way to earn here and now (a day's work going, someone in town hiring, someone near with a
 * job) is offered before anything to look at or a sight to walk to.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { EARN_V, earnHooks, offerNext } from '../engine/next.js';
import { whereabouts } from '../engine/schedule.js';
import { worldDay } from '../engine/calendar.js';
import type { GameContext } from '../engine/game.js';
import type { Line } from '../engine/systems.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
type Job = { id: string; people: string[] };

/** A game standing beside someone who hires by the day and is at work now. */
function atWork(fixedVersion?: number): GameContext {
  for (const seed of ['earn-1', 'earn-2', 'moss', 'lantern', 'copper']) {
    const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
    play(game, ['look']);
    const c = ctx(game), [x0, y0] = c.pos(), jobs = c.registry.all<Job & import('../engine/packs.js').Entry>('jobs');
    for (let dx = -12; dx <= 12; dx++) for (let dy = -12; dy <= 12; dy++) {
      const a = c.world.room(x0 + dx, y0 + dy, 0).actor;
      if (!a?.person || !jobs.some((j) => j.people.includes(a.person!)) || whereabouts(c.registry, a.person, c.phase()) !== 'work') continue;
      c.player.pos = [x0 + dx, y0 + dy, 0];
      (c.player.talked ??= []).push(a.id);
      // (status and prayer looked at already: what comes before earning in the order of offers)
      (c.player.tally ??= {})['offered-status'] = 1;
      c.player.recent = ['status', 'pray'];
      return c;
    }
  }
  throw new Error('nobody at work found');
}
const taps = (out: Line[]) => out.flatMap((l) => l.opts ?? []);

describe('version 47: earning before sights', () => {
  it('gates at 47, with hooks and words', () => {
    expect(EARN_V).toBe(47);
    expect(earnHooks.length).toBeGreaterThanOrEqual(4);
    const c = atWork();
    for (const id of ['next.work', 'next.work.town', 'next.job']) expect(c.world.phrases(id).length, id).toBeGreaterThan(0);
  });

  it('beside someone hiring now, not worked today, the offer is a day\'s work', () => {
    const c = atWork();
    c.player.turn = 400;
    const out: Line[] = [];
    offerNext(c, null, out);
    expect(taps(out)).toContain('work');
  });

  it('in the opening hour, what is here comes first', () => {
    const c = atWork();
    c.player.turn = 20;
    const out: Line[] = [];
    offerNext(c, null, out);
    expect(taps(out)).not.toContain('work');
  });

  it('once worked today, work is not offered again', () => {
    const c = atWork();
    c.player.turn = 400;
    c.player.workedOn = worldDay(c.clock.now());
    const out: Line[] = [];
    offerNext(c, null, out);
    expect(taps(out)).not.toContain('work');
  });
});
