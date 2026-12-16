/**
 * Version 42 (round 17 playtest issues #75, #76, #97, #125): a death ends the turn. A flee or a walk under way goes no
 * further, no tap offered before it stands, nothing more of the turn falls on the one brought back (no fine on the cot),
 * the healers wake you where nothing that fights is in the room and spare you a few turns, and the picture is of where
 * the turn ends.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { die, GRACE_TURNS, REVIVE_V } from '../engine/life.js';
import { staleBeforeDeath, type GameContext } from '../engine/game.js';
import { messagesFor } from '../engine/session.js';
import type { Line } from '../engine/systems.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;

describe('version 42: a death ends the turn', () => {
  it('gates at 42 and has the walk line', () => {
    expect(REVIVE_V).toBe(42);
    const { game } = newGame('revive-1');
    play(game, ['look']);
    expect(ctx(game).world.phrases('walk.fell')[0]).toContain('{place}');
  });

  it('after a death nothing more of the turn moves you; before version 42 it did', () => {
    for (const v of [REVIVE_V, REVIVE_V - 1]) {
      const { game } = newGame('revive-2', v === REVIVE_V ? {} : { fixedVersion: v });
      play(game, ['look']);
      const c = ctx(game);
      die(c, 'to a test');
      const at = c.key(), ways = Object.keys(c.world.exits(...c.pos())).filter((d) => d !== 'u' && d !== 'd' && c.world.exits(...c.pos())[d]!.to);
      expect(ways.length).toBeGreaterThan(0);
      const res = c.move(ways[0]!);
      if (v >= REVIVE_V) { expect(res).toEqual([]); expect(c.key()).toBe(at); expect(c.diedNow()).toBe(true); }
      else expect(c.key()).not.toBe(at);
    }
  });

  it('a new command starts afresh', () => {
    const { game } = newGame('revive-3');
    play(game, ['look']);
    const c = ctx(game);
    die(c, 'to a test');
    play(game, ['look']);
    expect(c.diedNow()).toBe(false);
  });

  it('wakes you with grace, holding nothing ready, where nothing that fights is in the room', () => {
    for (const seed of ['revive-4', 'revive-5', 'revive-6']) {
      const { game } = newGame(seed);
      play(game, ['look']);
      const c = ctx(game);
      c.player.equipped = { wield: 'nothing' };
      die(c, 'to a test');
      expect(c.player.grace).toBe(c.player.turn + GRACE_TURNS);
      expect(c.player.equipped).toEqual({});
      expect(c.player.body!.hp).toBeGreaterThan(0);
      const [x, y, z] = c.pos();
      const fights = c.creatures.creaturesAt(x, y, z, c.clock.now()).filter((k) => k.def.behaviour === 'predator' || k.def.behaviour === 'territorial');
      expect(fights).toEqual([]);
    }
  });

  it('drops taps and suggestions shown before the death, and keeps what came after', () => {
    const out: Line[] = [
      { t: 'suggest', s: 'You could try: accept.', opts: ['accept'] },
      { t: 'hint', s: 'Type quests to see.', opts: ['quests'] },
      { t: 'text', s: 'A rat bites.' },
      { t: 'event', s: 'You die, to a rat.' },
      { t: 'suggest', s: 'You could try: rest.', opts: ['rest'] },
    ];
    staleBeforeDeath(out);
    expect(out.map((l) => l.s)).toEqual(['Type quests to see.', 'A rat bites.', 'You die, to a rat.', 'You could try: rest.']);
    expect(out[0]!.opts).toBeUndefined();
    expect(out[3]!.opts).toEqual(['rest']);
  });

  it('puts the picture before the words of the room the turn ends in', () => {
    const { game } = newGame('revive-7');
    play(game, ['look']);
    const lines: Line[] = [
      { t: 'title', s: 'Where you fell' }, { t: 'exits', s: 'You can go north.' },
      { t: 'event', s: 'You die, to a rat.' },
      { t: 'title', s: 'Where you wake' }, { t: 'exits', s: 'You can go south.' },
    ];
    const { messages } = messagesFor(game, lines);
    const i = messages.findIndex((m) => m.kind === 'scene');
    expect(i).toBeGreaterThan(0);
    expect((messages[i + 1] as { text: string }).text).toBe('Where you wake');
    expect(messages.filter((m) => m.kind === 'scene').length).toBe(1);
  });
});
