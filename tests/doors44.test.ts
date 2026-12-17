/**
 * Version 44 (round 17 playtests, issue 71): a locked door below ground that stands between the player and a job is
 * met with its key. With the key at the door, `unlock` is offered; without it, the way to where the key lies, and
 * `take` there; with no key to be had, the job below waits a while.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { KEY_DOOR_V } from '../systems/dungeons.js';
import { linkKey } from '../engine/dungeons.js';
import { isParked } from '../engine/next.js';
import { ensureLife } from '../engine/life.js';
import type { Line } from '../engine/systems.js';
import type { QuestRecord } from '../engine/body.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const taps = (ls: Line[]) => ls.flatMap((l) => l.opts ?? []);
const text = (ls: Line[]) => ls.map((l) => l.s).join(' ');

/** A game at this version, on level 2 of the nearest dungeon, with a job past its door and a lantern lit. */
function atDoor(seed: string, fixedVersion: number) {
  const r = newGame(seed, { fixedVersion });
  play(r.game, ['look', 'hints off']);
  const c = ctxOf(r.game);
  const [sx, sy] = c.world.regionCoords(...(c.world.start().slice(0, 2) as [number, number]));
  let D: import('../engine/dungeons.js').Dungeon | null = null;
  for (let rad = 2; rad < 10 && !D; rad++) for (let dx = -rad; dx <= rad && !D; dx++) for (let dy = -rad; dy <= rad; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
    const d = c.world.dungeons.inRegion(sx + dx, sy + dy);
    if (d && d.depth >= 2) { D = d; break; }
  }
  if (!D) throw new Error('no dungeon near the start of ' + seed);
  const n = 2, z = -n, L = c.world.dungeons.level(D, n);
  ensureLife(c).hp = 9999;
  const put = (k: string) => { const [x, y] = k.split(',').map(Number) as [number, number]; r.game.player.pos = [x, y, z]; r.game.player.seen[k + ',' + z] = 1; };
  put(L.door![0]);
  c.record({ op: 'spawn', id: 'lamp.1', kind: 'lantern', at: c.key(), v: c.version, source: 'test' });
  c.transfer('lamp.1', c.key(), c.invKey);
  const past = L.door![1] + ',' + z;
  const q: QuestRecord = { id: 'q1', need: 'retrieve', actor: 'actor@0,0,0', actorName: 'Ada Vell', home: '0,0,0', epoch: 0, type: 'retrieve', state: 'open', target: past, until: c.clock.now() + 1e12 };
  r.game.player.quests = [q];
  return { ...r, c, D, L, z, put };
}

describe('a locked door below meets its key (version 44)', () => {
  it('the version gate', () => expect(KEY_DOOR_V).toBe(44));

  it('without the key, the way to the key, then take it there, then unlock at the door', () => {
    const { game, c, D, L, z, put } = atDoor('moss', 44);
    const keyRoom = L.key! + ',' + z;
    const first = game.command('look').lines;
    const t1 = taps(first);
    expect(text(first)).toMatch(/its key lies back this way/);
    expect(t1[0]).toMatch(/^go (north|south|east|west)$/);
    put(L.key!);
    const there = game.command('look').lines;
    expect(c.key()).toBe(keyRoom);
    expect(taps(there)[0]).toMatch(/^take /);
    play(game, [taps(there)[0]!]);
    expect(c.inventory().some((t) => t.kind === D.def.key)).toBe(true);
    put(L.door![0]);
    const at = game.command('look').lines;
    expect(taps(at)[0]).toMatch(/^unlock /);
    expect(text(at)).toMatch(/You have the key/);
    play(game, [taps(at)[0]!]);
    expect(text(game.command('look').lines)).toMatch(/ is open\./);
  });

  it('with the key away from the door, the way to the door', () => {
    const { game, c, D, L, z, put } = atDoor('moss', 44);
    put(L.key!);
    play(game, ['take ' + D.def.key]);
    expect(c.inventory().some((t) => t.kind === D.def.key)).toBe(true);
    // a room next to the door on its near side
    const [dx, dy] = L.door![0].split(',').map(Number) as [number, number];
    const next = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([ax, ay]) => (dx + ax!) + ',' + (dy + ay!)).find((k) => k !== L.door![1] && L.cells.has(k) && L.links.has(linkKey(k, L.door![0])))!;
    expect(next).toBeTruthy();
    put(next);
    const t = taps(game.command('look').lines)[0] ?? '';
    expect(t).toMatch(/^go (north|south|east|west)$/);
    play(game, [t]);
    expect(c.key()).toBe(L.door![0] + ',' + z);
  });

  it('with no key to be had, the job below waits', () => {
    const { game, c, D, L, z } = atDoor('moss', 44);
    // the key is gone: someone else carried it off
    const kid = L.key! + ',' + z + '#dk';
    c.record({ op: 'move', id: kid, from: L.key! + ',' + z, to: 'decay' });
    game.command('look');
    expect(isParked(c, game.player.quests![0]!.target)).toBe(true);
    expect(c.inventory().some((t) => t.kind === D.def.key)).toBe(false);
  });

  it('before version 44 nothing changes: no unlock or key offered at the door', () => {
    const { game } = atDoor('moss', 43);
    const ls = game.command('look').lines;
    expect(text(ls)).not.toMatch(/its key lies back this way|You have the key/);
  });
});
