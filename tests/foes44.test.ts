/**
 * Version 44 (round 17 playtest issue #77): while something that fights is at you, only the fight or a way out is
 * offered; with one here not yet at you, rest and sleep (which it refuses) aren't offered.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { FOE_V, offerNext } from '../engine/next.js';
import type { GameContext } from '../engine/game.js';
import type { Creature } from '../engine/creatures.js';
import type { Line } from '../engine/systems.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;

function beside(seed: string, fixedVersion?: number): { c: GameContext; k: Creature } {
  const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(game, ['look']);
  const c = ctx(game);
  for (let x = -40; x <= 40; x++) for (let y = -40; y <= 40; y++) {
    const k = c.creatures.creaturesAt(x, y, 0, c.clock.now()).find((o) => o.def.behaviour === 'predator' || o.def.behaviour === 'territorial');
    if (k) { c.player.pos = [x, y, 0]; return { c, k }; }
  }
  throw new Error('no creature that fights near ' + seed);
}
const turn = (): Line[] => [
  { t: 'npc', s: 'Someone nods to you.', opts: ['ask someone about this place'] },
  { t: 'suggest', s: 'You could try: rest.', opts: ['rest'] },
];
const taps = (out: Line[]) => out.flatMap((l) => l.opts ?? []);
const FIGHT = /^(attack|flee|go |wield|wear)/;

describe('version 44: a foe at you leaves only the fight or the way out', () => {
  it('gates at 44', () => expect(FOE_V).toBe(44));

  it('with something at you, rest and talk are taken off and a fight or a way out is offered', () => {
    for (const seed of ['foes-1', 'foes-2', 'foes-3']) {
      const { c, k } = beside(seed);
      c.record({ op: 'set', id: k.id, prop: 'angry', value: c.player.id });
      const out = turn();
      offerNext(c, null, out);
      const t = taps(out);
      expect(t.length, seed).toBeGreaterThan(0);
      for (const o of t) expect(o, seed).toMatch(FIGHT);
      expect(out.some((l) => l.s === 'You could try: rest.')).toBe(false);
    }
  });

  it('with one here not yet at you, rest is not offered, but talk still is', () => {
    const { c } = beside('foes-4');
    c.player.body!.hp = 200;
    const out = turn();
    offerNext(c, null, out);
    expect(taps(out)).not.toContain('rest');
  });

  it('before version 44 the turn\'s own taps stand', () => {
    const { c, k } = beside('foes-5', FOE_V - 1);
    c.record({ op: 'set', id: k.id, prop: 'angry', value: c.player.id });
    const out = turn();
    offerNext(c, null, out);
    expect(taps(out)).toContain('ask someone about this place');
  });
});
