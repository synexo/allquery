/**
 * Version 49 (round 28, #319, step 3): jobs that fit the time. Someone asking for help says how long the job has left,
 * and a job that would run out before its place could be reached and its asker come back to is not offered as a tap.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { FIT_JOB_V, ROOM_MINUTES, jobFits, needOf, questId } from '../systems/quests.js';
import { realMsFor } from '../engine/clock.js';
import type { Actor } from '../engine/world.js';
import type { Line } from '../engine/systems.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const ctxOfNew = (r: ReturnType<typeof newGame>) => ({ ...r, c: ctxOf(r.game) });
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
const taps = (ls: Line[]) => ls.flatMap((l) => l.opts ?? []);
const said = (ls: Line[]) => ls.map((l) => l.s).join(' ');

/** Someone near the start with an open need whose place lies away from their home, the player standing with them. */
function asker(seed: string, fixedVersion?: number) {
  const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look', 'hints off']);
  const c = ctxOf(r.game), [sx, sy] = c.world.start();
  for (let d = 0; d < 14; d++) {
    for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
      const a = c.world.room(x, y, 0).actor;
      const n = a?.person ? needOf(c, a) : null;
      if (a && n && !n.met && !n.failed && n.target && n.target !== keyOf(a) && c.clock.now() < n.ends && jobFits(c, n).minutes > 0) {
        const [hx, hy, hz] = xyz(keyOf(a));
        r.game.player.pos = [hx, hy, hz]; r.game.player.seen[keyOf(a)] = 1;
        if (needOf(c, c.actorHere())?.N.id === n.N.id && jobFits(c, n).fits) return { ...r, c, a, n };
      }
    }
    r.clock.advance(realMsFor(24 * 60));
  }
  throw new Error('no need with a place near the start of ' + seed);
}

describe('version 49: jobs that fit the time', () => {
  it('gates at 49', () => { expect(FIT_JOB_V).toBe(49); expect(ROOM_MINUTES).toBeGreaterThan(0); });

  it('says how long a job has left, and offers it', () => {
    const { game, a } = asker('fitjob49');
    const out = game.command('talk to ' + a.name.split(/[ ,]/)[0]!.toLowerCase()).lines;
    expect(said(out)).toMatch(/It has to be done within (?:about|less than) [^.]*\./);
    expect(said(out)).not.toMatch(/too little time/);
    expect(taps(out)).toContain('accept');
  });

  it('does not offer a job that would run out before its place and back', () => {
    const { game, clock, c } = ctxOfNew(newGame('fitjob49-late'));
    play(game, ['look', 'hints off']);
    // people near the start whose needs lie away from home: wait, standing with one, until a need of theirs has less time
    // left than the trip there and back
    const [sx, sy] = c.world.start(), folk: Actor[] = [];
    for (let x = sx - 24; x <= sx + 24; x++) for (let y = sy - 24; y <= sy + 24; y++) { const a = c.world.room(x, y, 0).actor; if (a?.person) folk.push(a); }
    const at = (a: Actor) => { const [x, y, z] = xyz(keyOf(a)); game.player.pos = [x, y, z]; game.player.seen[keyOf(a)] = 1; };
    let found: { a: Actor; m: NonNullable<ReturnType<typeof needOf>> } | undefined;
    for (let i = 0; i < 4000 && !found; i++) {
      for (const a of folk) {
        const m = needOf(c, a);
        if (!m || m.met || m.failed || !m.target || c.clock.now() >= m.ends) continue;
        at(a);
        if (!jobFits(c, m).fits && c.actorHere()?.id === a.id) { found = { a, m }; break; }
      }
      if (!found) clock.advance(realMsFor(20));
    }
    expect(found).toBeDefined();
    const { a, m } = found!;
    const out = game.command('talk to ' + a.name.split(/[ ,]/)[0]!.toLowerCase()).lines;
    // (from version 50 a job with time for the way but none to spare is not offered either: tests/tight50.test.ts)
    expect(said(out)).toMatch(/too little time to get there and back|no time to spare/);
    expect(said(out)).not.toMatch(/Type accept/);
    expect(taps(out)).not.toContain('accept');
    // typed, it can still be taken on
    game.command('accept');
    expect((c.player.quests ?? []).some((q) => q.id === questId(m!))).toBe(true);
  });

  it('leaves a game before 49 as it was', () => {
    const { game, a } = asker('fitjob49', 48);
    const out = game.command('talk to ' + a.name.split(/[ ,]/)[0]!.toLowerCase()).lines;
    expect(said(out)).not.toMatch(/It has to be done within/);
  });
});
