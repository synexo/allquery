/**
 * Version 48: issue #188, below ground with a job's thing already in hand, the way along the level no longer leads
 * back to where it lay; issue #166, a trouble down in the dark with no light: a light sold here is the offer, and the
 * warning comes at most once in a while (round 18 said "you will want a light first" 14 times with no light offered).
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { DARK_SAY, HELD_V, LAMP_V } from '../systems/quests.js';
import { shopOf, stock } from '../systems/town.js';
import { ensureLife } from '../engine/life.js';
import type { Line } from '../engine/systems.js';
import type { QuestRecord } from '../engine/body.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const text = (ls: Line[]) => ls.map((l) => l.s).join(' ');

/** On level 1 of the nearest dungeon, lamp lit, with a retrieve job whose place is elsewhere on the level. */
function below(fixedVersion?: number) {
  const r = newGame('moss', fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look', 'hints off']);
  const c = ctxOf(r.game);
  const [sx, sy] = c.world.regionCoords(...(c.world.start().slice(0, 2) as [number, number]));
  let D: import('../engine/dungeons.js').Dungeon | null = null;
  for (let rad = 1; rad < 10 && !D; rad++) for (let dx = -rad; dx <= rad && !D; dx++) for (let dy = -rad; dy <= rad; dy++) { const d = c.world.dungeons.inRegion(sx + dx, sy + dy); if (d) { D = d; break; } }
  if (!D) throw new Error('no dungeon');
  const L = c.world.dungeons.level(D, 1), cells = [...L.cells];
  const far = cells.reduce((a, b) => { const [ax, ay] = a.split(',').map(Number), [bx, by] = b.split(',').map(Number), [ex, ey] = L.entry.split(',').map(Number); return Math.abs(bx - ex!) + Math.abs(by - ey!) > Math.abs(ax - ex!) + Math.abs(ay - ey!) ? b : a; });
  ensureLife(c).hp = 9999;
  const [ex, ey] = L.entry.split(',').map(Number) as [number, number];
  r.game.player.pos = [ex, ey, -1];
  c.record({ op: 'spawn', id: 'lamp.1', kind: 'lantern', at: c.key(), v: c.version, source: 'test' });
  c.transfer('lamp.1', c.key(), c.invKey);
  c.record({ op: 'spawn', id: 'lost:q1', kind: 'tech manual', at: c.key(), v: c.version, source: 'test' });
  c.transfer('lost:q1', c.key(), c.invKey);
  const q: QuestRecord = { id: 'q1', need: 'retrieve', actor: 'actor@0,0,0', actorName: 'Silae Vell', home: '0,0,0', epoch: 0, type: 'retrieve', state: 'open', target: far + ',-1', item: 'lost:q1', until: c.clock.now() + 1e12 };
  r.game.player.quests = [q];
  return { ...r, c, q };
}

describe('version 48: jobs below and in the dark', () => {
  it('gates at 48', () => { expect(HELD_V).toBe(48); expect(LAMP_V).toBe(48); });

  it('with the thing in hand below, the way along the level does not lead back to where it lay', () => {
    const { game } = below();
    expect(text(game.command('look').lines)).not.toMatch(/Silae's trouble lies|its key lies back this way/);
  });

  it('before 48 it still pointed back to where the thing lay', () => {
    const { game } = below(HELD_V - 1);
    expect(text(game.command('look').lines)).toMatch(/Silae's trouble lies|its key lies back this way/);
  });

  it.each([[48, 1], [47, 20]])('with no light, at version %i the warning about the dark comes %i times in 40 turns', (v, times) => {
    const r = newGame('moss', { fixedVersion: v });
    play(r.game, ['look', 'hints off']);
    const c = ctxOf(r.game);
    const [sx, sy] = c.world.regionCoords(...(c.world.start().slice(0, 2) as [number, number]));
    let D: import('../engine/dungeons.js').Dungeon | null = null;
    for (let rad = 1; rad < 10 && !D; rad++) for (let dx = -rad; dx <= rad && !D; dx++) for (let dy = -rad; dy <= rad; dy++) { const d = c.world.dungeons.inRegion(sx + dx, sy + dy); if (d) { D = d; break; } }
    for (const o of c.inventory()) if (o.tags.includes('light-source') || o.tags.includes('torch')) c.transfer(o.id, c.invKey, c.key());
    const L = c.world.dungeons.level(D!, 1);
    const q: QuestRecord = { id: 'q2', need: 'retrieve', actor: 'actor@0,0,0', actorName: 'Silae Vell', home: '0,0,0', epoch: 0, type: 'retrieve', state: 'open', target: L.entry + ',-1', warned: true, until: c.clock.now() + 1e12 };
    r.game.player.quests = [q];
    const dark = (ls: Line[]) => /you will want a light first/.test(text(ls));
    let said = 0;
    for (let i = 0; i < DARK_SAY; i++) if (dark(r.game.command(i % 2 ? 'look' : 'wait').lines)) said++;
    expect(said).toBe(times);
  });

  it('at a keeper who sells a light, buying it is the offer', () => {
    for (const seed of ['moss', 'lantern', 'copper', 'allquery-1']) {
      const r = newGame(seed);
      play(r.game, ['look', 'hints off']);
      const c = ctxOf(r.game);
      const [sx, sy] = c.world.regionCoords(...(c.world.start().slice(0, 2) as [number, number]));
      let D: import('../engine/dungeons.js').Dungeon | null = null;
      for (let rad = 1; rad < 10 && !D; rad++) for (let dx = -rad; dx <= rad && !D; dx++) for (let dy = -rad; dy <= rad; dy++) { const d = c.world.dungeons.inRegion(sx + dx, sy + dy); if (d) { D = d; break; } }
      const [x0, y0] = c.world.start();
      let shop: [number, number] | null = null;
      for (let x = x0 - 20; x <= x0 + 20 && !shop; x++) for (let y = y0 - 20; y <= y0 + 20 && !shop; y++) {
        const a = c.world.room(x, y, 0).actor, S = a ? shopOf(c, a) : null;
        if (a && S && stock(c, a, S).some((w) => w.tags.includes('light-source'))) shop = [x, y];
      }
      if (!shop || !D) continue;
      for (const o of c.inventory()) if (o.tags.includes('light-source') || o.tags.includes('torch')) c.transfer(o.id, c.invKey, c.key());
      r.game.player.pos = [shop[0], shop[1], 0];
      for (let h = 0; h < 24 && !c.actorHere(); h++) r.clock.advance(3e5);
      const L = c.world.dungeons.level(D, 1);
      r.game.player.quests = [{ id: 'q3', need: 'retrieve', actor: 'actor@0,0,0', actorName: 'Silae Vell', home: '0,0,0', epoch: 0, type: 'retrieve', state: 'open', target: L.entry + ',-1', warned: true, until: c.clock.now() + 1e12 }];
      const ls = r.game.command('look').lines;
      if (!c.actorHere()) continue;
      expect(text(ls)).toMatch(/Silae's trouble lies down in the dark, and \S+ sells/);
      expect(ls.flatMap((l) => l.opts ?? []).some((t) => t.startsWith('buy '))).toBe(true);
      return;
    }
    throw new Error('no shop selling a light near a dungeon');
  });
});
