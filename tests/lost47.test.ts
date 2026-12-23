/**
 * Version 47 (#214): a job the walk has just given up on is left, not stepped toward a room at a time until it runs out.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { jobParked, needOf, owedHooks, STOPPED_V } from '../systems/quests.js';
import { GIVE_UP } from '../engine/route.js';
import { realMsFor } from '../engine/clock.js';
import { ensureLife } from '../engine/life.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
type Line = { t: string; s?: string; opts?: string[] };

function taken(seed: string, fixedVersion?: number) {
  const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look', 'hints off']);
  const c = ctxOf(r.game), [sx, sy] = c.world.start();
  for (let d = 0; d < 20; d++) {
    for (let x = sx - 20; x <= sx + 20; x++) for (let y = sy - 20; y <= sy + 20; y++) {
      const a = c.world.room(x, y, 0).actor;
      const n = a?.person ? needOf(c, a) : null;
      if (!a || !n || n.met || n.failed || c.clock.now() >= n.ends || !['rescue', 'recover', 'cull'].includes(n.N.type) || !n.target) continue;
      r.game.player.pos = [x, y, 0];
      play(r.game, ['talk', 'accept']);
      const q = r.game.player.quests?.find((q) => q.state === 'open');
      if (!q?.target) continue;
      // stand five rooms off the trouble, out of town
      const [tx, ty] = xyz(q.target);
      for (const [dx, dy] of [[5, 0], [-5, 0], [0, 5], [0, -5]] as const) {
        const k = (tx + dx) + ',' + (ty + dy) + ',0';
        if (c.world.room(tx + dx, ty + dy, 0).settlement) continue;
        r.game.player.pos = xyz(k); r.game.player.seen[k] = 1;
        return { ...r, c, q };
      }
    }
    r.clock.advance(realMsFor(24 * 60));
  }
  throw new Error('no job near the start of ' + seed);
}
const toward = (ls: Line[]) => ls.some((l) => /trouble/.test(l.s ?? '') && (l.opts ?? []).some((o) => /^(go|travel to) /.test(o)));

describe('version 47: a way given up on is left', () => {
  it('the version gate', () => expect(STOPPED_V).toBe(47));

  it('with the walk given up on the trouble, no step toward it is offered', () => {
    const { game, c, q } = taken('lantern');
    ensureLife(c).hp = 9999;
    const before = game.command('wait').lines as Line[];
    expect(toward(before), before.map((l) => l.s).join('\n')).toBe(true);
    game.player.goes = [q.target!, 5, GIVE_UP];
    const after = game.command('wait').lines as Line[];
    expect(toward(after), after.map((l) => l.s).join('\n')).toBe(false);
  });

  it('before 47 the step is still offered', () => {
    const { game, c, q } = taken('lantern', 46);
    ensureLife(c).hp = 9999;
    game.player.goes = [q.target!, 5, GIVE_UP];
    expect(toward(game.command('wait').lines as Line[])).toBe(true);
  });
});

describe('version 47: a trouble below parked for going round stays parked from the surface (#210)', () => {
  for (const v of [undefined, 46]) it(v ? 'before 47, another park brings it back' : 'another park after it doesn\'t bring it back', () => {
    const { game } = newGame('lantern', v ? { fixedVersion: v } : {});
    play(game, ['look', 'hints off']);
    const c = ctxOf(game), [sx, sy] = c.world.start();
    const at = sx + ',' + sy + ',-1';
    game.player.parked = ['below:' + c.world.regionCoords(sx, sy).join(','), game.player.turn];
    game.command('wait');
    expect(jobParked(c, at)).toBe(true);
    game.player.parked = ['0,0,0', game.player.turn];
    game.command('wait');
    expect(jobParked(c, at)).toBe(!v);
  });
});

describe('version 47: a bounty owed is collected before another job is walked to (#215)', () => {
  for (const v of [undefined, 46]) it(v ? 'before 47 the job\'s way is still offered' : 'the job\'s way is said, not offered, while a bounty is owed', () => {
    const { game, c, q } = taken('lantern', v);
    ensureLife(c).hp = 9999;
    expect(toward(game.command('wait').lines as Line[])).toBe(true);
    const hook = () => true;
    owedHooks.push(hook);
    try {
      const ls = game.command('wait').lines as Line[];
      expect(toward(ls)).toBe(!!v);
      // a job about to run out still comes first
      q.warned = true;
      expect(toward(game.command('wait').lines as Line[])).toBe(true);
    } finally { owedHooks.splice(owedHooks.indexOf(hook), 1); }
  });
});
