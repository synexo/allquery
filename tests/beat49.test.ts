/**
 * Version 49 (round 28, #319, step 2): beats that act. On the beat's turn, and in a drift whose destiny has nothing to
 * offer, a set piece the world already has near is offered, for power and renown: a world event's role here, or someone
 * near with work, said with what it brings the aim, while no job is open.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { PIECE_V, beatPiece, pieceFor, type DestinyState } from '../systems/destiny.js';
import { limits } from '../engine/life.js';
import { roleHere } from '../systems/events.js';
import { SHUT_ALL_V, nextHooks, offerNext, type Offer } from '../engine/next.js';
import type { Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;
type QuestRecord = NonNullable<GameContext['player']['quests']>[number];
type Me = { destiny?: DestinyState & { beat?: number } };

/** A game in a start town at v49, with power chosen, where someone near has work (and no world event is here). */
function nearWork() {
  for (let i = 0; i < 40; i++) {
    const { game } = newGame('beat49-' + i, { startInTown: true });
    play(game, ['look', 'destiny power']);
    const c = ctx(game);
    if (/^(?:travel to|go) /.test(pieceFor(c, 'power')?.cmd ?? '')) return { game, c, s: (c.player as Me).destiny! };
  }
  throw new Error('no town with work near');
}

describe('version 49: beats that act', () => {
  it('gates at 49', () => { expect(PIECE_V).toBe(49); });

  it('offers a world event\'s role here first', () => {
    for (let i = 0; i < 12; i++) {
      const { game } = newGame('beat49-' + i, { startInTown: true });
      play(game, ['look', 'destiny renown']);
      const c = ctx(game);
      if (roleHere(c)) { expect(pieceFor(c, 'renown')!.cmd).toBe('lend a hand'); expect(pieceFor(c, 'skill')).toBeNull(); return; }
    }
    throw new Error('no world event in these towns');
  });

  it('offers someone near with work, said with what it brings the aim', () => {
    const { c } = nearWork();
    const o = pieceFor(c, 'power')!;
    expect(o.cmd).toMatch(/^(?:travel to|go) /);
    expect(o.say).toMatch(/service its court counts\..* You could try: /);
    expect(pieceFor(c, 'renown')!.say).toMatch(/people tell of/);
    // a set piece only delays a trade, purchases or a household: no piece for them
    expect(pieceFor(c, 'wealth')).toBeNull();
    expect(pieceFor(c, 'skill')).toBeNull();
    expect(pieceFor(c, 'lineage')).toBeNull();
  });

  it('points to no more work while a job is open, nor in a game before 49', () => {
    const { c } = nearWork();
    c.player.quests = [{ id: 'q0', state: 'open' } as unknown as QuestRecord];
    expect(pieceFor(c, 'power')).toBeNull();
    const { c: c2 } = nearWork();
    (c2 as { version: number }).version = 48;
    expect(pieceFor(c2, 'power')).toBeNull();
  });

  it('comes on the beat\'s own turn only, and not to someone hurt', () => {
    const { c, s } = nearWork();
    c.player.turn = 500;
    s.beat = 499;
    expect(beatPiece(c)).toBeNull();
    s.beat = 500;
    expect(beatPiece(c)).not.toBeNull();
    c.player.body!.hp = Math.floor(limits(c).hp / 2);
    expect(beatPiece(c)).toBeNull();
  });

  it('on the beat, points the way to someone near with work, and a journey there walks', () => {
    for (let i = 0; i < 40; i++) {
      const { game } = newGame('beat49-' + i, { startInTown: true });
      play(game, ['look', 'destiny renown']);
      const c = ctx(game), s = (c.player as Me).destiny!;
      c.player.turn = 400; s.chose = 2; s.marks = {}; delete s.beat;
      // (not in a drift, where the destiny's own offer would come first)
      (s as { pressed?: unknown }).pressed = { from: 400, n: 0 };
      // (and with nobody of the home country left to come by on a wait: version 51's visits would answer it first)
      const here = c.world.places.settlementAt(c.pos()[0], c.pos()[1])?.s.id;
      ((c.player as { scenes?: Record<string, unknown> }).scenes ??= {}).stay = { town: here, turn: 400, n: 99 };
      const out = game.command('wait').lines;
      if (!c.player.aim) continue;
      expect(s.beat).toBe(c.player.turn);
      const tap = out.filter((l) => l.opts?.length).pop();
      expect(tap?.s).toMatch(/people tell of/);
      if (!/^travel to /.test(tap!.opts![0]!)) continue;
      const at = c.key();
      play(game, [tap!.opts![0]!]);
      expect(c.key()).not.toBe(at);
      return;
    }
    throw new Error('no beat pointed to work far enough off to travel');
  });

  it('never offers a step that just refused, even one a hook keeps (version 49)', () => {
    expect(SHUT_ALL_V).toBe(49);
    const { game } = newGame('beat49-shut', { startInTown: true });
    play(game, ['look']);
    const c = ctx(game);
    c.player.turn = 400;
    const dir = Object.keys(c.world.exits(...c.pos())).find((d) => ['n', 's', 'e', 'w'].includes(d))!;
    const cmd = 'go ' + ({ n: 'north', s: 'south', e: 'east', w: 'west' } as Record<string, string>)[dir]!;
    const hook = (): Offer => ({ cmd, keep: true, say: 'A trouble lies that way. You could try: ' + cmd + '.' });
    nextHooks.unshift(hook);
    try {
      const taps = () => { const out: Line[] = [{ t: 'text', s: 'You wait.' }]; offerNext(c, null, out); return out.flatMap((l) => l.opts ?? []); };
      const before = taps();
      expect(before).toContain(cmd);
      c.player.shut = [c.key(), [dir]];
      expect(taps()).not.toContain(cmd);
    } finally { nextHooks.splice(nextHooks.indexOf(hook), 1); }
  });
});
