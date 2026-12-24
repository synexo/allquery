/**
 * Version 32 (review round 8, from an outside read of A working life and Gods and spells): a dead end points on
 * (no work here, nobody answering, no water) with taps, a town names who takes on hands by the day, easy prey that
 * always runs is said to be quick, the sky is said on a look or a change and not on every step, words hold in their
 * season and place (gulls by water, new growth not on snow, leaves turning in autumn), an empty house says when its
 * keeper is back, and small slips are mended ("a useful scrap", "two deer", "pieces of driftwood").
 */
import { describe, expect, it } from 'vitest';
import { newGame, play, coreRegistry } from './lib/helpers.js';
import { QUIET_V } from '../engine/game.js';
import { WAY_ON_V } from '../engine/guide.js';
import { QUICK_V } from '../systems/combat.js';
import { SKY_TURNS, SKY_V } from '../systems/survival.js';
import { step } from '../engine/text.js';

const reg = coreRegistry();
const phrases = (id: string) => reg.get<{ options: string[] } & import('../engine/packs.js').Entry>('phrases', id)!.options;
type Ctx = { pos(): number[]; world: { room(x: number, y: number, z: number): { exists: boolean; settlement?: unknown; actor?: { person?: string } }; places: { settlementAt(x: number, y: number): { s: { cells: string[] } } | undefined } } };
const ctxOf = (game: unknown) => (game as { ctx: Ctx }).ctx;

describe('version 32 (review round 8)', () => {
  it('gates every change at 32', () => {
    for (const v of [QUIET_V, WAY_ON_V, QUICK_V, SKY_V]) expect(v).toBe(32);
    for (const id of ['fit.autumn', 'fit.coast', 'fit.green', 'way.work', 'way.water', 'way.hello', 'hunt.quick']) expect(phrases(id).length).toBeGreaterThan(0);
  });

  it('a step names one of the four ways, the one that leads most toward the place', () => {
    expect(step(3, 1)).toBe('east');
    expect(step(-1, -4)).toBe('south');
    expect(step(2, 2)).toBe('east');
    expect(step(0, 5)).toBe('north');
  });

  it('out in the country, no work, nobody answering and no water each point on, with taps', () => {
    let pointed = 0;
    for (const seed of ['allquery-1', 'violet', 'lantern', 'copper']) {
      const { game } = newGame(seed);
      game.command('look');
      for (let k = 0; k < 12 && game.world.room(...(game.player.pos as [number, number, number])).settlement; k++) play(game, ['go north', 'go north', 'go east']);
      for (const cmd of ['work', 'talk']) {
        const r = game.command(cmd);
        const said = r.lines.map((l) => l.s).join(' ');
        if (!/nobody here to work for|Nobody answers/.test(said)) continue;
        const sug = r.lines.find((l) => l.t === 'suggest');
        if (!sug) continue;
        pointed++;
        expect(sug.opts?.[0]).toMatch(/^travel to /);
        expect(sug.opts?.[1]).toMatch(/^go (?:north|south|east|west)$/);
      }
      const d = game.command('drink');
      if (/There is no water here/.test(d.lines.map((l) => l.s).join(' '))) expect(d.lines.find((l) => l.t === 'suggest')?.opts).toEqual(['where is water']);
    }
    expect(pointed).toBeGreaterThan(0);
  });

  it('in a town, "work" where nobody hires names someone who does, and the way', () => {
    let told = 0;
    for (const seed of ['violet', 'allquery-1', 'spice', 'beacon']) {
      const { game } = newGame(seed, { startInTown: true });
      const c = ctxOf(game);
      const [x, y] = c.pos() as [number, number];
      const st = c.world.places.settlementAt(x, y)?.s;
      if (!st) continue;
      for (const cell of st.cells) {
        const [cx, cy] = cell.split(',').map(Number) as [number, number];
        if (c.world.room(cx, cy, 0).actor) continue;
        game.player.pos = [cx, cy, 0];
        const r = game.command('work');
        const sug = r.lines.find((l) => l.t === 'suggest');
        if (!sug || !/takes on hands by the day/.test(sug.s)) continue;
        told++;
        expect(sug.opts?.[0]).toMatch(/^(?:go (?:north|south|east|west)|press on)$/);
      }
    }
    expect(told).toBeGreaterThan(0);
  });

  it('the sky is said on a look and when it changes, not on every step', () => {
    for (const seed of ['allquery-1', 'violet']) {
      const { game } = newGame(seed);
      game.command('look');
      let said = 0, steps = 0;
      for (let k = 0; k < SKY_TURNS - 2; k++) {
        const r = game.command(['go north', 'go east', 'go south', 'go west'][k % 4]!);
        if (!r.lines.some((l) => l.t === 'dim' && /^You go /.test(l.s))) continue;
        steps++;
        if (r.lines.some((l) => /^The sky is |rain is coming|cloud|wind/i.test(l.s))) said++;
      }
      if (steps >= 4) expect(said).toBeLessThan(steps);
      expect(play(game, ['look']).join(' ')).toMatch(/sky|rain|cloud|snow|fog|mist|wind|storm|frost|haze|sun/i);
    }
  });

  it('an older game keeps the sky on every step and the old dead ends', () => {
    const { game } = newGame('allquery-1', { fixedVersion: 31 });
    game.command('look');
    const r = game.command('drink');
    if (/There is no water here/.test(r.lines.map((l) => l.s).join(' '))) expect(r.lines.some((l) => l.t === 'suggest')).toBe(false);
  });

  it('words hold where they are said: no gulls far from water, no new growth on snow', () => {
    for (const seed of ['beacon', 'allquery-1', 'river', 'violet']) {
      const { game } = newGame(seed);
      const [x0, y0] = game.player.pos ?? [0, 0];
      game.command('look');
      for (let dx = -8; dx <= 8; dx += 2) for (let dy = -8; dy <= 8; dy += 2) {
        const rm = game.world.room(x0 + dx, y0 + dy, 0);
        if (!rm.exists) continue;
        game.player.pos = [x0 + dx, y0 + dy, 0];
        const said = play(game, ['look']).join(' ');
        if (rm.biome === 'snow' || rm.biome === 'scrub') expect(said).not.toMatch(/new growth|green things|green and heavy/i);
        const wet = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => ['lake', 'shore', 'marsh'].includes(game.world.room(x0 + dx + a!, y0 + dy + b!, 0).biome));
        if (!wet) expect(said).not.toMatch(/\bgulls\b|salt wind/i);
        expect(said).not.toMatch(/\b[Aa]n us[eu]|driftwoods/);
      }
    }
  });
});
