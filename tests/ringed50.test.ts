/**
 * Version 50 (issue #307): a trouble below whose way in lies in a hazard is set aside a while and said once, not walked
 * into and led out of again and again; and the way up out of a level ringed by warnings is said as a way out (round 28:
 * "If you go on, go carefully: go up"), the trouble below set aside a while.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { HOT_WAY_V, jobParked } from '../systems/quests.js';
import { RINGED_V, wander } from '../engine/next.js';
import { ensureLife } from '../engine/life.js';
import type { Line } from '../engine/systems.js';
import type { QuestRecord } from '../engine/body.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const text = (ls: Line[]) => ls.map((l) => l.s).join(' ');
const taps = (ls: Line[]) => ls.flatMap((l) => l.opts ?? []);

/** The nearest dungeon, a lamp carried, and a job whose place is on its first level. */
function setup(fixedVersion?: number) {
  const r = newGame('moss', fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look', 'hints off']);
  const c = ctxOf(r.game);
  const [sx, sy] = c.world.regionCoords(...(c.world.start().slice(0, 2) as [number, number]));
  let D: import('../engine/dungeons.js').Dungeon | null = null;
  for (let rad = 1; rad < 10 && !D; rad++) for (let dx = -rad; dx <= rad && !D; dx++) for (let dy = -rad; dy <= rad; dy++) { const d = c.world.dungeons.inRegion(sx + dx, sy + dy); if (d) { D = d; break; } }
  if (!D) throw new Error('no dungeon');
  const L = c.world.dungeons.level(D, 1), far = [...L.cells].find((k) => k !== L.entry)!;
  ensureLife(c).hp = 9999;
  c.record({ op: 'spawn', id: 'lamp.1', kind: 'lantern', at: c.key(), v: c.version, source: 'test' });
  c.transfer('lamp.1', c.key(), c.invKey);
  const q: QuestRecord = { id: 'q1', need: 'retrieve-relic', actor: 'actor@0,0,0', actorName: 'Hohall Vane', home: '0,0,0', epoch: 0, type: 'retrieve', state: 'open', target: far + ',-1', until: c.clock.now() + 1e12 };
  r.game.player.quests = [q];
  return { ...r, c, q, D, L };
}

describe('version 50: a way in that is warned of', () => {
  it('gates at 50', () => { expect(HOT_WAY_V).toBe(50); expect(RINGED_V).toBe(50); });

  it('a way down that lies in a hazard sets the trouble aside and says so, with no way into it', () => {
    const { game, c, q, D } = setup();
    // the hazard: only the way down's own room
    const real = c.calendar.hazardAt.bind(c.calendar);
    c.calendar.hazardAt = ((x: number, y: number, z: number) => (x === D.x && y === D.y && z === 0 ? (real(x, y, z) ?? { id: 'wild-magic' }) : null)) as typeof c.calendar.hazardAt;
    game.player.pos = [D.x + 3, D.y, 0];
    const ls = game.command('look').lines;
    expect(text(ls)).toMatch(/Hohall's trouble lies in dangerous ground/);
    expect(taps(ls).some((t) => /hohall|^travel to the way down/.test(t))).toBe(false);
    expect(jobParked(c, q.target)).toBe(true);
  });

  it('ringed below by warnings, the way up is said as a way out and the trouble below is set aside', () => {
    const { game, c, q, L } = setup();
    const [ex, ey] = L.entry.split(',').map(Number) as [number, number];
    game.player.pos = [ex, ey, -1];
    const xs = c.world.exits(ex, ey, -1);
    game.player.signs = {};
    for (const d of ['n', 's', 'e', 'w', 'd'] as const) { const t = xs[d]?.to; if (t) game.player.signs[t.join(',')] = 1 as never; }
    const tu = xs.u?.to; if (tu) game.player.signs[tu.join(',')] = 1 as never;
    game.player.recent = ['wait'];
    const o = wander(c);
    expect(o?.cmd).toBe('go up');
    expect(o?.say).toMatch(/leave it for now/);
    expect(o?.say).not.toMatch(/If you go on/);
    expect(jobParked(c, q.target)).toBe(true);
  });

  it('before 50 the way up was said as going on', () => {
    const { game, c, L } = setup(RINGED_V - 1);
    const [ex, ey] = L.entry.split(',').map(Number) as [number, number];
    game.player.pos = [ex, ey, -1];
    const xs = c.world.exits(ex, ey, -1);
    game.player.signs = {};
    for (const d of ['n', 's', 'e', 'w', 'd', 'u'] as const) { const t = xs[d]?.to; if (t) game.player.signs[t.join(',')] = 1 as never; }
    game.player.recent = ['wait'];
    const o = wander(c);
    expect(o?.cmd).toBe('go up');
    expect(o?.say).toMatch(/If you go on/);
  });
});
