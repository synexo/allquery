/**
 * Version 44 (round 17 playtest issues, area destinies): the court a power destiny seeks is one court, named with its
 * town and walked to with `travel to`, kept until reached and given up when the way never gets shorter; renown counts
 * one step for each kind of deed sung of and tells each with its song; steps are told on the turn they are reached.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { COURT_V, COURT_GAIN_V, SUNG_V, ART_V, COURT_TRIES, HAND_LEVEL_39, stepsFor, sungDeeds, sungActs, type DestinyState } from '../systems/destiny.js';
import { skillLevel } from '../engine/body.js';
import { journalAdd } from '../engine/life.js';
import { recordDeed, deedsOf, rumourAt } from '../engine/rumours.js';
import { needOf } from '../systems/quests.js';
import { songAt } from '../systems/legends.js';
import type { Actor } from '../engine/world.js';
import { realMsFor } from '../engine/clock.js';
import { heartOf } from '../systems/lore.js';
import { courtHere } from '../systems/throne.js';
import { honourOf } from '../systems/honours.js';
import type { GameContext } from '../engine/game.js';
import type { Realm } from '../engine/society.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;
const opts = (r: { lines: { opts?: string[] }[] }) => r.lines.flatMap((l) => l.opts ?? []);
const text = (r: { lines: { s?: string }[] }) => r.lines.map((l) => l.s ?? '').join('\n');
const day = () => realMsFor(24 * 60);
type Me = { court?: { realm: string; name: string; x: number; y: number }; courtsTried?: Record<string, number>; destiny?: DestinyState };

/** A game at v44 in a realm with honours, standing a little way off its court (in the same realm), ready for a first rank. */
function nearCourt() {
  for (let s = 0; s < 40; s++) {
    // the version 44 court as it was: from version 49 a court is sought only while it would see you (tests/court49.test.ts)
    const r = newGame('court42-' + s, { fixedVersion: COURT_GAIN_V - 1 });
    play(r.game, ['look']);
    const g = r.game, c = ctx(g), [sx, sy] = c.world.start(), R = c.world.society.realmOf(...c.world.regionCoords(sx, sy)) as Realm;
    const H = honourOf(c, R);
    if (!H || R.v < 5) continue;
    const [hx, hy] = heartOf(c, ...R.seat);
    for (const [dx, dy] of [[10, 0], [-10, 0], [0, 10], [0, -10], [8, 8], [-8, -8]] as const) {
      const x = hx + dx, y = hy + dy;
      if (!c.world.room(x, y, 0).exists || c.world.society.realmOf(...c.world.regionCoords(x, y)).id !== R.id) continue;
      g.player.pos = [x, y, 0]; g.player.seen[x + ',' + y + ',0'] = 1;
      if (courtHere(c)) continue;
      return { g, c, R, clock: r.clock };
    }
  }
  throw new Error('no court to walk to');
}

