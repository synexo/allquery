/**
 * Version 28: fewer turns spent only stepping, and company on the road. On foot, travel to a place you know (or the
 * one the game is showing the way to) walks several steps in one go and stops when something is worth stopping for;
 * someone walking with you is drawn beside you, named in the picture's words and carries a light at night; and a
 * plural names things the room lists in a group ("examine boulders").
 */
import { describe, expect, it } from 'vitest';
import { coreRegistry, newGame, play } from './lib/helpers.js';
import { FOLLOW_V, WALK_V } from '../engine/game.js';
import { WALK_STEPS } from '../systems/transport.js';

type G = ReturnType<typeof newGame>['game'];
const ctxOf = (g: G) => g.ctx as unknown as {
  pos(): [number, number, number]; player: { seen: Record<string, number>; quests?: unknown[] };
  world: { places: { near(x: number, y: number, r: number): { type: string; name: string; x: number; y: number; d: number }[] }; room(x: number, y: number, z: number): { exists: boolean; settlement?: unknown } };
  lightHere(own?: boolean): string;
  resolve(words: string[], pool: unknown[]): { list?: { o: { name: string } }[]; err?: string };
};
const withEscort = (g: G) => { (ctxOf(g).player.quests ??= []).push({ id: 'q:test', state: 'open', following: true, who: 'Fenra', type: 'lost-person', actorName: 'Ola Brisk', home: ctxOf(g).pos().join(','), need: 'lost-person' }); };

describe('walking in one go (version 28)', () => {
  it('travel to a place you know walks toward it and stops by the limit', () => {
    let walked = false;
    for (let s = 0; s < 20 && !walked; s++) {
      // version 31 walks further (tests/round31.test.ts); this is the version 28 to 30 limit
      const { game } = newGame('walk-' + s, { fixedVersion: 30 });
      play(game, ['look']);
      const c = ctxOf(game), [x, y] = c.pos();
      const town = c.world.places.near(x, y, 1).find((e) => e.type === 'settlement' && e.d > WALK_STEPS && e.d <= 20 && c.world.room(e.x, e.y, 0).exists);
      if (!town) continue;
      c.player.seen[town.x + ',' + town.y + ',0'] = 1;
      const before = Math.abs(town.x - x) + Math.abs(town.y - y);
      const out = play(game, ['travel to ' + town.name.toLowerCase()]).join('\n');
      if (!/^You walk /m.test(out)) continue;
      const [nx, ny] = c.pos();
      expect(Math.abs(town.x - nx) + Math.abs(town.y - ny)).toBeLessThan(before);
      expect(Math.abs(nx - x) + Math.abs(ny - y)).toBeLessThanOrEqual(WALK_STEPS);
      walked = true;
    }
    expect(walked).toBe(true);
  });

  it('older games still go one way at a time', () => {
    const { game } = newGame('walk-0', { fixedVersion: WALK_V - 1 });
    expect(play(game, ['look', 'travel to anywhere']).join('\n')).toMatch(/one way at a time/);
  });
});

describe('company on the road (version 28)', () => {
  it('someone walking with you is drawn and named in the picture\'s words', () => {
    const { game } = newGame('walk-1');
    play(game, ['look']);
    withEscort(game);
    const sc = game.scene() as { art4?: { players?: { id: string }[] } | null };
    expect(sc.art4?.players?.some((p) => p.id === 'follow:Fenra')).toBe(true);
    expect(game.sceneAlt()).toMatch(/Fenra walks beside you\./);
    const old = newGame('walk-1', { fixedVersion: FOLLOW_V - 1 }).game;
    play(old, ['look']); withEscort(old);
    expect((old.scene() as { art4?: { players?: { id: string }[] } | null }).art4?.players?.some((p) => p.id === 'follow:Fenra') ?? false).toBe(false);
  });

  it('they carry a light, so the dark lifts while they are with you', () => {
    let tried = false;
    for (let s = 0; s < 20 && !tried; s++) {
      const { game, clock } = newGame('night-' + s);
      play(game, ['look']);
      const c = ctxOf(game), [x, y, z] = c.pos();
      if (c.world.room(x, y, z).settlement) continue;
      for (let h = 0; h < 30 && c.lightHere() !== 'dark'; h++) clock.advance(5 * 60 * 1000);
      if (c.lightHere() !== 'dark') continue;
      withEscort(game);
      expect(c.lightHere()).not.toBe('dark');
      expect(c.lightHere(true)).toBe('dark');
      expect(play(game, ['look']).join('\n')).toMatch(/Fenra is with you, holding up a lantern/);
      tried = true;
    }
    expect(tried).toBe(true);
  });

  it('a plural names things listed in a group', () => {
    const { game } = newGame('walk-2');
    play(game, ['look']);
    const pool = [{ o: { id: 'b1', name: 'huge boulder', noun: 'boulder' }, where: 'room' }, { o: { id: 'b2', name: 'huge boulder', noun: 'boulder' }, where: 'room' }, { o: { id: 'f', name: 'red fox', noun: 'fox' }, where: 'room' }];
    expect(ctxOf(game).resolve(['boulders'], pool).list?.[0]?.o.name).toBe('huge boulder');
    expect(ctxOf(game).resolve(['foxes'], pool).list?.[0]?.o.name).toBe('red fox');
    const old = newGame('walk-2', { fixedVersion: WALK_V - 1 }).game;
    play(old, ['look']);
    expect(ctxOf(old).resolve(['boulders'], pool).err).toMatch(/You see no boulders/);
  });

  it('the new lines arrive with version 28', () => {
    expect(coreRegistry().get('phrases', 'follow.light')?.since).toBe(FOLLOW_V);
  });
});
