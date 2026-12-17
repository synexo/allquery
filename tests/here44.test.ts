/**
 * Version 44 (round 16 and 17 playtests, issues 121 to 124): words with whoever is here. Someone you were just talking
 * with who goes out as the hour turns still takes your answer; thanks from someone far off come as word sent; someone you
 * took on work for greets you as a returning hand; and a shopkeeper home for the night is said to be here, not gone.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { HERE_V, needOf, questId, type Need } from '../systems/quests.js';
import { OPEN_V, shopOf } from '../systems/town.js';
import { whereabouts } from '../engine/schedule.js';
import { realMsFor } from '../engine/clock.js';
import type { Actor } from '../engine/world.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
const goTo = (g: Game, k: string) => { const [x, y, z] = xyz(k); g.player.pos = [x, y, z]; g.player.seen[k] = 1; };
const SEEDS = ['moss', 'fern', 'ash', 'reed', 'oak', 'tide', 'stone', 'heather'];
const HALF_HOUR = realMsFor(30);

/** A person near the start, with an open need of one of `types`, who is in now. */
function find(seed: string, types: string[], fixedVersion?: number, goesOut = false) {
  const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look', 'hints off']);
  const c = ctxOf(r.game), [sx, sy] = c.world.start();
  for (let d = 0; d < 48 * 6; d++) {
    for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
      const a = c.world.room(x, y, 0).actor;
      if (!a?.person) continue;
      if (goesOut && !(['night', 'dawn', 'day', 'dusk'] as const).some((p) => !['home', 'work'].includes(whereabouts(c.registry, a.person, p)))) continue;
      const n = needOf(c, a);
      if (!n || !types.includes(n.N.type) || n.met || n.failed || c.clock.now() + realMsFor(24 * 60) >= n.ends) continue;
      goTo(r.game, keyOf(a));
      if (c.actorHere()?.id === a.id) return { ...r, c, a, n: n as Need };
    }
    r.clock.advance(HALF_HOUR);
  }
  if (goesOut) return null;
  throw new Error('no one near the start of ' + seed);
}

/** Advance the clock until the person here goes out (at most two days); false if they never do. */
function untilOut(r: { clock: { advance: (ms: number) => void } }, c: Ctx, a: Actor): boolean {
  for (let i = 0; i < 96; i++) { if (c.actorHere()?.id !== a.id) return true; r.clock.advance(HALF_HOUR); }
  return false;
}

describe('version 44: words with whoever is here', () => {
  it('the version gates', () => { expect(HERE_V).toBe(44); expect(OPEN_V).toBe(44); });

  it('someone just spoken with who goes out still takes your answer', () => {
    for (const seed of SEEDS) {
      const r = find(seed, ['lost-animal', 'fetch', 'cull', 'investigate', 'recover', 'retrieve', 'deliver', 'repair', 'guard'], undefined, true);
      if (!r) continue;
      play(r.game, ['talk']);
      if (!untilOut(r, r.c, r.a)) continue;
      const out = play(r.game, ['accept']).join(' ');
      expect(out).not.toMatch(/nobody here asking/);
      expect(r.game.player.quests!.some((q) => q.id === questId(r.n))).toBe(true);
      return;
    }
    throw new Error('nobody went out');
  });

  it('but without having just spoken with them there is nobody to answer', () => {
    for (const seed of SEEDS) {
      const r = find(seed, ['lost-animal', 'fetch', 'cull', 'investigate', 'recover', 'retrieve', 'deliver', 'repair', 'guard'], undefined, true);
      if (!r) continue;
      play(r.game, ['talk', 'inventory']);
      if (!untilOut(r, r.c, r.a)) continue;
      expect(play(r.game, ['accept']).join(' ')).toMatch(/nobody here asking/);
      return;
    }
    throw new Error('nobody went out');
  });

  it('before version 44 the one who went out could not hear it', () => {
    for (const seed of SEEDS) {
      const r = find(seed, ['lost-animal', 'fetch', 'cull', 'investigate', 'recover', 'retrieve', 'deliver', 'repair', 'guard'], 43, true);
      if (!r) continue;
      play(r.game, ['talk']);
      if (!untilOut(r, r.c, r.a)) continue;
      expect(play(r.game, ['accept']).join(' ')).toMatch(/nobody here asking/);
      return;
    }
    throw new Error('nobody went out');
  });

  it('a letter delivered far from its sender: word of it reaches them, and they do not speak', () => {
    const { game, c, a } = find('moss', ['deliver'])!;
    play(game, ['accept']);
    const q = game.player.quests!.find((x) => x.actor === a.id && x.type === 'deliver')!;
    expect(q).toBeTruthy();
    goTo(game, q.target!);
    const out = play(game, ['give letter to ' + q.targetName!.split('|')[0]!.split(/[ ,]/)[0]!.toLowerCase()]).join(' ');
    if (!/breaks the seal/.test(out)) throw new Error('not delivered: ' + out);
    expect(out).toMatch(/Word of it reaches/);
    expect(out).not.toMatch(new RegExp(a.name.split(/[ ,]/)[0] + ': "'));
    expect(c.actorHere()?.id).not.toBe(a.id);
  });

  it('someone you took on work for greets you as a returning hand, not a stranger', () => {
    const { game, a } = find('moss', ['lost-animal', 'fetch', 'cull', 'investigate', 'recover', 'retrieve', 'deliver', 'repair'])!;
    play(game, ['accept', 'look']);
    const out = play(game, ['talk']).join(' ');
    expect(out).toMatch(new RegExp(a.name.split(/[ ,]/)[0] + ' looks up\\. "(You\'re back|Ah, it\'s you|There you are)'));
  });

  it('a shopkeeper home for the night is here, not trading, and wares is not offered', () => {
    const r = newGame('moss');
    play(r.game, ['look', 'hints off']);
    const c = ctxOf(r.game), [sx, sy] = c.world.start();
    for (let d = 0; d < 96; d++) {
      for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
        const a = c.world.room(x, y, 0).actor;
        if (!a?.person || !shopOf(c, a)) continue;
        goTo(r.game, keyOf(a));
        if (c.actorHere()?.id !== a.id || whereabouts(c.registry, a.person, c.phase()) === 'work') continue;
        const talk = play(r.game, ['talk']);
        expect(talk.join(' ')).not.toMatch(/wares to see what they sell/);
        const w = play(r.game, ['wares']).join(' ');
        expect(w).toMatch(/is here, but isn't trading at this hour/);
        expect(w).not.toMatch(/Nobody knows where/);
        return;
      }
      r.clock.advance(HALF_HOUR);
    }
    throw new Error('no shopkeeper at home near the start');
  });
});
