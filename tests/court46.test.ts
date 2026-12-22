/**
 * Version 46 (round 22 playtest, issue 182): a player seeking power is told after each job how many more its realm's
 * court asks, and is pointed to work in the realm they serve.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { needOf, POWER_V, type Need } from '../systems/quests.js';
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
  play(r.game, ['look', 'hints off']);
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
/** Take on a stolen thing's recovery and hand it back: the lines of the hand-over. */
function finish(v?: number, destiny = 'power') {
  const { game, c, a, n } = find('moss', 'recover', v);
  (game.player as unknown as { destiny: unknown }).destiny = { id: destiny, marks: {} };
  goTo(game, keyOf(a));
  play(game, ['talk', 'accept']);
  const q = game.player.quests!.find((x) => x.type === 'recover')!;
  ensureLife(c).hp = 9999;
  goTo(game, n.target!);
  c.transfer(q.item!, n.target!, c.invKey);
  goTo(game, keyOf(a));
  const it = c.world.object(q.item!)!;
  const s = game.command('give ' + it.noun + ' to ' + a.name.split(/[ ,]/)[0]!.toLowerCase()).lines.map((l) => l.s).join(' ');
  expect(q.state).toBe('done');
  return s;
}

describe('version 46: power keeps to one realm', () => {
  it('gates at 46', () => expect(POWER_V).toBe(46));
  it('a job done says what the realm\'s court still asks', () => {
    expect(finish()).toMatch(/court will hear you|court of .* will hear you now|waits only for its people/);
  });
  it('not for another destiny, nor before 46', () => {
    expect(finish(undefined, 'wealth')).not.toMatch(/will hear you|waits only/);
    expect(finish(POWER_V - 1)).not.toMatch(/will hear you|waits only/);
  });
});
