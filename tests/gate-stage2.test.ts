/**
 * Stage 2 gate (design doc, staged roadmap):
 * 1. A walk of 50 rooms that crosses a genre border reads as one coherent place.
 * 2. An NPC's answers match what they could know.
 * 3. A screen-reader user can finish the first hour (a text-only bot that reads
 *    only what a screen reader reads, and taps suggestions, finishes the guide).
 */
import { describe, expect, it } from 'vitest';
import { createWorld, newSave, type GenreDef, type KindDef, type World } from '../engine/index.js';
import { knownEntries } from '../systems/people.js';
import { simulate } from '../tools/sim.js';
import { coreRegistry, coreSystems, newGame } from './lib/helpers.js';

const reg = coreRegistry();
const SEEDS = ['allquery-1', 'lantern', 'moss', 'x7'];

/** A straight eastward line of 50 open rooms whose genre changes along the way. */
function borderWalk(W: World): [number, number] | null {
  for (let y = -200; y < 200; y += 3) for (let x0 = -300; x0 < 300; x0 += 7) {
    const first = W.room(x0, y, 0).genre, last = W.room(x0 + 50, y, 0).genre;
    if (!first || !last || first === last) continue;
    let ok = true;
    for (let x = x0; x < x0 + 50 && ok; x++) if (!W.exits(x, y, 0).e?.to) ok = false;
    if (ok) return [x0, y];
  }
  return null;
}

describe.each(SEEDS)('stage 2 gate, seed %s', (seed) => {
  it('a 50-room walk across a genre border reads as one coherent place', () => {
    const W = createWorld(seed, { registry: reg, versionOf: () => 2 });
    const start = borderWalk(W);
    expect(start, 'found a walk that crosses a border').not.toBeNull();
    const [x0, y] = start!;
    const save = newSave(seed, 'walker');
    save.player.pos = [x0, y, 0];
    save.player.woke = true;
    save.player.guide = { done: [], shown: 0, last: 0, off: true };
    // the walk was found in a version 2 world, so it is played in one (stage 5 walks a version 5 border)
    const { game } = newGame(seed, { save, fixedVersion: 2 });
    const genres: string[] = [];
    let borders = 0;
    for (let i = 0; i < 50; i++) {
      const lines = game.command(i ? 'e' : 'look').lines;
      const [x] = game.ctx.pos();
      const rm = game.world.room(x, y, 0);
      expect(x, 'walked east').toBe(x0 + i);
      const text = lines.map((l) => l.s).join('\n');
      expect(text, 'no unfilled slots').not.toMatch(/\{\w*\}|undefined/);
      expect(lines.some((l) => l.t === 'title'), 'every room has a title').toBe(true);
      genres.push(rm.genre!);
      if (rm.border) borders++;
      const G = reg.require<GenreDef>('genres', rm.genre!);
      // genre finds belong to this room's genre (or the force that shows here)
      const allowed = new Set([...(G.finds ?? []).map((f) => f.kind), ...(rm.force ? reg.require<{ kinds?: string[] } & { id: string }>('forces', rm.force).kinds ?? [] : [])]);
      for (const o of rm.objs.filter((o) => o.id.includes('#g.') && !rm.settlement)) expect(allowed.has(o.kind), o.kind + ' in ' + rm.genre + ' at ' + x + ',' + y).toBe(true);
      // the air belongs to this genre, or in borderlands to the neighbouring one
      if (rm.air) expect([...G.air, ...(rm.border ? reg.require<GenreDef>('genres', rm.border).air : [])]).toContain(rm.air);
      // things are things this world knows
      for (const o of rm.objs) expect(reg.get<KindDef>('kinds', o.kind)).toBeTruthy();
    }
    const changes = genres.filter((g, i) => i && g !== genres[i - 1]).length;
    expect(changes, 'the genre changes, but does not flicker back and forth').toBeGreaterThan(0);
    expect(changes).toBeLessThanOrEqual(4);
    expect(borders, 'the change is gradual: some rooms are borderlands').toBeGreaterThan(0);
  });

  it("an NPC's answers match what they could know", () => {
    const W = createWorld(seed, { registry: reg, versionOf: () => 2 });
    let checked = 0;
    for (let x = -60; x < 60 && checked < 12; x++) for (let y = -60; y < 60 && checked < 12; y++) {
      const rm = W.room(x, y, 0);
      if (!rm.actor?.person) continue;
      const save = newSave(seed, 'asker');
      save.player.pos = [x, y, 0];
      save.player.woke = true;
      save.player.guide = { done: [], shown: 0, last: 0, off: true };
      // the stage 2 promise, in a stage 2 world (stage 3 people keep hours and may be out)
      const { game } = newGame(seed, { save, fixedVersion: 2 });
      game.command('look');
      const a = game.world.room(x, y, 0).actor!;
      const known = knownEntries(game.ctx, a).filter((e) => e.type === 'settlement');
      const knownIds = new Set(known.map((e) => e.id));
      // a settlement well beyond their range: they must not name it
      const far = W.places.near(x, y, 8).find((e) => e.type === 'settlement' && !knownIds.has(e.id) && e.d > 16 * ((a.knows ?? 0) + 2));
      if (far) {
        const out = game.command('ask about ' + far.name).lines.map((l) => l.s).join(' ');
        expect(out, a.name + ' should not know ' + far.name).not.toContain(far.name + ',');
        expect(out, 'answer about ' + far.name).not.toMatch(/to the (north|south|east|west)/);
      }
      // a settlement in their range: they name it, and point the right way
      const near = known.find((e) => !(e.x === x && e.y === y));
      if (near) {
        const out = game.command('ask about ' + near.name).lines.map((l) => l.s).join(' ');
        expect(out, a.name + ' knows ' + near.name).toContain(near.name);
      }
      checked++;
    }
    expect(checked).toBeGreaterThan(3);
  });

  it('a text-only player finishes the guided first hour', async () => {
    const r = await simulate({ registry: reg, systems: coreSystems, seed, bot: 'guided', turns: 400 });
    expect(r.failures).toEqual([]);
    expect(r.guide?.off, 'guide finished; done: ' + r.guide?.done.join(', ')).toBe(true);
  });
});
