/**
 * Version 45 (round 20 playtest, issue 172): a job whose thing is carried is pointed at however far off home is, not
 * only on its last day.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { CARRY_V, needOf, POINT_RANGE, type Need } from '../systems/quests.js';
import { ensureLife } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import type { Actor } from '../engine/world.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
const goTo = (g: Game, k: string) => { const [x, y, z] = xyz(k); g.player.pos = [x, y, z]; g.player.seen[k] = 1; };

function find(seed: string, type: string, fixedVersion?: number) {
  const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look']);
  const c = ctxOf(r.game), [sx, sy] = c.world.start();
  for (let d = 0; d < 14; d++) {
    for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
      const a = c.world.room(x, y, 0).actor;
      const n = a?.person ? needOf(c, a) : null;
      if (a && n && n.N.type === type && !n.met && !n.failed && c.clock.now() < n.ends) return { ...r, c, a, n: n as Need };
    }
    r.clock.advance(realMsFor(24 * 60));
  }
  throw new Error('no ' + type + ' need near the start of ' + seed);
}
/** A surface room further from home than a job's way is usually shown. */
function far(c: Ctx, home: string): string {
  const [x, y] = xyz(home);
  for (let d = POINT_RANGE * 2 + 2; d < POINT_RANGE * 2 + 12; d++) for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d]] as const) {
    const rm = c.world.room(x + dx, y + dy, 0);
    if (rm.exists && !rm.actor) return (x + dx) + ',' + (y + dy) + ',0';
  }
  throw new Error('nowhere far from ' + home);
}

describe('version 45: a carried job is pointed at from afar', () => {
  it('gates at 45', () => expect(CARRY_V).toBe(45));

  for (const v of [CARRY_V, CARRY_V - 1]) it((v === CARRY_V ? 'shows' : 'before 45 does not show') + ' the way home with the thing in the pack', () => {
    const { game, c, a, n } = find('moss', 'recover', v === CARRY_V ? undefined : v);
    goTo(game, keyOf(a));
    play(game, ['hints off', 'talk', 'accept']);
    const q = game.player.quests!.find((x) => x.type === 'recover')!;
    ensureLife(c).hp = 9999;
    goTo(game, n.target!);
    c.transfer(q.item!, n.target!, c.invKey);
    goTo(game, far(c, keyOf(a)));
    const said = game.command('look').lines.map((l) => l.s + ' ' + (l.opts ?? []).join(' ')).join(' ');
    const first = a.name.split(/[ ,]/)[0]!;
    if (v >= CARRY_V) expect(said).toContain(first + '\'s home');
    else expect(said).not.toContain(first + '\'s home');
  });
});
