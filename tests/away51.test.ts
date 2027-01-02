/**
 * Round 34, game fix 6 (generator v51): sessions for real people. A break of AWAY_MIN world minutes or more between two
 * acting turns is a return: the jobs held keep their time (never running out over the break), and the turn ends with a
 * short card of what happened while away and one tap. A run with no break, or a clock that jumps every turn, never shows it.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { needOf } from '../systems/quests.js';
import { AWAY_CARD_V, AWAY_MIN, CARD_LINES, HOLD_MAX } from '../systems/away.js';
import { realMsFor } from '../engine/clock.js';
import type { Actor } from '../engine/world.js';
import type { Line } from '../engine/systems.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
const goTo = (g: Game, k: string) => { const [x, y, z] = xyz(k); g.player.pos = [x, y, z]; g.player.seen[k] = 1; };
const text = (ls: Line[]) => ls.map((l) => l.s).join('\n');
const away = (c: Ctx) => (c.player as { away?: { cards?: number; last?: number } }).away;
const STEP = realMsFor(5);

/** A game at v51 with a job taken on the usual way (talk, accept), played with a clock that moves a little each turn. */
function withJob(seed: string) {
  const r = newGame(seed);
  const c = ctxOf(r.game);
  const tick = (cmds: string[]) => cmds.map((x) => { r.clock.advance(STEP); return r.game.command(x).lines; });
  tick(['look', 'hints off', 'wait']);
  const [sx, sy] = c.world.start();
  for (let d = 0; d < 10; d++) {
    for (let x = sx - 25; x <= sx + 25; x++) for (let y = sy - 25; y <= sy + 25; y++) {
      const a = c.world.room(x, y, 0).actor, n = a?.person ? needOf(c, a) : null;
      if (!a || !n || n.met || n.failed || c.clock.now() >= n.ends) continue;
      goTo(r.game, keyOf(a));
      tick(['talk', 'accept']);
      const q = (c.player.quests ?? []).find((j) => j.actor === a.id && j.state === 'open');
      if (q) { tick(['wait', 'wait']); return { ...r, c, a, q, tick }; }
    }
    r.clock.advance(realMsFor(24 * 60));
    tick(['wait']);
  }
  throw new Error('no job to take on near the start of ' + seed);
}

describe('a return from a break (version 51)', () => {
  it('shows a short card, the job held waits for the player, and the card ends on one tap', () => {
    const { game, clock, c, q, tick } = withJob('away-card');
    expect(c.version).toBeGreaterThanOrEqual(AWAY_CARD_V);
    const left = q.until - c.clock.now();
    // half a real day on the bus: about fifteen world days
    clock.advance(realMsFor(15 * 1440));
    const ls = game.command('wait').lines;
    const card = ls.slice(ls.findIndex((l) => /^While you were away/.test(l.s)));
    console.log('--- sample card ---\n' + text(card));
    expect(card.length).toBeGreaterThan(1);
    const own = card.filter((l) => l.t === 'event' || (l.t === 'suggest' && /^To pick up/.test(l.s)));
    expect(own.length).toBeLessThanOrEqual(CARD_LINES);
    expect(text(card)).toMatch(/waited for you/);
    expect(text(ls)).not.toMatch(/Too late/);
    expect(q.state).toBe('open');
    const now = q.until - c.clock.now();
    expect(now).toBeGreaterThan(0);
    expect(now).toBeLessThanOrEqual(Math.max(left, realMsFor(HOLD_MAX)));
    // the need it was taken for is still the one read
    expect((q as { ends?: number }).ends).toBeLessThan(c.clock.now());
    const tap = card.find((l) => l.t === 'suggest' && /^To pick up/.test(l.s));
    if (tap) expect(tap.opts?.length).toBeGreaterThan(0);
    // shown once: the next turn has no card
    tick(['wait']);
    expect(text(tick(['wait'])[0]!)).not.toMatch(/While you were away/);
    expect(away(c)?.cards).toBe(1);
  }, 120_000);

  it('a job with less than AWAY_MIN left when the player went still has that time when they come back', () => {
    const { game, clock, c, q } = withJob('away-close');
    q.until = c.clock.now() + realMsFor(60);
    clock.advance(realMsFor(10 * 60));
    const out = text(game.command('wait').lines);
    expect(out).not.toMatch(/Too late/);
    expect(q.state).toBe('open');
    expect(q.until - c.clock.now()).toBe(realMsFor(60));
    expect(out).toMatch(/less than an hour left|about an hour left/);
  }, 120_000);

  it('a gap under AWAY_MIN is ordinary play: no card, and deadlines run as before', () => {
    const { game, clock, c, q } = withJob('away-short');
    const until = q.until;
    clock.advance(realMsFor(AWAY_MIN - 10));
    expect(text(game.command('wait').lines)).not.toMatch(/While you were away/);
    expect(q.until).toBe(until);
  }, 120_000);

  it('a clock that never moves between turns and then leaps (as tests do) is no break', () => {
    const { game, clock } = newGame('away-leap');
    const c = ctxOf(game);
    play(game, ['look', 'wait', 'wait', 'wait']);
    clock.advance(realMsFor(5 * 1440));
    expect(text(game.command('wait').lines)).not.toMatch(/While you were away/);
    expect(away(c)?.cards).toBeUndefined();
  });

  it('a clock that jumps every turn (an economy sim) shows the card at most twice, then never', () => {
    const { game, clock } = newGame('away-jumps');
    const c = ctxOf(game);
    play(game, ['look']);
    clock.advance(STEP); play(game, ['wait']);
    clock.advance(STEP); play(game, ['wait']);
    let cards = 0;
    for (let i = 0; i < 8; i++) { clock.advance(realMsFor(AWAY_MIN * 2)); if (/While you were away/.test(text(game.command('wait').lines))) cards++; }
    expect(cards).toBeLessThanOrEqual(2);
  });

  it('an older game is as it was', () => {
    const { game, clock } = newGame('away-old', { fixedVersion: 50 });
    const c = ctxOf(game);
    for (const x of ['look', 'wait', 'wait']) { clock.advance(STEP); game.command(x); }
    clock.advance(realMsFor(3 * 1440));
    expect(text(game.command('wait').lines)).not.toMatch(/While you were away/);
    expect(away(c)).toBeUndefined();
  });

  it('a tapper\'s run of a few hundred turns at ten world minutes a turn never shows the card', () => {
    const { game, clock } = newGame('away-tapper', { startInTown: true });
    const c = ctxOf(game);
    let cmd = 'look';
    for (let i = 0; i < 300; i++) {
      clock.advance(realMsFor(10));
      const ls = game.command(cmd).lines;
      expect(text(ls)).not.toMatch(/While you were away/);
      const opts = [...ls].reverse().find((l) => l.opts?.length)?.opts;
      cmd = opts?.[0] ?? 'wait';
    }
    expect(away(c)?.cards).toBeUndefined();
    // (the last acting turn: a timeless one at the end, like wares, leaves it a turn behind)
    expect(c.clock.now() - (away(c)?.last ?? 0)).toBeLessThanOrEqual(realMsFor(10));
  }, 300_000);
});
