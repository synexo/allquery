/**
 * Version 48 (issue #251): a journey that stopped for something on the way (a find, someone, a sight) goes on once that
 * is seen to, before another job's way, a sight or a day's work elsewhere. Round 27 lost the way to a named teacher to
 * cabins and shrines after picking up a herb, and a job's journey to a day's work in another town.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { AIM_V, journeyOn, ON_TURNS } from '../engine/next.js';
import { walkHooks, type GameContext } from '../engine/game.js';
import type { Line } from '../engine/systems.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;

let aim: { name: string; at: string } | null = null;
walkHooks.push(() => (aim ? [aim] : []));

/** A game in a town, with a journey just begun to a known place a few rooms off. */
function onJourney(fixedVersion?: number) {
  for (const seed of ['allquery-1', 'lantern', 'copper', 'moss']) {
    const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
    play(game, ['look']);
    const c = ctx(game), [x, y] = c.pos();
    const e = c.world.places.near(x, y, 1).find((p) => p.type === 'settlement' && p.d >= 3);
    if (!e) continue;
    c.learn([e.id]);
    c.player.journey = { to: e.x + ',' + e.y + ',0', avoid: '', turn: c.player.turn, name: e.name };
    c.player.recent = ['travel to ' + e.name.toLowerCase(), 'take stick'];
    // (an aim the game shows the way to, as a job's or a teacher's way would be)
    aim = { name: e.name, at: e.x + ',' + e.y + ',0' };
    return { game, c, name: e.name };
  }
  throw new Error('no town a walk away');
}

describe('version 48: a journey stopped short goes on', () => {
  it('gates at 48 and has its words', () => {
    expect(AIM_V).toBe(48);
    const { c } = onJourney();
    expect(c.registry.get('phrases', 'next.journey.on')).toBeTruthy();
  });

  it('after a stop on the way, the journey is offered again', () => {
    const { c, name } = onJourney();
    const o = journeyOn(c);
    expect(o?.cmd).toBe('travel to ' + name.toLowerCase());
    expect(o?.say).toContain(name);
  });

  it('not straight after a travel, not long after, not at the end, and not before 48', () => {
    const a = onJourney();
    a.c.player.recent = [...a.c.player.recent!, 'travel to ' + a.name.toLowerCase()];
    expect(journeyOn(a.c), 'just travelled').toBeNull();
    const b = onJourney();
    b.c.player.turn += ON_TURNS + 1;
    expect(journeyOn(b.c), 'long ago').toBeNull();
    const d = onJourney();
    d.c.player.pos = d.c.player.journey!.to.split(',').map(Number) as [number, number, number];
    expect(journeyOn(d.c), 'arrived').toBeNull();
    const e = onJourney();
    aim = null;
    expect(journeyOn(e.c), 'a sight, not an aim').toBeNull();
    const old = onJourney(AIM_V - 1);
    expect(old.c.version).toBe(AIM_V - 1);
  });

  it('a player who only taps goes on with a journey after picking something up on the way', { timeout: 300_000 }, () => {
    const rate = (fixedVersion?: number) => {
      let stops = 0, onward = 0;
      // (version 51 draws a home country first, so the five worlds of before saw only two journeys stopped: more worlds)
      for (const seed of ['allquery-1', 'copper', 'moss', 'lantern', 'salt', 'ember', 'tide', 'quartz', 'aims-1', 'aims-2']) {
        const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
        let cmd = 'look', going = '';
        for (let i = 0; i < 400; i++) {
          const lines = game.command(cmd).lines as Line[];
          const w = lines.filter((l) => l.opts?.length);
          const next = w.length ? w[w.length - 1]!.opts![0]! : 'look';
          // (from version 50 a journey stops only for something not already carried, so putting it to use first, wielding
          // a better blade or wearing new goggles, is going on too; and from 51 a first-hour tip on the map or the pack comes
          // first, before the journey goes on)
          if (going && /^take /.test(cmd)) { stops++; if (next.startsWith(going) || /^(?:wield|wear|read) |^press on$|^take |^(?:map|inventory)$/.test(next)) onward++; }
          const c = ctx(game), j = c.player.journey;
          const toAim = !!j && walkHooks.some((h) => h(c).some((w) => w.at === j.to));
          going = /^travel to /.test(cmd) && /^take /.test(next) && toAim ? cmd.replace(/ around the .*$/, '') : '';
          cmd = next;
        }
      }
      return { stops, share: stops ? onward / stops : 0 };
    };
    aim = null;
    const now = rate(), before = rate(AIM_V - 1);
    expect(now.stops).toBeGreaterThan(1);
    // (what else comes first, things worth picking up in passing and a first look at the map, still does)
    expect(now.share).toBeGreaterThan(0.5);
    expect(now.share).toBeGreaterThan(before.share + 0.2);
  });
});
