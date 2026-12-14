/**
 * The power budget (stage 3): simulated matchups and budget scores, so a pack
 * that makes something too strong or too cheap fails here, not in play.
 *
 * Fighters stand for points on the growth curve: a newcomer with bare hands, a
 * newcomer with a spear, a seasoned fighter, and someone at the height cap.
 * Each should beat what is below their danger and lose to what is far above.
 */
import { describe, expect, it } from 'vitest';
import { abilityEfficiency, duel, threat, weaponPower, winRate, type Fighter } from '../engine/power.js';
import { worth } from '../engine/economy.js';
import { STAT_CAP } from '../engine/body.js';
import type { AbilityDef, CreatureDef, KindDef } from '../engine/types.js';
import { coreRegistry } from './lib/helpers.js';

const reg = coreRegistry();
const S = 12345;
const fresh: Fighter = { body: 2, reflex: 2, hp: 16, melee: 0, weapon: { damage: 1, type: 'kinetic' }, armour: {} };
const spear: Fighter = { ...fresh, weapon: { damage: 4, type: 'pierce' } };
const seasoned: Fighter = { body: 4, reflex: 3, hp: 22, melee: 2, weapon: { damage: 5, type: 'kinetic' }, armour: { kinetic: 2, pierce: 1 } };
const capped: Fighter = { body: STAT_CAP, reflex: 5, hp: 28, melee: 5, weapon: { damage: 6, type: 'kinetic' }, armour: { kinetic: 3, pierce: 2, poison: 1 } };
/** Creatures you fight: tame ones aren't, and ones mundane weapons can't touch are tested as counters. */
const fought = reg.all<CreatureDef>('creatures').filter((C) => C.behaviour !== 'tame' && (C.resist?.kinetic ?? 0) < 3);

describe('matchups', () => {
  const bands: [string, Fighter, number, number][] = [
    // fighter, beats danger <= a (win rate >= 0.75), loses to danger >= b (win rate <= 0.2)
    ['bare hands', fresh, 0, 2],
    ['spear', spear, 1, 3],
    ['seasoned', seasoned, 2, 5],
    ['at the cap', capped, 4, 6],
  ];
  for (const [name, f, beats, loses] of bands) {
    it(name + ' beats danger ' + beats + ' and below, and loses to danger ' + loses + ' and above', () => {
      for (const C of fought) {
        const w = winRate(S, f, C);
        if (C.danger <= beats) expect(w, name + ' vs ' + C.id).toBeGreaterThanOrEqual(0.75);
        if (C.danger >= loses) expect(w, name + ' vs ' + C.id).toBeLessThanOrEqual(0.2);
      }
    });
  }

  it('danger 5 is a real fight even at the cap', () => {
    for (const C of fought.filter((x) => x.danger === 5)) {
      const w = winRate(S, capped, C);
      expect(w, C.id).toBeGreaterThan(0.2);
      expect(w, C.id).toBeLessThan(0.95);
    }
  });

  it('counters: a creature mundane weapons cannot touch falls to the right damage', () => {
    const wisp = reg.require<CreatureDef>('creatures', 'wisp');
    expect(winRate(S, spear, wisp)).toBe(0);
    expect(winRate(S, { ...spear, weapon: { damage: 4, type: 'fire' } }, wisp)).toBeGreaterThan(0.25);
  });

  it('a fight resolves the same way on replay', () => {
    for (const C of fought) for (let i = 0; i < 5; i++) expect(duel(S, 'r' + i, seasoned, C)).toEqual(duel(S, 'r' + i, seasoned, C));
  });
});

describe('budget', () => {
  it('more dangerous creatures are more threatening, tier by tier', () => {
    const mean = (d: number) => { const xs = fought.filter((C) => C.danger === d).map(threat); return xs.reduce((a, b) => a + b, 0) / xs.length; };
    for (let d = 1; d <= 5; d++) expect(mean(d), 'danger ' + d).toBeGreaterThan(mean(d - 1));
  });

  it('weapons cost in proportion to their power', () => {
    for (const K of reg.all<KindDef>('kinds').filter((k) => k.weapon)) {
      expect(worth(reg, K, K.tags ?? []), K.id).toBeGreaterThanOrEqual(weaponPower(K) * 3);
      expect(K.weapon!.damage, K.id).toBeLessThanOrEqual(8);
    }
  });

  it('abilities give power in proportion to what they cost', () => {
    for (const A of reg.all<AbilityDef>('abilities')) {
      const e = abilityEfficiency(A);
      expect(e, A.id).toBeGreaterThanOrEqual(0.5);
      expect(e, A.id).toBeLessThanOrEqual(2);
      expect(A.cooldown, A.id).toBeGreaterThanOrEqual(2);
    }
  });

  it('armour never makes anyone immune to ordinary harm', () => {
    for (const K of reg.all<KindDef>('kinds').filter((k) => k.armour)) for (const [t, n] of Object.entries(K.armour!)) expect(n, K.id + ' ' + t).toBeLessThanOrEqual(3);
  });
});
