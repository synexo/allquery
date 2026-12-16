/**
 * Version 41 (round 16 playtest reviews): a full hand of jobs is said so and taking on another isn't the first tap,
 * the letter given is the one meant for the person here, a boat dragged over land meets no pirates, and with no guns
 * aboard `fire` isn't offered.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { TIDY_V } from '../engine/next.js';
import { needOf, questTalk, BUSY } from '../systems/quests.js';
import { realMsFor } from '../engine/clock.js';
import type { GameContext } from '../engine/game.js';
import type { Actor } from '../engine/world.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;

/** A person near the start with a need that can still be taken on. */
function asker(seed: string, fixedVersion?: number) {
  const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look']);
  const c = ctx(r.game), [sx, sy] = c.world.start();
  for (let d = 0; d < 12; d++) {
    for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
      const a = c.world.room(x, y, 0).actor as Actor | undefined;
      const n = a?.person ? needOf(c, a) : null;
      if (a && n && !n.met && !n.failed && c.clock.now() < n.ends) return { c, a };
    }
    r.clock.advance(realMsFor(24 * 60));
  }
  throw new Error('nobody with a need near the start of ' + seed);
}

describe('version 41: tidier play', () => {
  it('gates at 41 and has the busy line', () => {
    expect(TIDY_V).toBe(41);
    const { game } = newGame('tidy-1');
    play(game, ['look']);
    expect(ctx(game).world.phrases('quest.busy')[0]).toContain('{n}');
  });

  it('with a full hand of jobs, someone asking for help says so', () => {
    for (const v of [TIDY_V, TIDY_V - 1]) {
      const { c, a } = asker('lantern', v === TIDY_V ? undefined : v);
      const fake = Array.from({ length: BUSY }, (_, i) => ({ id: 'fake:' + i, need: 'x', actor: 'actor@0,0,0', actorName: 'Someone', home: '0,0,0', epoch: 0, type: 'deliver', state: 'open', until: c.clock.now() + realMsFor(60 * 24) }));
      c.player.quests = fake as typeof c.player.quests;
      const text = questTalk(c, a).map((l) => l.s).join(' ');
      if (v >= TIDY_V) { expect(text).toContain('You already have ' + BUSY + ' jobs'); expect(text).not.toContain('Type accept to take it on'); }
      else expect(text).toContain('Type accept to take it on');
    }
  });
});
