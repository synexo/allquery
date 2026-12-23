/**
 * Version 48 (issue #253): of the jobs about to run out, the way shown and tapped is to the nearest, the one the
 * warning names. Round 27 warned of four jobs, named Vaenalaesae's as nearest, and tapped the way to Wetelan's, far
 * off the other way, until all four ran out together.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { NEAREST_V } from '../systems/quests.js';
import { realMsFor } from '../engine/clock.js';
import type { Line } from '../engine/systems.js';
import type { QuestRecord } from '../engine/body.js';

type Ctx = import('../engine/game.js').GameContext;
const taps = (ls: Line[]) => ls.flatMap((l) => l.opts ?? []);
const text = (ls: Line[]) => ls.map((l) => l.s).join(' ');

/** Two warned jobs: Aru's far off (running out sooner), Bel's near (running out later). */
function twoJobs(fixedVersion: number) {
  const r = newGame('moss', { fixedVersion });
  play(r.game, ['look', 'hints off']);
  const c = (r.game as unknown as { ctx: Ctx }).ctx;
  const [x, y] = c.pos();
  const room = (dx: number) => { for (let k = dx; Math.abs(k) < Math.abs(dx) + 10; k += Math.sign(dx)) if (c.world.room(x + k, y, 0).exists) return (x + k) + ',' + y + ',0'; throw new Error('no room'); };
  const job = (id: string, name: string, at: string, hours: number): QuestRecord => ({ id, need: 'investigate-lights', actor: 'actor@' + at, actorName: name, home: at, epoch: 0, type: 'investigate', state: 'open', target: at, until: c.clock.now() + realMsFor(hours * 60) });
  const far = job('far', 'Aru Vell', room(-18), 10), near = job('near', 'Bel Orrin', room(6), 20);
  r.game.player.quests = [far, near];
  return { ...r, c };
}

describe('the nearest job about to run out comes first (version 48, issue #253)', () => {
  it('the version gate', () => expect(NEAREST_V).toBe(48));

  it('the warning and the tap name the same job: the nearest', () => {
    const { game } = twoJobs(48);
    expect(text(game.command('wait').lines)).toMatch(/Bel's job lies nearest/);
    const ls = game.command('look').lines;
    expect(taps(ls).join(' | ')).toMatch(/bel's trouble/);
    expect(taps(ls).join(' | ')).not.toMatch(/aru's trouble/);
    expect(text(ls)).not.toMatch(/Aru's trouble lies/);
  });

  it('before version 48 the one running out first was shown, wherever it lay', () => {
    const { game } = twoJobs(47);
    expect(text(game.command('wait').lines)).toMatch(/Bel's job lies nearest/);
    const ls = game.command('look').lines;
    expect(text(ls)).toMatch(/Aru's trouble lies/);
    expect(text(ls)).not.toMatch(/Bel's trouble lies/);
  });
});
