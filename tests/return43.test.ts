/**
 * Version 43 (round 17 playtests, issues 68 and 69): a job's work done leads back to the one who asked. A lair cleared
 * or the thing asked for carried points the way home and offers the hand-over there; what a job waits for is never
 * offered to eat; a thing to carry that was dropped is gone back for, and one gone for good ends the job, saying so.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { DEADLINE_V, needOf, RETURN_V, WARN_DAY, type Need } from '../systems/quests.js';
import { spare } from '../engine/next.js';
import { ensureLife } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import type { Actor } from '../engine/world.js';
import type { Line } from '../engine/systems.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
const goTo = (g: Game, k: string) => { const [x, y, z] = xyz(k); g.player.pos = [x, y, z]; g.player.seen[k] = 1; };
const lines = (g: Game, cmd: string): Line[] => g.command(cmd).lines;
const text = (ls: Line[]) => ls.map((l) => l.s).join(' ');
const taps = (ls: Line[]) => ls.flatMap((l) => l.opts ?? []);

/** A person near the start with an open need of this type, trying a few world days. */
function find(seed: string, type: string, fixedVersion?: number) {
  const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look']);
  const c = ctxOf(r.game), [sx, sy] = c.world.start();
  for (let d = 0; d < 14; d++) {
    for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
      const a = c.world.room(x, y, 0).actor;
      const n = a?.person ? needOf(c, a) : null;
      if (a && n && n.N.type === type && !n.met && !n.failed && c.clock.now() < n.ends) return { ...r, c, a, n: n as Need };
    }
    r.clock.advance(realMsFor(24 * 60));
  }
  throw new Error('no ' + type + ' need near the start of ' + seed);
}
/** A room a few steps from home, on the surface, that isn't home. */
function away(c: Ctx, home: string): string {
  const [x, y] = xyz(home);
  for (let d = 3; d < 8; d++) for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d]] as const) {
    if (c.world.room(x + dx, y + dy, 0).exists) return (x + dx) + ',' + (y + dy) + ',0';
  }
  throw new Error('nowhere near ' + home);
}

describe('version 43: back to the one who asked', () => {
  it('gates at 43', () => expect(RETURN_V).toBe(43));

  it('a stolen thing in the pack leads home, is offered to give there, and is never offered to eat', () => {
    for (const v of [RETURN_V, RETURN_V - 1]) {
      const { game, c, a, n } = find('moss', 'recover', v === RETURN_V ? undefined : v);
      goTo(game, keyOf(a));
      play(game, ['talk', 'accept']);
      const q = game.player.quests!.find((x) => x.type === 'recover')!;
      ensureLife(c).hp = 9999;
      goTo(game, n.target!);
      c.transfer(q.item!, n.target!, c.invKey);
      const it = c.world.object(q.item!)!;
      expect(spare(c, it)).toBe(v < RETURN_V);
      goTo(game, away(c, keyOf(a)));
      const log = text(lines(game, 'quests'));
      const look = lines(game, 'look');
      const first = a.name.split(/[ ,]/)[0]!;
      if (v >= RETURN_V) {
        expect(log).toContain('You have the ' + it.name);
        expect(text(look)).toContain(first + '\'s home');
        expect(text(look)).not.toContain(first + '\'s trouble');
      }
      goTo(game, keyOf(a));
      const home = lines(game, 'look');
      const give = taps(home).find((t) => t.startsWith('give '));
      if (v >= RETURN_V) {
        expect(give).toBe('give ' + it.noun + ' to ' + first.toLowerCase());
        expect(text(lines(game, give!))).toMatch(/paid/);
        expect(q.state).toBe('done');
      } else expect(give).toBeUndefined();
    }
  });

  it('a lair cleared leads home, and there the tap is to tell them', () => {
    // (pinned at 46: from 47 a region's cast changes who has which need, and this seed's cull moved)
    const { game, c, a } = find('lantern', 'cull', 46);
    goTo(game, keyOf(a));
    play(game, ['talk', 'accept']);
    const q = game.player.quests!.find((x) => x.type === 'cull')!;
    q.progress = 1;
    goTo(game, away(c, keyOf(a)));
    const first = a.name.split(/[ ,]/)[0]!;
    const look = lines(game, 'look');
    expect(text(look)).toContain(first + '\'s home');
    expect(taps(look).some((t) => t.includes(first.toLowerCase() + '\'s home') || /^go /.test(t))).toBe(true);
    goTo(game, keyOf(a));
    const home = lines(game, 'look');
    expect(taps(home)).toContain('talk to ' + first.toLowerCase());
    expect(text(lines(game, 'talk to ' + first.toLowerCase()))).toMatch(/paid/);
    expect(q.state).toBe('done');
  });

  it('a letter dropped is gone back for; a letter gone for good ends the job and says so', () => {
    const { game, c, a } = find('lantern', 'deliver');
    goTo(game, keyOf(a));
    play(game, ['talk', 'accept']);
    const q = game.player.quests!.find((x) => x.type === 'deliver')!;
    const there = away(c, keyOf(a));
    goTo(game, there);
    c.transfer(q.item!, c.invKey, there);
    goTo(game, away(c, there));
    const first = a.name.split(/[ ,]/)[0]!;
    expect(text(lines(game, 'look'))).toMatch(/letter, which you dropped, lies/);
    c.transfer(q.item!, there, c.invKey);
    const to = q.targetName!.split('|')[0]!;
    expect(text(lines(game, 'look'))).toContain('On your way: ' + to + ' is ');
    c.transfer(q.item!, c.invKey, there);
    expect(text(lines(game, 'quests'))).toMatch(/You dropped/);
    c.transfer(q.item!, there, 'decay');
    const out = text(lines(game, 'wait'));
    expect(out).toContain('is gone, and with it the job for ' + first);
    expect(q.state).toBe('failed');
  });
});

describe('version 44: deadlines', () => {
  it('gates at 44', () => expect(DEADLINE_V).toBe(44));

  it('a day before a job runs out, it is warned in plain words, with where it lies and its way shown', () => {
    const { game, c, a, clock } = find('lantern', 'deliver');
    goTo(game, keyOf(a));
    play(game, ['talk', 'accept']);
    const q = game.player.quests!.find((x) => x.type === 'deliver')!;
    expect(text(lines(game, 'quests'))).toMatch(/Time left: about (\d+ days|a day|\d+ hours)\./);
    clock.advance(q.until - c.clock.now() - realMsFor(WARN_DAY - 30));
    const out = lines(game, 'wait');
    const first = a.name.split(/[ ,]/)[0]!;
    expect(text(out)).toMatch(new RegExp(first + ' needs your help with .+ within about (a day|\\d+ hours)\\. It lies '));
    expect(text(out)).not.toMatch(/won't wait|'s a /);
    expect(q.warned).toBe(true);
  });

  it('several jobs running out at once are warned in one line', () => {
    const { game, c, a } = find('lantern', 'deliver');
    goTo(game, keyOf(a));
    play(game, ['talk', 'accept']);
    const q = game.player.quests!.find((x) => x.type === 'deliver')!;
    const twin = { ...q, id: q.id + ':twin', actorName: 'Someone Else', until: q.until };
    game.player.quests!.push(twin);
    q.until = twin.until = c.clock.now() + realMsFor(WARN_DAY - 60);
    const s = text(lines(game, 'wait'));
    expect(s).toContain(a.name.split(/[ ,]/)[0]! + ' and Someone need your help within');
    expect(s.match(/need your help/g)?.length).toBe(1);
  });
});
