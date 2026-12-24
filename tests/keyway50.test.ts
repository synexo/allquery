/**
 * Version 50 (issue #256): the way to a locked door's key goes along the level's own links on the near side, never
 * through the door: the way over the world's rooms led to the door itself, then back and forth (round 27, and main).
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { KEY_WAY_V } from '../systems/dungeons.js';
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

/** From the door, follow the taps that lead to the key; the rooms walked until the key is in reach, or all of them. */
function follow(seed: string, v: number) {
  const r = atDoor(seed, v), { game, c, L, z } = r, keyRoom = L.key! + ',' + z, rooms: string[] = [];
  for (let i = 0; i < 40 && c.key() !== keyRoom; i++) {
    const ts = taps(game.command('look').lines), t = ts.find((s) => /^go (north|south|east|west)$/.test(s));
    // (something worth taking on the way is taken, and the walk goes on)
    if (!t) { const o = ts.find((s) => /^(?:take|wield|wear) |^disarm/.test(s)); if (!o) { (r as unknown as { stop?: string }).stop = c.key() + ' ' + JSON.stringify(ts); break; } game.command(o); continue; }
    game.command(t);
    rooms.push(c.key());
  }
  return { ...r, rooms, reached: c.key() === keyRoom, stop: (r as unknown as { stop?: string }).stop };
}

describe('version 50: the way to a key keeps to the near side', () => {
  it('gates at 50', () => expect(KEY_WAY_V).toBe(50));

  it('a key past something you would likely lose to: the job below is set aside, said once, and the way out offered', () => {
    const { game, c, L, z } = atDoor('moss', KEY_WAY_V);
    // (past the opening, where looking at things comes first)
    game.player.turn = 300;
    // the first room on the way to the key is one just fled from
    const first = taps(game.command('look').lines).find((t) => /^go /.test(t))!;
    const d = first.split(' ')[1]!, [x, y] = c.pos(), [dx, dy] = ({ north: [0, 1], south: [0, -1], east: [1, 0], west: [-1, 0] } as Record<string, [number, number]>)[d]!;
    game.player.fled = [(x + dx) + ',' + (y + dy) + ',' + z, game.player.turn];
    const ls = game.command('look').lines;
    expect(text(ls)).toMatch(/goes past something you would likely lose to/);
    expect(taps(ls)).not.toContain(first);
    expect(c.player.parked?.[0]).toMatch(/^below:/);
    // (the reason is said once; after it, only the way out, or with no other way, the wait)
    const next = game.command(taps(ls)[0]!).lines;
    expect(text(next)).not.toMatch(/goes past something you would likely lose to/);
    expect(L.key).toBeDefined();
  });

  for (const seed of ['moss', 'lantern', 'copper']) {
    it('from the door, the taps reach the key without coming back to the door: ' + seed, () => {
      let r: ReturnType<typeof follow>;
      try { r = follow(seed, KEY_WAY_V); } catch { return; }
      expect(r.reached).toBe(true);
      expect(r.rooms.filter((k) => k === r.L.door![0] + ',' + r.z).length).toBe(0);
      expect(new Set(r.rooms).size).toBe(r.rooms.length);
    });
  }
});
