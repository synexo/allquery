/**
 * Version 46 (round 24 playtest, issue 187): neighbours with the same need ask it in different words, and the same
 * person asks in the same words each time.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { ASK_V, needOf } from '../systems/quests.js';
import { realMsFor } from '../engine/clock.js';
import type { Actor } from '../engine/world.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
const goTo = (g: Game, k: string) => { const [x, y, z] = xyz(k); g.player.pos = [x, y, z]; g.player.seen[k] = 1; };

/** Two people near the start with the same open need, on the same day. */
function pair(seed: string, fixedVersion?: number) {
  const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look', 'hints off']);
  const c = ctxOf(r.game), [sx, sy] = c.world.start();
  for (let d = 0; d < 21; d++) {
    const by = new Map<string, Actor>();
    for (let x = sx - 40; x <= sx + 40; x++) for (let y = sy - 40; y <= sy + 40; y++) {
      const a = c.world.room(x, y, 0).actor;
      const n = a?.person ? needOf(c, a) : null;
      if (!a || !n || n.met || n.failed || c.clock.now() >= n.ends) continue;
      const other = by.get(n.N.id);
      if (other) return { ...r, c, a: other, b: a };
      by.set(n.N.id, a);
    }
    r.clock.advance(realMsFor(24 * 60));
  }
  throw new Error('no two people with the same need near the start of ' + seed);
}
const ask = (g: Game, a: Actor) => { goTo(g, keyOf(a)); return g.command('talk').lines.filter((l) => l.t === 'npc').map((l) => l.s).join(' '); };
const words = (s: string) => s.replace(/^[^:]*: "/, '').replace(/".*$/s, '');

describe('version 46: needs asked in more than one wording', () => {
  it('gates at 46', () => expect(ASK_V).toBe(46));

  it('two people with the same need ask in different words, and each keeps their own', () => {
    const { game, a, b } = pair('moss');
    const first = ask(game, a), second = ask(game, b);
    const wa = words(first.split(a.name.split(/[ ,]/)[0]! + ': "').pop()!), wb = words(second.split(b.name.split(/[ ,]/)[0]! + ': "').pop()!);
    expect(wa).not.toBe(wb);
    const again = ask(game, a);
    expect(words(again.split(a.name.split(/[ ,]/)[0]! + ': "').pop()!)).toBe(wa);
  });

  it('before 46 the need is asked in its own words', () => {
    const { game, c, a } = pair('moss', ASK_V - 1);
    const n = needOf(c, a)!;
    expect(ask(game, a)).toContain(n.N.ask.split('{')[0]!.slice(0, 20));
  });
});
