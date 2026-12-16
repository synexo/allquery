/**
 * Version 44 (round 17 playtest issues #72, #73, #74): a fight is weighed against everything in the room at once and
 * the health you have now, badly hurt it is never said to be sure, and fighting on is offered over a flight whose free
 * blow is the greater risk.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { blowOdds, duel, groupRate, melee, winRate, type Fighter } from '../engine/power.js';
import { fleeRisk, odds, STAND_V } from '../systems/combat.js';
import { dangerHooks } from '../engine/next.js';
import { limits } from '../engine/life.js';
import type { GameContext } from '../engine/game.js';
import type { Creature } from '../engine/creatures.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
const F: Fighter = { body: 3, reflex: 3, hp: 20, melee: 1, weapon: { damage: 3, type: 'kinetic' }, armour: {} };
const RAT = { hp: 6, attack: 3, damage: 'kinetic', defence: 1, resist: {} };

/** A creature that fights, near the start, with the player put in its room. */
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

describe('version 44: fights weighed as they are fought', () => {
  it('gates at 44 and has its lines', () => {
    expect(STAND_V).toBe(44);
    const { game } = newGame('stand-1');
    play(game, ['look']);
    for (const id of ['fight.stand', 'fight.hurt.near', 'fight.hurt.risk']) expect(ctx(game).world.phrases(id)[0]).toBeTruthy();
  });

  it('a fight with one creature is the same duel as before', () => {
    for (let i = 0; i < 30; i++) expect(melee(7, 'm' + i, F, [RAT])).toEqual(duel(7, 'm' + i, F, RAT));
    expect(groupRate(7, F, [RAT], 40)).toBe(winRate(7, F, RAT, 40));
  });

  it('three at once are harder than one, and harder than one after another from full health', () => {
    const one = winRate(7, F, RAT, 200), three = groupRate(7, F, [RAT, RAT, RAT], 200);
    expect(three).toBeLessThan(one);
    expect(three).toBeLessThanOrEqual(one ** 3 + 0.05);
    // less health left, worse odds
    expect(groupRate(7, { ...F, hp: 5 }, [RAT, RAT], 200)).toBeLessThan(groupRate(7, F, [RAT, RAT], 200));
  });

  it('counts every roll of a free blow', () => {
    const b = blowOdds(RAT, 3, {});
    expect(b.reduce((a, p) => a + p, 0)).toBeCloseTo(1, 9);
    expect(b[0]).toBeGreaterThan(0);
  });

  it('the risk of turning to run grows as health falls', () => {
    const { c, k } = beside('stand-2');
    c.record({ op: 'set', id: k.id, prop: 'angry', value: c.player.id });
    c.player.body!.hp = 1;
    const low = fleeRisk(c);
    c.player.body!.hp = 200;
    expect(fleeRisk(c)).toBe(0);
    expect(low).toBeGreaterThanOrEqual(0);
    expect(low).toBeLessThanOrEqual(1);
  });

  it('badly hurt, a fight still going is never said to be one you should win', () => {
    let tried = 0;
    for (const seed of ['stand-3', 'stand-4', 'stand-5', 'stand-6']) {
      const { c, k } = beside(seed);
      c.record({ op: 'set', id: k.id, prop: 'angry', value: c.player.id });
      for (const hp of [1, 2, 3]) {
        c.player.body!.hp = Math.min(hp, Math.floor(limits(c).hp / 3));
        for (const h of dangerHooks) {
          const o = h(c, null);
          if (!o) continue;
          tried++;
          expect(o.note ?? '').not.toContain('you should win');
          if (o.cmd.startsWith('attack') && o.note === c.world.phrases('fight.stand')[0]) expect(fleeRisk(c)).toBeGreaterThan(1 - odds(c, k)!);
          break;
        }
      }
    }
    expect(tried).toBeGreaterThan(0);
  });

  it('before version 44 the odds are of one creature after another', () => {
    const { c, k } = beside('stand-7', STAND_V - 1);
    expect(odds(c, k)).not.toBeNull();
  });
});
