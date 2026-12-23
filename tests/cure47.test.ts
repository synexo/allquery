/**
 * Version 47 (#217): a shop seen selling a cure is remembered, and sick with no cure carried or sold here, the way to the
 * nearest one that sells a cure for this sickness is offered.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { whereabouts } from '../engine/schedule.js';
import { shopOf, stock } from '../systems/town.js';
import { CURE_WAY_V } from '../systems/earn.js';
import type { GameContext } from '../engine/game.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;

describe('version 47: the way to a cure', () => {
  it('sick far from a shop seen selling its cure, the way there is offered', () => {
    let tried = false;
    for (const seed of ['cure-1', 'cure-2', 'cure-3', 'cure-4', 'cure-5', 'cure-6']) {
      const { game } = newGame(seed);
      play(game, ['look', 'hints off']);
      const c = ctx(game), [sx, sy] = c.pos();
      expect(c.version).toBeGreaterThanOrEqual(CURE_WAY_V);
      const diseases = c.registry.all<{ id: string; cure?: string[] } & import('../engine/packs.js').Entry>('diseases');
      let hit: { x: number; y: number; disease: string } | null = null;
      for (let r = 0; r <= 10 && !hit; r++) for (let dx = -r; dx <= r && !hit; dx++) for (let dy = -r; dy <= r && !hit; dy++) {
        const rm0 = c.world.room(sx + dx, sy + dy, 0), a = rm0.actor, S = shopOf(c, a);
        if (!a || !S || !rm0.settlement || whereabouts(c.registry, a.person, c.phase()) !== 'work') continue;
        game.player.pos = [sx + dx, sy + dy, 0];
        const tags = stock(c, a, S).flatMap((o) => o.tags.includes('cure') || o.tags.includes('medicine') ? o.tags : []);
        const D = diseases.find((d) => (d.cure ?? []).some((t) => tags.includes(t)));
        if (D) hit = { x: sx + dx, y: sy + dy, disease: D.id };
      }
      if (!hit) continue;
      tried = true;
      game.player.pos = [hit.x, hit.y, 0]; game.player.seen[hit.x + ',' + hit.y + ',0'] = 1;
      (c.player.known ??= {})[c.world.room(hit.x, hit.y, 0).settlement!.id] = 1;
      game.command('wait');
      expect(c.player.cureShops?.some((e) => e.at === hit!.x + ',' + hit!.y + ',0')).toBe(true);
      // go some way off, sick with what that shop cures
      let far: [number, number, number] = [hit.x, hit.y, 0];
      for (let d = 5; d < 14; d++) for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d]] as const) if (far[0] === hit.x && far[1] === hit.y) {
        const rm = c.world.room(hit.x + dx, hit.y + dy, 0);
        if (rm.exists && !rm.actor && !c.creatures.creaturesAt(hit.x + dx, hit.y + dy, 0, c.clock.now()).length) far = [hit.x + dx, hit.y + dy, 0];
      }
      game.player.pos = far; game.player.seen[far.join(',')] = 1;
      c.player.sick = { disease: hit.disease, since: c.clock.now(), until: c.clock.now() + 1e9 };
      const said = game.command('wait').lines.map((l) => l.s ?? '').join(' ');
      expect(said).toMatch(/sells a cure for it/);
      break;
    }
    expect(tried).toBe(true);
  });
});
