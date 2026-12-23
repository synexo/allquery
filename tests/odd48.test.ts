/**
 * Version 48 (#167, #180): no doubled words in a thing's name ("iron-barred barred door") or in the offer to fill a
 * vessel ("the empty stoppered flask is empty"), a note by water says the water is here (not "Water to the here"),
 * and a creature that never fights back (a deer that ran) is not a fight to break off.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { PLAIN_V } from '../engine/world.js';
import { BROKE_V } from '../systems/combat.js';
import { KIT_NAME_V } from '../systems/survival.js';
import { moveHooks, type GameContext } from '../engine/game.js';
import { readyHooks } from '../engine/next.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;

/** Door names of dungeons near the start, for a game at version v. */
function doors(seed: string, v?: number): string[] {
  const { game } = newGame(seed, v === undefined ? {} : { fixedVersion: v });
  play(game, ['look']);
  const c = ctx(game);
  const [sx, sy] = c.world.regionCoords(...(c.world.start().slice(0, 2) as [number, number]));
  const out: string[] = [];
  for (let dx = -6; dx <= 6; dx++) for (let dy = -6; dy <= 6; dy++) {
    const D = c.world.dungeons.inRegion(sx + dx, sy + dy);
    if (!D) continue;
    for (let n = 1; n <= D.depth; n++) {
      const L = c.world.dungeons.level(D, n);
      if (!L.door) continue;
      const o = c.world.object(L.door[0] + ',' + -n + '#dd');
      if (o) out.push(o.name);
    }
  }
  return out;
}

describe('version 48: words said once', () => {
  it('gates at 48', () => {
    for (const v of [PLAIN_V, BROKE_V, KIT_NAME_V]) expect(v).toBe(48);
  });

  it('a door is never "iron-barred barred"', () => {
    const now = ['lantern', 'moss', 'copper', 'allquery-1', 'salt'].flatMap((s) => doors(s));
    expect(now.length).toBeGreaterThan(0);
    const doubled = (n: string) => /-(\w+) \1\b|\b(\w+) \2\b/.test(n);
    expect(now.filter(doubled)).toEqual([]);
    // older places keep their names
    const then = ['lantern', 'moss', 'copper', 'allquery-1', 'salt'].flatMap((s) => doors(s, 47));
    expect(then.some(doubled)).toBe(true);
  });

  it('a note found by water says the water is here', () => {
    const count = (v?: number) => {
      const { game } = newGame('allquery-1', v === undefined ? {} : { fixedVersion: v });
      play(game, ['look']);
      const c = ctx(game);
      const [sx, sy] = c.pos();
      let odd = 0, here = 0;
      for (let dx = -40; dx <= 40; dx++) for (let dy = -40; dy <= 40; dy++) {
        for (const ob of c.world.room(sx + dx, sy + dy, 0).objs) {
          if (!ob.id.includes('#')) continue;
          const s = JSON.stringify(c.world.object(ob.id) ?? {});
          if (s.includes('Water to the here')) odd++;
          if (s.includes('There is water here. Do not')) here++;
        }
      }
      return { odd, here };
    };
    const now = count(), then = count(47);
    expect(now.odd).toBe(0);
    expect(now.here).toBeGreaterThan(0);
    expect(then.odd).toBeGreaterThan(0);
  });

  it('an empty flask by water is offered a fill without saying empty twice', () => {
    const { game } = newGame('allquery-1');
    const c = ctx(game);
    game.command('look');
    const flask = c.inventory().find((o) => o.kind === 'flask')!;
    c.record({ op: 'set', id: flask.id, prop: 'state', value: 'empty' });
    expect(c.inventory().find((o) => o.kind === 'flask')!.name).toMatch(/^empty /);
    // stand by water
    const [sx, sy] = c.pos();
    let at: [number, number] | null = null;
    for (let r = 0; r < 30 && !at; r++) for (let dx = -r; dx <= r && !at; dx++) for (let dy = -r; dy <= r && !at; dy++) {
      const rm = c.world.room(sx + dx, sy + dy, 0);
      if (c.world.biomeDef(rm.biome).water || rm.site?.water) at = [sx + dx, sy + dy];
    }
    expect(at).toBeTruthy();
    game.player.pos = [at![0], at![1], 0];
    const fill = readyHooks.map((h) => h(c)).find((o) => o && /There is water here/.test(o.say ?? ''))?.say;
    expect(fill).toBeTruthy();
    expect(fill).not.toMatch(/empty .* is empty/);
    expect(fill).toMatch(/is empty/);
  });

  it('leaving a deer that ran is not breaking off a fight', () => {
    const { game } = newGame('allquery-1');
    const c = ctx(game);
    game.command('look');
    const from = c.pos();
    const fake = (behaviour: string) => ({ id: 'deer:test', def: { id: 'deer', word: 'deer', behaviour } });
    const now = c.clock.now();
    c.record({ op: 'set', id: 'deer:test', prop: 'held', value: { at: from.join(','), until: now + 3_600_000 } });
    c.record({ op: 'set', id: 'deer:test', prop: 'angry', value: c.player.id });
    const real = c.creatures.creaturesAt;
    const said = (behaviour: string, v?: number) => {
      (c.creatures as { creaturesAt: unknown }).creaturesAt = () => [fake(behaviour)];
      const was = c.version;
      if (v !== undefined) (c as { version: number }).version = v;
      try { return moveHooks.after.flatMap((h) => h(c, 'n', from)).map((l) => l.s).join(' '); }
      finally { (c.creatures as { creaturesAt: unknown }).creaturesAt = real; (c as { version: number }).version = was; }
    };
    expect(said('wary')).not.toMatch(/break off|back away/);
    expect(said('predator')).toMatch(/break off|back away/);
    expect(said('wary', 47)).toMatch(/break off|back away/);
  });
});
