/**
 * Version 44 (round 17 playtest issue #93): fight text names who is fighting. A creature that strikes without having
 * been shown is shown first, a second of the same kind is "another", and machines and spirits don't bleed.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import type { Creature } from '../engine/creatures.js';
import { HOSTILE } from '../engine/creatures.js';
import { ensureLife } from '../engine/life.js';
import { SHOWN_V, woundLine } from '../systems/combat.js';
import type { CreatureDef } from '../engine/types.js';
import type { Resolved } from '../engine/packs.js';

type G = ReturnType<typeof newGame>['game'];
const ctxOf = (g: G) => (g as unknown as { ctx: GameContext }).ctx;

/** A room near the start where at least `n` hostile creatures of one kind stand now. */
function crowd(seed: string, n: number, version?: number) {
  const { game } = newGame(seed, version ? { fixedVersion: version } : {});
  play(game, ['look', 'hints off']);
  const c = ctxOf(game), [sx, sy] = c.world.start(), now = c.clock.now();
  for (let d = 1; d < 60; d++) for (let dx = -d; dx <= d; dx++) for (const dy of [-d, d]) {
    const x = sx + dx, y = sy + dy;
    if (!c.world.room(x, y, 0).exists || c.world.lawAt(x, y) === 'sanctuary') continue;
    const ks = c.creatures.creaturesAt(x, y, 0, now).filter((k) => HOSTILE.has(k.def.behaviour));
    const by = new Map<string, Creature[]>();
    for (const k of ks) by.set(k.def.id, [...(by.get(k.def.id) ?? []), k]);
    const many = [...by.values()].find((g) => g.length >= n);
    if (many) return { game, c, x, y, ks: many };
  }
  throw new Error('no crowd near ' + seed);
}

describe('version 44: fights that name who is fighting', () => {
  it('gates at 44', () => expect(SHOWN_V).toBe(44));

  it('a creature never shown is shown before it strikes', () => {
    const { game, c, x, y, ks } = crowd('shown-1', 1);
    const k = ks[0]!;
    game.player.pos = [x, y, 0];
    const b = ensureLife(c); b.hp = 999;
    c.record({ op: 'set', id: k.id, prop: 'angry', value: c.player.id });
    const lines = game.command('wait').lines.map((l) => l.s);
    const at = lines.findIndex((s) => s === k.def.lines.attack || /lunges/.test(s));
    if (at >= 0) expect(lines.slice(0, at).some((s) => s.includes(k.def.lines.here.slice(0, 20)))).toBe(true);
  });

  it('a second of the same kind is "another"', () => {
    const { game, c, x, y, ks } = crowd('shown-2', 2);
    game.player.pos = [x, y, 0];
    const b = ensureLife(c); b.hp = 999;
    for (const k of ks) c.record({ op: 'set', id: k.id, prop: 'angry', value: c.player.id });
    let saw = false;
    for (let i = 0; i < 6 && !saw; i++) saw = game.command('wait').lines.some((l) => /^Another /.test(l.s));
    expect(saw).toBe(true);
  });

  it('machines and spirits never bleed', () => {
    const { game } = newGame('shown-3');
    play(game, ['look']);
    const c = ctxOf(game);
    const defs = c.registry.all<CreatureDef>('creatures').filter((d) => (d.tags ?? []).some((t) => t === 'machine' || t === 'spirit')) as Resolved<CreatureDef>[];
    expect(defs.length).toBeGreaterThan(0);
    for (const def of defs) for (let hp = 1; hp < def.hp; hp++) {
      const k: Creature = { id: 'cr@0,0,0:' + def.id + '~0.' + hp, lair: 'cr@0,0,0:' + def.id, def, hp, at: '0,0,0' };
      expect(woundLine(c, k, hp), def.id).not.toMatch(/bleed/);
    }
  });

  it('an older game is as it was', () => {
    const { game } = newGame('shown-3', { fixedVersion: 43 });
    play(game, ['look']);
    const c = ctxOf(game);
    const def = c.registry.all<CreatureDef>('creatures').find((d) => (d.tags ?? []).includes('machine')) as Resolved<CreatureDef>;
    const lines = new Set<string>();
    for (let hp = 1; hp < def.hp; hp++) lines.add(woundLine(c, { id: 'x~' + hp, lair: 'x', def, hp, at: '0,0,0' }, hp));
    expect([...lines].some((s) => /bleed|hurt/.test(s))).toBe(true);
  });
});
