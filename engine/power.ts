/**
 * The power budget (stage 3): the combat arithmetic every fight uses, a duel
 * simulator built on the same arithmetic, and a score for anything that adds
 * power (weapons, armour, abilities, creatures). CI runs matchups so a pack
 * that makes a creature too strong or a weapon too cheap fails a test, not a
 * player.
 */
import type { AbilityDef, CreatureDef, KindDef } from './types.js';
import { afterResist, check } from './body.js';

/** A player's swing: to hit, then how hard. */
export function playerSwing(S: number, pid: string, target: string, turn: number, purpose: string, skillBonus: number, statVal: number, defence: number, base: number, type: string, resist: Record<string, number>, situational = 0) {
  const r = check(S, pid, purpose + ':' + target, turn, statVal + skillBonus + situational, 5 + defence);
  if (!r.ok) return { hit: false, dmg: 0, hard: false };
  const raw = base + Math.floor(statVal / 3) + (r.margin >= 4 ? 2 : 0);
  return { hit: true, dmg: afterResist(raw, type, resist), hard: r.margin >= 4 };
}

/** A creature's attack on a player. */
export function creatureSwing(S: number, kid: string, pid: string, turn: number, C: Pick<CreatureDef, 'attack' | 'damage'>, reflex: number, armour: Record<string, number>) {
  const r = check(S, kid, 'hit:' + pid, turn, C.attack, 5 + Math.floor(reflex / 2));
  if (!r.ok) return { hit: false, dmg: 0 };
  const raw = 1 + Math.floor((C.attack * 3) / 4) + (r.margin >= 4 ? 1 : 0);
  return { hit: true, dmg: afterResist(raw, C.damage, armour) };
}

export interface Fighter { body: number; reflex: number; hp: number; melee: number; weapon: { damage: number; type: string }; armour: Record<string, number> }

/** One duel to the end (or 60 rounds). True when the fighter wins. */
export function duel(S: number, seed: string, f: Fighter, C: Pick<CreatureDef, 'hp' | 'attack' | 'damage' | 'defence' | 'resist'>): { won: boolean; rounds: number; hpLeft: number } {
  let hp = f.hp, chp = C.hp;
  for (let t = 0; t < 60; t++) {
    const s = playerSwing(S, seed, 'c', t, 'hit', f.melee, f.body, C.defence, f.weapon.damage, f.weapon.type, C.resist ?? {});
    chp -= s.dmg;
    if (chp <= 0) return { won: true, rounds: t + 1, hpLeft: hp };
    hp -= creatureSwing(S, 'c:' + seed, seed, t, C, f.reflex, f.armour).dmg;
    if (hp <= 0) return { won: false, rounds: t + 1, hpLeft: 0 };
  }
  return { won: false, rounds: 60, hpLeft: hp };
}

export function winRate(S: number, f: Fighter, C: Pick<CreatureDef, 'hp' | 'attack' | 'damage' | 'defence' | 'resist'>, n = 200): number {
  let w = 0;
  for (let i = 0; i < n; i++) if (duel(S, 'm' + i, f, C).won) w++;
  return w / n;
}

/** Version 44: one fight against several at once. The fighter strikes the first still standing (the one sized up
 * comes first), and every one still standing strikes back each round, at most `STRIKERS` of them (as many as fall on a
 * player in one turn). With one creature this is exactly `duel`. */
export const STRIKERS = 3;
export function melee(S: number, seed: string, f: Fighter, Cs: Pick<CreatureDef, 'hp' | 'attack' | 'damage' | 'defence' | 'resist'>[]): { won: boolean; rounds: number; hpLeft: number } {
  let hp = f.hp;
  const chp = Cs.map((C) => C.hp), tag = (j: number) => (j ? 'c' + j : 'c');
  for (let t = 0; t < 60; t++) {
    const i = chp.findIndex((h) => h > 0), C = Cs[i]!;
    chp[i]! -= playerSwing(S, seed, tag(i), t, 'hit', f.melee, f.body, C.defence, f.weapon.damage, f.weapon.type, C.resist ?? {}).dmg;
    if (chp.every((h) => h <= 0)) return { won: true, rounds: t + 1, hpLeft: hp };
    let n = 0;
    for (let j = 0; j < Cs.length && n < STRIKERS; j++) {
      if (chp[j]! <= 0) continue;
      n++;
      hp -= creatureSwing(S, tag(j) + ':' + seed, seed, t, Cs[j]!, f.reflex, f.armour).dmg;
    }
    if (hp <= 0) return { won: false, rounds: t + 1, hpLeft: 0 };
  }
  return { won: false, rounds: 60, hpLeft: hp };
}
/** Version 44: the chance of winning a fight against all of these at once. */
export function groupRate(S: number, f: Fighter, Cs: Pick<CreatureDef, 'hp' | 'attack' | 'damage' | 'defence' | 'resist'>[], n = 200): number {
  let w = 0;
  for (let i = 0; i < n; i++) if (melee(S, 'm' + i, f, Cs).won) w++;
  return w / n;
}
/** Version 44: the chance one blow from a creature (a free one, as you turn to run) does at least each amount of damage:
 * `at[d]` is the chance of exactly d. Every roll of the ten is counted, so it is exact. */
export function blowOdds(C: Pick<CreatureDef, 'attack' | 'damage'>, reflex: number, armour: Record<string, number>): number[] {
  const at: number[] = [];
  for (let roll = 1; roll <= 10; roll++) {
    const margin = roll + C.attack - (5 + Math.floor(reflex / 2));
    const d = margin < 0 ? 0 : afterResist(1 + Math.floor((C.attack * 3) / 4) + (margin >= 4 ? 1 : 0), C.damage, armour);
    at[d] = (at[d] ?? 0) + 0.1;
  }
  for (let i = 0; i < at.length; i++) at[i] ??= 0;
  return at;
}

/** How dangerous a creature is: what it takes to kill times what it deals. */
export const threat = (C: Pick<CreatureDef, 'hp' | 'attack' | 'defence'>) => C.hp * (1 + C.defence / 5) * (1 + C.attack / 2);
/** A weapon's power per swing. */
export const weaponPower = (K: KindDef) => (K.weapon ? K.weapon.damage + (K.weapon.ranged ? 1 : 0) : 0);
/** An ability's power per point it costs. */
export const abilityEfficiency = (A: AbilityDef) => ((A.effect.damage ?? 0) + (A.effect.heal ?? 0) + (A.effect.grants ? 3 : 0)) / Math.max(1, A.cost.amount);