describe('version 44: destinies you can follow', () => {
  it('gates at 44', () => {
    expect(COURT_V).toBe(44);
    expect(SUNG_V).toBe(44);
    const { game } = newGame('d42');
    play(game, ['look']);
    expect(ctx(game).version).toBeGreaterThanOrEqual(44);
    expect(ctx(game).world.phrases('court.far')[0]).toContain('{realm}');
  });

  it('renown counts one step for each kind of deed sung, one to six, and reads as done when fulfilled', () => {
    const r = stepsFor(44).renown;
    expect(r.steps.map((s) => s.word)).toEqual(['a song of one of your deeds', 'songs of two different deeds', 'songs of three different deeds', 'songs of four different deeds', 'songs of five different deeds', 'songs of six different deeds']);
    expect(r.done).toBe('are sung of for six different deeds');
    // older versions keep theirs
    expect(stepsFor(41).renown.steps.map((s) => s.id)).toEqual(['talked', 'song', 'two', 'three', 'five', 'six']);
  });

  it('a renown step is told on the turn the song starts, with the song, and destiny lists the deeds sung', () => {
    const { game, clock } = newGame('d42-renown', { startInTown: true });
    play(game, ['destiny renown']);
    const c = ctx(game);
    recordDeed(c, 'finish-need', 'Belo');
    clock.advance(day() * 5);
    const r = game.command('wait');
    const step = r.lines.find((l) => /A step toward your destiny \(1 of 6\)/.test(l.s ?? ''));
    expect(step?.s).toMatch(/helped Belo|saved Belo|rescued Belo|Belo/);
    expect(sungDeeds(c).map((d) => d.act)).toEqual(['finish-need']);
    expect(text(game.command('destiny'))).toContain('Songs are sung of how you helped Belo');
  });

  it('a power destiny seeks one court by name, with travel to, and keeps to it', () => {
    const { g, c, R } = nearCourt();
    play(g, ['destiny power']);
    const me = c.player as Me, [hx, hy] = heartOf(c, ...R.seat);
    // as if the court were ready to raise the player (standing and service are the honours tests' business)
    me.court = { realm: R.id, name: R.name, x: hx, y: hy, rank: 0, best: 99, tried: 0 } as Me['court'];
    const cmd = 'travel to the court of ' + R.name.toLowerCase();
    const r = g.command('wait');
    expect(opts(r)).toContain(cmd);
    expect(text(r)).toMatch(new RegExp('The court of ' + R.name + ' can raise you now\\. It (?:sits in [^,]+, |lies )a (?:long|short) walk to the '));
    expect(text(g.command(cmd))).toMatch(/You walk .* (?:and come to|and come at last to|on your way to) the court of/);
    expect(me.court === undefined || (me.court.x === hx && me.court.y === hy)).toBe(true);
  });

  it('gives a court up, and says so, after journeys that bring it no nearer', () => {
    const { g, c, R } = nearCourt();
    play(g, ['destiny power']);
    const me = c.player as Me, [x, y] = g.player.pos!;
    me.court = { realm: R.id, name: R.name, x: x + 3000, y, rank: 0, best: 1, tried: 0 } as Me['court'];
    const cmd = 'travel to the court of ' + R.name.toLowerCase();
    let said = '';
    for (let i = 0; i < COURT_TRIES + 2 && me.court; i++) said += text(g.command(cmd));
    expect(me.court).toBeUndefined();
    expect(me.courtsTried?.[R.id]).toBeDefined();
    expect(said).toContain("The way to the court of " + R.name + " isn't getting any shorter");
  });

  it('nobody who rules is summoned to court', () => {
    const { g, c, R } = nearCourt();
    play(g, ['destiny power']);
    (c.player as Me).court = { realm: R.id, name: R.name, x: 0, y: 0, rank: 0, best: 99, tried: 0 } as Me['court'];
    c.player.rules = R.id as never;
    const o = opts(g.command('look'));
    expect(o.some((x) => x.startsWith('travel to the court'))).toBe(false);
    expect((c.player as Me).court).toBeUndefined();
  });

  it('artistry tells craft as it rises and falls, as N of 6, and the destiny list shows it', () => {
    expect(ART_V).toBe(44);
    const { game } = newGame('d42-art', { startInTown: true });
    play(game, ['destiny artistry', 'wait']);
    const c = ctx(game), lvl = skillLevel(c.registry, c.player, 'craft');
    // enough practice for one level more
    (c.player.skills ??= {}).craft = 4 * (lvl + 1) * (lvl + 1);
    const up = text(game.command('wait'));
    const now = skillLevel(c.registry, c.player, 'craft');
    expect(now).toBeGreaterThan(lvl);
    expect(up).toContain('Your craft rises to ' + now + ' of ' + HAND_LEVEL_39 + " for a master's hand.");
    c.player.skills!.craft = 0;
    expect(text(game.command('wait'))).toMatch(new RegExp('Your craft falls to \\d of ' + HAND_LEVEL_39));
    expect(text(game.command('destiny'))).toMatch(new RegExp('Your craft is \\d of the ' + HAND_LEVEL_39 + " a master's hand needs"));
  });

  it('a square with a work of yours is never offered for another (#110)', () => {
    for (let s = 0; s < 20; s++) {
      const { game, clock } = newGame('d42-sq-' + s, { startInTown: true });
      play(game, ['destiny artistry']);
      const c = ctx(game), [x, y] = game.player.pos!, st = c.world.places.settlementAt(x, y)?.s;
      if (!st?.cells[0]) continue;
      const [sx, sy] = st.cells[0].split(',').map(Number) as [number, number];
      game.player.pos = [sx, sy, 0];
      const name = st.name.toLowerCase();
      expect(text(game.command('compose a mural about ' + st.name))).toMatch(new RegExp('You make a mural about ' + st.name));
      // the next day the square is still yours: it is not offered again
      clock.advance(day());
      for (let i = 0; i < 4; i++) expect(opts(game.command('wait')).some((o) => o.startsWith('compose'))).toBe(false);
      return;
    }
    throw new Error('no town square found');
  });

  it('a finished need is told as what it was, of the one it was done for (#108)', () => {
    const keyOf = (a: Actor) => a.id.slice('actor@'.length);
    const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
    const r = newGame('lantern');
    play(r.game, ['look']);
    const g = r.game, c = ctx(g), [sx, sy] = c.world.start();
    let hit: { a: Actor; who: string; target: string } | null = null;
    for (let d = 0; d < 12 && !hit; d++) {
      for (let x = sx - 30; x <= sx + 30 && !hit; x++) for (let y = sy - 30; y <= sy + 30 && !hit; y++) {
        const a = c.world.room(x, y, 0).actor, n = a?.person ? needOf(c, a) : null;
        if (a && n && n.N.type === 'escort' && !n.met && !n.failed && n.who) hit = { a, who: n.who, target: n.target! };
      }
      if (!hit) r.clock.advance(day());
    }
    expect(hit).toBeTruthy();
    const go = (k: string) => { const [x, y, z] = xyz(k); g.player.pos = [x, y, z]; g.player.seen[k] = 1; };
    go(keyOf(hit!.a));
    play(g, ['talk', 'accept']);
    go(hit!.target);
    play(g, ['wait']);
    const d = deedsOf(c).filter((x) => x.act === 'finish-need').pop()!;
    // the one escorted, not the one who asked; and an escort, not a rescue
    expect(d.what).toBe(hit!.who);
    expect(d.form).toBe('escort');
    const [rx, ry] = c.world.regionCoords(...(d.at.split(',').map(Number) as [number, number]));
    expect(rumourAt(c, d, rx, ry, d.t + realMsFor(24 * 60))?.text).toMatch(new RegExp('saw ' + hit!.who + ' safely'));
    r.clock.advance(day() * 5);
    expect(songAt(c, d, rx, ry)?.text).toMatch(new RegExp('saw ' + hit!.who + ' safely'));
    // older games keep the old telling
    const o = newGame('lantern-old', { fixedVersion: 41 });
    play(o.game, ['look']);
    recordDeed(ctx(o.game), 'finish-need', 'Belo', undefined, undefined);
    expect(deedsOf(ctx(o.game)).pop()!.form).toBeUndefined();
  });

  it('renown: a law broken unawares is talked of but not counted, and rescues and watches are kinds of their own (#103)', () => {
    const { game, clock } = newGame('d42-kinds', { startInTown: true });
    play(game, ['destiny renown']);
    const c = ctx(game);
    recordDeed(c, 'break-law', 'the weapon law');
    recordDeed(c, 'finish-need', 'Belo', undefined, 'rescue');
    recordDeed(c, 'finish-need', 'Ama', undefined, 'keep-watch');
    recordDeed(c, 'finish-need', 'Ivo', undefined, 'rescue');
    clock.advance(day() * 5);
    expect(sungActs(c)).toBe(2);
    expect(text(game.command('destiny'))).toMatch(/rescued Belo and kept watch for Ama/);
  });

  it('wealth: a boat that only crosses water is not the mount, and is not said on every step (#104)', () => {
    const { game } = newGame('d42-boat', { startInTown: true });
    play(game, ['destiny wealth']);
    const c = ctx(game), d = () => (c.player as { destiny?: DestinyState }).destiny!;
    journalAdd(c, 'property', 'Bought a rowboat.');
    play(game, ['wait']);
    expect(d().marks.wealth?.mount).toBeUndefined();
    journalAdd(c, 'property', 'Bought a horse.');
    expect(text(game.command('wait'))).toMatch(/A step toward your destiny \(\d of \d\): a mount or vehicle that carries you over land/);
    expect(d().marks.wealth?.mount).toBeDefined();
    // three steps for its three goals (#114); older games keep four
    expect(stepsFor(44).wealth.steps.map((x) => x.id)).toEqual(['mount', 'home', 'rich']);
    expect(stepsFor(41).wealth.steps.map((x) => x.id)).toEqual(['hundred', 'mount', 'home', 'rich']);
  });

  it('a boat dragged over land is said on a full look only (#104)', () => {
    const { game } = newGame('d42-drag', { startInTown: true });
    play(game, ['look']);
    const c = ctx(game);
    c.record({ op: 'spawn', id: 'test:rowboat:1', kind: 'rowboat', at: c.key(), v: c.version, source: 'faucet:test' });
    expect(text(game.command('ride rowboat'))).toContain('You climb aboard');
    const ex = c.world.exits(...game.player.pos!), dir = (['n', 's', 'e', 'w'] as const).find((d) => ex[d]?.to && !ex[d]!.blocked)!;
    const w = { n: 'north', s: 'south', e: 'east', w: 'west' }[dir];
    expect(text(game.command('go ' + w))).not.toContain('You are riding');
    expect(text(game.command('look'))).toContain('You are riding your');
  });
});
