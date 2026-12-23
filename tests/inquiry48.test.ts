/**
 * Version 48 (issue #221): something a job asks you to look into is a situation with ways in. Coming to the place shows
 * a scene and the choice: watch from cover (`wait`), go closer (`investigate`: what is found is paid for, but you may be
 * seen), or leave having glimpsed it. Each is told by its own deed form and thanked differently. Round 27: "look into"
 * meant arriving, so the songs were about nothing.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { INQUIRY_PAY, INQUIRY_V, inquiryOf } from '../systems/quests.js';
import { deedsOf } from '../engine/rumours.js';
import { realMsFor } from '../engine/clock.js';
import type { Line } from '../engine/systems.js';
import type { QuestRecord } from '../engine/body.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
const goTo = (g: Game, k: string) => { const [x, y, z] = xyz(k); g.player.pos = [x, y, z]; g.player.seen[k] = 1; };
const text = (ls: Line[]) => ls.map((l) => l.s).join(' ');
const taps = (ls: Line[]) => ls.flatMap((l) => l.opts ?? []);

/** A job to look into lights at a room near the start, for the first person found near it. */
function setUp(fixedVersion?: number, id = 'look0') {
  const r = newGame('moss', fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look', 'hints off']);
  const c = ctxOf(r.game), [sx, sy] = c.world.start();
  let home = '', at = '';
  for (let d = 1; d < 30 && !(home && at); d++) for (let x = sx - d; x <= sx + d; x++) {
    const rm = c.world.room(x, sy + d, 0);
    if (!home && rm.actor?.person) home = x + ',' + (sy + d) + ',0';
    else if (!at && rm.exists && !rm.actor && !rm.settlement) at = x + ',' + (sy + d) + ',0';
  }
  const a = c.world.room(...xyz(home)).actor!;
  const q: QuestRecord = { id, need: 'investigate-lights', actor: a.id, actorName: a.name, home, epoch: 0, type: 'investigate', state: 'open', target: at, targetName: 'the old stones', until: c.clock.now() + realMsFor(3 * 24 * 60), progress: 0 };
  r.game.player.quests = [q];
  return { ...r, c, q, home, at };
}

describe('version 48: looking into something is a situation', () => {
  it('gates at 48', () => expect(INQUIRY_V).toBe(48));

  it('coming to the place shows a scene and the ways in, and does not finish the job by itself', () => {
    const { game, q, at } = setUp();
    goTo(game, at);
    const ls = game.command('wait').lines;
    expect(text(ls)).toMatch(/or go back now with what little you have seen/);
    expect(taps(ls).sort()).toEqual(['investigate', 'wait']);
    expect(q.progress).toBe(0);
  });

  it('a watch kept shows what it is, and the one who asked is glad of the whole story', () => {
    const { game, c, q, at, home } = setUp();
    goTo(game, at);
    game.command('wait');
    const ls = game.command('wait').lines;
    expect(text(ls)).toContain('In time it shows itself: ' + inquiryOf(c, q).truth);
    expect([q.progress, q.how]).toEqual([1, 'watched']);
    goTo(game, home);
    expect(text(game.command('talk').lines)).toContain('You watched it through?');
    expect(deedsOf(c).filter((d) => d.act === 'finish-need').map((d) => d.form)).toEqual(['look-watched']);
  });

  it('going closer is a risk: some are seen, the rest find something that is paid for', () => {
    const hows = new Set<string>();
    for (let k = 0; k < 12; k++) {
      const { game, q, at } = setUp(undefined, 'look' + k);
      goTo(game, at);
      game.command('wait');
      game.command('investigate');
      hows.add(q.how!);
    }
    expect([...hows].sort()).toEqual(['closer', 'seen']);
    let paid = false;
    for (let k = 0; k < 12 && !paid; k++) {
      const { game, c, q, at, home } = setUp(undefined, 'look' + k);
      goTo(game, at);
      game.command('wait');
      const ls = game.command('investigate').lines;
      if (q.how !== 'closer') continue;
      expect(text(ls)).toContain('Close up you find more: ' + inquiryOf(c, q).clue);
      goTo(game, home);
      expect(text(game.command('talk').lines)).toMatch(new RegExp('you are paid ' + INQUIRY_PAY + ' [A-Za-z ]+ more'));
      paid = true;
    }
    expect(paid).toBe(true);
  });

  it('leaving without either is a glimpse, told as one', () => {
    const { game, c, q, at, home } = setUp();
    goTo(game, at);
    game.command('wait');
    goTo(game, home);
    expect(text(game.command('wait').lines)).toMatch(/having seen only a little of it/);
    expect([q.progress, q.how]).toEqual([1, 'glimpse']);
    game.command('talk');
    expect(deedsOf(c).filter((d) => d.act === 'finish-need').map((d) => d.form)).toEqual(['look-glimpse']);
  });

  it('before 48, arriving was looking into it', () => {
    const { game, q, at } = setUp(INQUIRY_V - 1);
    goTo(game, at);
    game.command('wait');
    expect(q.progress).toBe(1);
    expect(q.how).toBeUndefined();
  });
});
