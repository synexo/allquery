/**
 * Version 48 (issue #158): on a job's level below ground, when the only way to it goes past something that would fight,
 * the step on is offered (saying so) rather than the job dropped, unless that room is one the player would likely lose in.
 * Round 18 dropped every job on level 2 of a shaft whose way went past a bat swarm.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { PAST_V } from '../systems/quests.js';
import { wayFor } from '../engine/game.js';
import { ensureLife } from '../engine/life.js';
import type { Line } from '../engine/systems.js';
import type { QuestRecord } from '../engine/body.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const text = (ls: Line[]) => ls.map((l) => l.s).join(' ');
const FIGHTS = (b: string) => !['wary', 'curious', 'tame'].includes(b);

/** A level with a room beyond something that fights: the player at the entry, the job past it, a lamp lit. */
function blocked(fixedVersion?: number) {
  for (const seed of ['moss', 'lantern', 'copper', 'allquery-1', 'playtest', 'quartz']) {
    const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
    play(r.game, ['look', 'hints off']);
    const c = ctxOf(r.game), now = c.clock.now();
    const [sx, sy] = c.world.regionCoords(...(c.world.start().slice(0, 2) as [number, number]));
    for (let dx = -4; dx <= 4; dx++) for (let dy = -4; dy <= 4; dy++) {
      const D = c.world.dungeons.inRegion(sx + dx, sy + dy);
      if (!D) continue;
      for (let n = 1; n <= D.depth; n++) {
        const L = c.world.dungeons.level(D, n), z = -n;
        if (L.door) continue;
        const [ex, ey] = L.entry.split(',').map(Number) as [number, number];
        const foe = (to: [number, number, number]) => c.creatures.creaturesAt(...to, now).some((k) => FIGHTS(k.def.behaviour));
        if (foe([ex, ey, z])) continue;
        for (const cell of L.cells) {
          const [tx, ty] = cell.split(',').map(Number) as [number, number];
          if (cell === L.entry || foe([tx, ty, z])) continue;
          if (wayFor(c.version, c.world, ex, ey, z, tx, ty, () => false, foe) || !wayFor(c.version, c.world, ex, ey, z, tx, ty)) continue;
          ensureLife(c).hp = 9999;
          r.game.player.pos = [ex, ey, z];
          c.record({ op: 'spawn', id: 'lamp.1', kind: 'lantern', at: c.key(), v: c.version, source: 'test' });
          c.transfer('lamp.1', c.key(), c.invKey);
          const q: QuestRecord = { id: 'q1', need: 'retrieve', actor: 'actor@0,0,0', actorName: 'Zeli Vell', home: '0,0,0', epoch: 0, type: 'retrieve', state: 'open', target: cell + ',' + z, until: c.clock.now() + 1e12 };
          r.game.player.quests = [q];
          return { ...r, c };
        }
      }
    }
  }
  throw new Error('no level with a room past something that fights');
}

describe('version 48: a way past something that fights, below', () => {
  it('gates at 48', () => expect(PAST_V).toBe(48));

  it.each([[48, true], [47, false]])('at version %i the step on is offered past it: %s', (v, offered) => {
    const { game } = blocked(v);
    // (things lying here are offered first: tap them, and the way on comes after)
    let cmd = 'wait', seen = '';
    for (let i = 0; i < 6 && !/goes past something that will fight/.test(seen); i++) {
      const ls = game.command(cmd).lines;
      seen = text(ls);
      const t = ls.flatMap((l) => l.opts ?? []);
      cmd = t.find((o) => o.startsWith('take ')) ?? 'wait';
    }
    expect(seen.includes('the only way there goes past something that will fight')).toBe(offered);
  });
});
