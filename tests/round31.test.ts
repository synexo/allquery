/**
 * Version 31 (review round 7, from an outside read of Market day and Court and companions): no blank where a name
 * should be, events told as events, a dark room's picture in words is as dark as the room, an illness shows when you
 * ask how you are, merchants say what they sell and for how much, a town without a shop here says who keeps one,
 * loads and wares come as taps, a walk goes further and says why it stopped, and no warm air on a snowfield.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play, coreRegistry } from './lib/helpers.js';
import { DARK_ALT_V, TIDY_V } from '../engine/game.js';
import { LOST_NAME_V } from '../engine/lore.js';
import { MERCHANT_V, TOLD_V } from '../systems/society.js';
import { ILL_SHOWN_V } from '../systems/survival.js';
import { FAR_WALK_V, WALK_REACH, WALK_STEPS } from '../systems/transport.js';
import { GUIDE_REST_V } from '../engine/guide.js';
import { realMsFor } from '../engine/clock.js';

const reg = coreRegistry();
const phrases = (id: string) => reg.get<{ options: string[] } & import('../engine/packs.js').Entry>('phrases', id)!.options;
const HOUR = realMsFor(60);
const BLANK = /\b(?:under|by|of|against|led by|and) someone\b(?!'s| (?:who|whose|else|long ago))|\bsomeone was never\b|\{[a-z]+\}/;

describe('version 31 (review round 7)', () => {
  it('gates every change at 31', () => {
    for (const v of [GUIDE_REST_V, DARK_ALT_V, TIDY_V, LOST_NAME_V, MERCHANT_V, TOLD_V, ILL_SHOWN_V, FAR_WALK_V]) expect(v).toBe(31);
    for (const id of ['walk.stop.beast', 'walk.stop.town', 'walk.stop.dark', 'walk.stop.person', 'walk.stop.far', 'fit.warm', 'weather.cold.rain', 'weather.cold.storm']) expect(phrases(id).length).toBeGreaterThan(0);
  });

  it('leaves no blank where a name should be, and says "an" before a vowel', () => {
    for (const seed of ['allquery-1', 'hollow', 'beacon', 'spice']) {
      const { game } = newGame(seed, { startInTown: true });
      const [x0, y0] = game.player.pos!;
      for (let dx = -6; dx <= 6; dx += 2) for (let dy = -6; dy <= 6; dy += 2) {
        if (!game.world.room(x0 + dx, y0 + dy, 0).exists) continue;
        game.player.pos = [x0 + dx, y0 + dy, 0];
        for (const l of game.command('look').lines) {
          expect(l.s).not.toMatch(BLANK);
          expect(l.s).not.toMatch(/\ba [aeiou]\w*(?<!one|use|unit|uni\w*|euro\w*)\b(?= (?:known|of))/i);
        }
      }
    }
  });

  it('in a room too dark to see, the picture in words names nothing', () => {
    let dark = 0;
    for (const seed of ['allquery-1', 'copper']) {
      const { game, clock } = newGame(seed);
      game.command('look');
      for (let n = 0; n < 24 && !/too dark/.test(play(game, ['look']).join(' ')); n++) clock.advance(HOUR);
      const r = game.command('look');
      if (!/too dark/.test(r.lines.map((l) => l.s).join(' '))) continue;
      dark++;
      const alt = game.sceneAlt();
      expect(alt).not.toMatch(/In it:|stands there|there too/);
      expect(alt).toMatch(/too dark/);
    }
    expect(dark).toBeGreaterThan(0);
  });

  it('a merchant says what they sell and for how much, and "buy" takes it from them', () => {
    let seen = false;
    for (const seed of ['spice', 'hollow', 'allquery-1']) {
      const { game, clock } = newGame(seed, { startInTown: true });
      for (let h = 0; h < 48 && !seen; h++, clock.advance(HOUR)) {
        game.command('look');
        const r = game.command('wares');
        const has = r.lines.find((l) => /has \d+ .+ to sell, at /.test(l.s));
        if (!has) continue;
        seen = true;
        const sug = r.lines.find((l) => l.t === 'suggest');
        expect(sug?.opts?.[0]).toMatch(/^buy /);
        const bought = play(game, [sug!.opts![0]!]).join(' ');
        expect(bought).toMatch(/You buy|haven't got|can't pay|afford/);
        expect(bought).not.toMatch(/Load what/);
      }
      if (seen) break;
    }
    expect(seen).toBe(true);
  });

  it('in a town, a street with no shop says who keeps one and which way, with a tap to go', () => {
    let told = 0;
    for (const seed of ['spice', 'allquery-1', 'beacon']) {
      const { game } = newGame(seed, { startInTown: true });
      const [x, y] = game.player.pos!;
      const st = game.world.places.settlementAt(x, y)?.s;
      if (!st) continue;
      for (const cell of st.cells) {
        const [cx, cy] = cell.split(',').map(Number) as [number, number];
        game.player.pos = [cx, cy, 0];
        const r = game.command('sell stone');
        const line = r.lines.map((l) => l.s).join(' ');
        if (!/keeps the /.test(line)) continue;
        told++;
        expect(line).toMatch(/to the (?:north|south|east|west)/);
        expect(r.lines.find((l) => l.t === 'suggest')?.opts?.[0]).toMatch(/^(?:go (?:north|south|east|west)|press on$)/);
      }
    }
    expect(told).toBeGreaterThan(0);
  });

  it('a hold with room offers loads as taps', () => {
    for (const seed of ['spice', 'allquery-1']) {
      const { game } = newGame(seed, { startInTown: true });
      const r = game.command('freight');
      if (!/To load here: [a-z]/.test(r.lines.map((l) => l.s).join(' '))) continue;
      expect(r.lines.find((l) => l.t === 'suggest')?.opts?.every((o) => o.startsWith('load '))).toBe(true);
      return;
    }
  });

  it('a game older than 31 keeps the old words', () => {
    const { game } = newGame('spice', { startInTown: true, fixedVersion: 30 });
    game.command('look');
    const r = game.command('freight');
    expect(r.lines.some((l) => l.t === 'suggest')).toBe(false);
  });

  it('a walk goes further than before, and says why it stopped short', () => {
    let longer = false;
    for (let s = 0; s < 20 && !longer; s++) {
      const { game } = newGame('walk-' + s);
      play(game, ['look']);
      const c = (game as unknown as { ctx: { pos(): number[]; player: { seen: Record<string, number> }; world: { places: { near(x: number, y: number, r: number): { type: string; name: string; x: number; y: number; d: number }[] }; room(x: number, y: number, z: number): { exists: boolean } } } }).ctx;
      const [x, y] = c.pos() as [number, number];
      const town = c.world.places.near(x, y, 1).find((e) => e.type === 'settlement' && e.d > WALK_STEPS + 2 && e.d <= 20 && c.world.room(e.x, e.y, 0).exists);
      if (!town) continue;
      c.player.seen[town.x + ',' + town.y + ',0'] = 1;
      const out = play(game, ['travel to ' + town.name.toLowerCase()]).join('\n');
      if (!/^You walk /m.test(out)) continue;
      const [nx, ny] = c.pos() as [number, number];
      const went = Math.abs(nx - x) + Math.abs(ny - y);
      expect(went).toBeLessThanOrEqual(WALK_REACH);
      const there = nx === town.x && ny === town.y || /come to /.test(out);
      // (from version 49 a stop's own line says why: something spotted, someone in trouble, a creature ahead; from version
      // 51 a walk between home towns is one tap, so the first walk this finds can be one that stopped for someone in trouble)
      if (!there) expect(out, out.slice(0, 600)).toMatch(/You stop|You spot|could use a hand|You come upon|in some trouble/);
      if (went > WALK_STEPS) longer = true;
    }
    expect(longer).toBe(true);
  });
});
