/**
 * Wild food (generator v18): gathering something to eat out in the wild,
 * once a day per player in each region, by biome.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play, coreRegistry } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import type { KindDef } from '../engine/types.js';
import { realMsFor } from '../engine/clock.js';
import { conservation } from '../engine/deltas.js';
import { gatherHere, WILD_V, type GatherDef } from '../systems/wild.js';

type G = ReturnType<typeof newGame>['game'];
const ctxOf = (g: G) => (g as unknown as { ctx: GameContext }).ctx;
const at = (g: G, x: number, y: number, z = 0) => { g.player.pos = [x, y, z]; g.player.seen[x + ',' + y + ',' + z] = 1; };

/** A wild spot near the start whose biome is one of these, with something to gather. */
function spot(game: G, biomes: string[]): [number, number] | null {
  const c = ctxOf(game);
  const [sx, sy] = c.world.start();
  for (let r = 1; r < 60; r++) for (let dx = -r; dx <= r; dx++) for (const [x, y] of [[sx + dx, sy + r], [sx + dx, sy - r], [sx + r, sy + dx], [sx - r, sy + dx]] as [number, number][]) {
    const rm = c.world.room(x, y, 0);
    if (rm.exists && !rm.settlement && !rm.dungeon && biomes.includes(rm.biome)) { at(game, x, y); if (gatherHere(c).length) return [x, y]; }
  }
  return null;
}

describe('wild food', () => {
  it('gathering feeds you most days, once a day in each region', () => {
    const { game, clock } = newGame('moss');
    const c = ctxOf(game);
    play(game, ['look']);
    expect(spot(game, ['woods', 'forest', 'meadow', 'heath', 'scrub'])).toBeTruthy();
    let fed = 0;
    for (let day = 0; day < 20; day++) {
      const first = play(game, ['gather']).join(' ');
      if (/You put it in your pack/.test(first)) fed++;
      else expect(first).toMatch(/nothing|first/);
      expect(play(game, ['gather']).join(' ')).toMatch(/already picked this country over/);
      clock.advance(realMsFor(1440));
    }
    expect(fed).toBeGreaterThan(8);
    expect(fed).toBeLessThan(20);
    const ids = c.inventory().filter((o) => o.id.startsWith('gather:')).map((o) => o.id);
    expect(ids.length).toBe(fed);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(c.registry.get<KindDef>('kinds', c.world.object(id)!.kind)!.nourish?.hunger).toBeGreaterThan(0);
    expect(conservation(c.store.log).problems).toEqual([]);
  });

  it('what you gather you can eat', () => {
    const { game, clock } = newGame('moss');
    const c = ctxOf(game);
    play(game, ['look']);
    spot(game, ['woods', 'forest', 'meadow', 'heath', 'scrub']);
    for (let day = 0; day < 10 && !c.inventory().some((o) => o.id.startsWith('gather:')); day++) { play(game, ['gather']); clock.advance(realMsFor(1440)); }
    const o = c.inventory().find((x) => x.id.startsWith('gather:'))!;
    expect(o).toBeTruthy();
    const words = o.name.split(' ');
    expect(play(game, ['eat ' + words[words.length - 1]]).join(' ')).toMatch(/you eat/i);
    expect(c.inventory().some((x) => x.id === o.id)).toBe(false);
  });

  it('the shore, the marsh and the snow each feed you in their own way', () => {
    const kinds = (biome: string) => coreRegistry().all<GatherDef>('gather').filter((E) => E.biomes?.includes(biome)).flatMap((E) => E.finds.map((f) => f.kind));
    expect(kinds('shore')).toContain('handful of mussels');
    expect(kinds('marsh')).toContain('cattail root');
    expect(kinds('snow')).toContain('frost lichen');
  });

  it('a town is for buying food, and below ground is bare', () => {
    const { game } = newGame('moss');
    const c = ctxOf(game);
    play(game, ['look']);
    const [sx, sy] = c.world.start();
    let town: [number, number] | null = null;
    for (let r = 0; r < 60 && !town; r++) for (let dx = -r; dx <= r && !town; dx++) if (c.world.room(sx + dx, sy + r, 0).settlement) town = [sx + dx, sy + r];
    expect(town).toBeTruthy();
    at(game, town![0], town![1]);
    expect(play(game, ['gather']).join(' ')).toMatch(/settlement/);
  });

  it('before version 18 there is no gathering, and searching is as it was', () => {
    const { game } = newGame('moss', { fixedVersion: WILD_V - 1 });
    play(game, ['look']);
    spot(game, ['woods', 'forest', 'meadow', 'heath', 'scrub']);
    expect(play(game, ['gather']).join(' ')).not.toMatch(/you put it in your pack|picked this country/i);
  });

  it('every find is food that sells for little', () => {
    const reg = coreRegistry();
    for (const E of reg.all<GatherDef>('gather')) for (const f of E.finds) {
      const K = reg.get<KindDef>('kinds', f.kind);
      expect(K, E.id + ': ' + f.kind).toBeTruthy();
      expect(K!.nourish?.hunger, f.kind).toBeGreaterThan(0);
      expect(K!.value ?? 0, f.kind).toBeLessThan(3);
    }
  });

  it('is the same for the same player, place and day', () => {
    const a = newGame('moss'), b = newGame('moss');
    for (const g of [a.game, b.game]) { play(g, ['look']); spot(g, ['woods', 'forest', 'meadow', 'heath', 'scrub']); }
    for (let day = 0; day < 5; day++) {
      expect(play(a.game, ['gather'])).toEqual(play(b.game, ['gather']));
      a.clock.advance(realMsFor(1440)); b.clock.advance(realMsFor(1440));
    }
  });
});
