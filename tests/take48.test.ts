/**
 * Version 48 (issue #252): the thing a job needs, lying in the room (a stolen heirloom at an empty lair), is offered to
 * take first. Round 27 lost two heirloom jobs to `wait` and `read` beside the stolen photographs.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { TAKE_V } from '../systems/quests.js';
import type { Line } from '../engine/systems.js';
import type { QuestRecord } from '../engine/body.js';

type Ctx = import('../engine/game.js').GameContext;
const taps = (ls: Line[]) => ls.flatMap((l) => l.opts ?? []);

function withJob(fixedVersion: number, here = true) {
  const r = newGame('moss', { fixedVersion });
  play(r.game, ['look', 'hints off']);
  const c = (r.game as unknown as { ctx: Ctx }).ctx;
  const [x, y, z] = c.pos();
  const at = here ? c.key() : (x + 1) + ',' + y + ',' + z;
  c.record({ op: 'spawn', id: 'lost:test', kind: 'old photograph', at, v: c.version, source: 'quest' });
  const q: QuestRecord = { id: 'test', need: 'recover-heirloom', actor: 'actor@0,0,0', actorName: 'Ada Vell', home: '0,0,0', epoch: 0, type: 'recover', state: 'open', target: at, item: 'lost:test', progress: 0, until: c.clock.now() + 1e12 };
  r.game.player.quests = [q];
  return { ...r, c };
}

describe('the thing a job needs is taken first (version 48, issue #252)', () => {
  it('the version gate', () => expect(TAKE_V).toBe(48));

  it('lying here, taking it is the offer, and the tap takes it', () => {
    const { game, c } = withJob(48);
    const ls = game.command('look').lines;
    expect(ls.map((l) => l.s).join(' ')).toMatch(/the one Ada wants back, lies here/);
    const t = taps(ls)[0]!;
    expect(t).toMatch(/^take /);
    play(game, [t]);
    expect(c.inventory().some((o) => o.id === 'lost:test')).toBe(true);
    // carried now, it is no longer offered
    expect(game.command('look').lines.map((l) => l.s).join(' ')).not.toMatch(/wants back, lies here/);
  });

  it('lying somewhere else, nothing is said here', () => {
    const { game } = withJob(48, false);
    expect(game.command('look').lines.map((l) => l.s).join(' ')).not.toMatch(/wants back, lies here/);
  });

  it('before version 48 nothing changes', () => {
    const { game } = withJob(47);
    expect(game.command('look').lines.map((l) => l.s).join(' ')).not.toMatch(/wants back, lies here/);
  });
});
