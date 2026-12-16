/**
 * Version 44 (round 17 playtests, issue 92): neighbours who want the same thing done (the same need at the same place)
 * share one job: once it is taken on, or done this week, for one of them, the others' is not taken on again.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { needOf, questId, SAME_JOB_V, type Need } from '../systems/quests.js';
import { realMsFor } from '../engine/clock.js';
import type { Actor } from '../engine/world.js';
import type { QuestRecord } from '../engine/body.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
const goTo = (g: Game, k: string) => { const [x, y, z] = xyz(k); g.player.pos = [x, y, z]; g.player.seen[k] = 1; };

function find(seed: string, fixedVersion?: number) {
  const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look', 'hints off']);
  const c = ctxOf(r.game), [sx, sy] = c.world.start();
  for (let d = 0; d < 14; d++) {
    for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
      const a = c.world.room(x, y, 0).actor;
      const n = a?.person ? needOf(c, a) : null;
      if (a && n && n.target && ['recover', 'retrieve', 'investigate'].includes(n.N.type) && !n.met && !n.failed && c.clock.now() < n.ends) return { ...r, c, a, n: n as Need };
    }
    r.clock.advance(realMsFor(24 * 60));
  }
  throw new Error('no job near the start of ' + seed);
}
/** The same job already on the player's hands for a neighbour. */
const neighbours = (c: Ctx, n: Need, state: QuestRecord['state']): QuestRecord => ({ id: 'other', need: n.N.id, actor: 'actor@9,9,0', actorName: 'Sifin Mell', home: '9,9,0', epoch: n.epoch, type: n.N.type, state, target: n.target, until: c.clock.now() + realMsFor(24 * 60 * 3) });

describe('version 44: one job for neighbours who want the same', () => {
  it('the version gate', () => expect(SAME_JOB_V).toBe(44));

  it('the same job already taken on for a neighbour is not taken on again', () => {
    const { game, c, a, n } = find('moss');
    game.player.quests = [neighbours(c, n, 'open')];
    goTo(game, keyOf(a));
    const talk = play(game, ['talk']).join(' ');
    expect(talk).toMatch(/same job you are already doing for Sifin/);
    expect(talk).not.toMatch(/Type accept/);
    const acc = play(game, ['accept']).join(' ');
    expect(acc).toMatch(/same job you are already doing for Sifin/);
    expect(game.player.quests!.some((q) => q.id === questId(n))).toBe(false);
  });

  it('nor one done for a neighbour this week', () => {
    const { game, c, a, n } = find('moss');
    game.player.quests = [neighbours(c, n, 'done')];
    goTo(game, keyOf(a));
    expect(play(game, ['accept']).join(' ')).toMatch(/already did for Sifin this week/);
  });

  it('before version 44 it could be taken twice', () => {
    const { game, c, a, n } = find('moss', 43);
    game.player.quests = [neighbours(c, n, 'open')];
    goTo(game, keyOf(a));
    play(game, ['accept']);
    expect(game.player.quests!.some((q) => q.id === questId(n))).toBe(true);
  });
});
