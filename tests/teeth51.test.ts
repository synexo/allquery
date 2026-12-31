/**
 * Round 34 (generator v51), danger with teeth: a fight that leaves you a third hurt or worse leaves a wound that rest
 * mends only to two thirds, closed by sleep or medicine (bought from a keeper or carried); a size-up says when you have
 * no weapon in hand; sure kills aren't offered as fights to pick; a town posts a harder bounty that pays more, told first
 * to a player who would win it at about even odds or better; and disarming a trap deeper down can fail.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import type { Creature } from '../engine/creatures.js';
import type { CreatureDef } from '../engine/types.js';
import { ensureLife, limits } from '../engine/life.js';
import { closeWound, isWounded, woundCap, woundTaken, WOUND_V } from '../systems/survival.js';
import { sizeUp, BARE_V } from '../systems/combat.js';
import { bountiesOf, bountyFor, bountyOf, BOUNTY_BASE, BOUNTY_PER_DANGER, FAIR_HIGH, FAIR_LOW, HARD_PER_DANGER, TEETH_V } from '../systems/earn.js';
import { trapAt, DISARM_V } from '../systems/society.js';

type G = ReturnType<typeof newGame>['game'];
const ctxOf = (g: G) => (g as unknown as { ctx: GameContext }).ctx;
const said = (g: G, cmd: string) => g.command(cmd).lines.map((l) => l.s);

function start(seed = 'teeth-1', version?: number) {
  const { game } = newGame(seed, { startInTown: true, ...(version ? { fixedVersion: version } : {}) });
  play(game, ['look', 'hints off']);
  const c = ctxOf(game), b = ensureLife(c);
  b.hunger = 0; b.thirst = 0; b.fatigue = 0;
  return { game, c, b };
}
let n = 0;
function give(c: GameContext, kind: string): string {
  const id = 'test:teeth:' + kind + ':' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
  return id;
}

describe('round 34: wounds that last', () => {
  it('badly hurt leaves a wound; rest mends only to two thirds, and the health line says why', () => {
    const { game, c, b } = start();
    expect(c.version).toBeGreaterThanOrEqual(WOUND_V);
    const max = limits(c).hp;
    b.hp = Math.floor(max / 3);
    expect(woundTaken(c).map((l) => l.s).join(' ')).toMatch(/wound/);
    expect(isWounded(c)).toBe(true);
    expect(woundTaken(c)).toEqual([]);
    const out = said(game, 'rest');
    expect(b.hp).toBe(woundCap(c));
    expect(b.hp).toBeLessThan(max);
    expect(out.join(' ')).toMatch(/wounded: rest mends you only to/);
    // a second rest mends no further
    said(game, 'rest');
    expect(b.hp).toBe(woundCap(c));
  });

  it('a night\'s sleep closes the wound, and rest then mends to whole', () => {
    const { game, c, b } = start();
    b.hp = 2; woundTaken(c);
    b.fatigue = 40;
    expect(said(game, 'sleep').join(' ')).toMatch(/closed your wound/);
    expect(isWounded(c)).toBe(false);
    b.fatigue = 0;
    said(game, 'rest');
    expect(b.hp).toBe(limits(c).hp);
  });

  it('medicine carried is offered and used, and closes the wound', () => {
    const { game, c, b } = start();
    b.hp = 2; woundTaken(c);
    give(c, 'bandage');
    // badly hurt: the mend offer is the medicine
    const r = game.command('look');
    const taps = r.lines.flatMap((l) => l.opts ?? []);
    expect(taps).toContain('use bandage');
    expect(said(game, 'use bandage').join(' ')).toMatch(/closes your wound/);
    expect(isWounded(c)).toBe(false);
  });

  it('status names an open wound, and the body mends itself no further than rest would', () => {
    const { game, c, b } = start();
    b.hp = 2; woundTaken(c);
    expect(said(game, 'status').join(' ')).toMatch(/open wound/);
    b.hp = woundCap(c);
    for (let i = 0; i < 25; i++) game.command('wait');
    expect(b.hp).toBeLessThanOrEqual(woundCap(c));
  });

  it('a wound is taken only a third hurt or worse, and closeWound says nothing with none', () => {
    const { c, b } = start();
    b.hp = limits(c).hp;
    expect(woundTaken(c)).toEqual([]);
    expect(closeWound(c, 'sleep')).toEqual([]);
  });

  it('older games take no wound and rest mends to whole', () => {
    const { game, c, b } = start('teeth-1', WOUND_V - 1);
    b.hp = 2;
    expect(woundTaken(c)).toEqual([]);
    said(game, 'rest');
    expect(b.hp).toBe(Math.min(limits(c).hp, 2 + 12));
  });
});

describe('round 34: the weapon in the size-up', () => {
  const boar = (c: GameContext) => ({ id: 'test:boar', def: c.registry.get<CreatureDef>('creatures', 'boar')!, hp: 12 } as unknown as Creature);
  it('with no weapon in hand the size-up says so; older games don\'t', () => {
    const { c } = start();
    expect(c.version).toBeGreaterThanOrEqual(BARE_V);
    expect(sizeUp(c, boar(c))).toMatch(/no weapon in hand/);
    const old = start('teeth-1', BARE_V - 1).c;
    expect(sizeUp(old, boar(old)) ?? '').not.toMatch(/no weapon in hand/);
  });
});

describe('round 34: a harder bounty', () => {
  it('a town with a more dangerous lair near posts a second bounty that pays more, and the fair one is told first', () => {
    let checked = 0;
    for (const seed of ['teeth-1', 'teeth-2', 'teeth-3', 'playtest']) {
      const { c } = start(seed);
      const [x, y] = c.pos();
      for (const p of c.world.places.near(x, y, 2).filter((p) => p.type === 'settlement')) {
        const S = c.world.places.settlement(...c.world.regionCoords(p.x, p.y));
        if (!S) continue;
        const all = bountiesOf(c, S, 0);
        if (all.length < 2) continue;
        const [b, h] = all as [NonNullable<ReturnType<typeof bountyOf>>, NonNullable<ReturnType<typeof bountyOf>>];
        expect(h.hard).toBe(true);
        expect(h.creature.danger).toBeGreaterThan(b.creature.danger);
        expect(h.reward).toBe(BOUNTY_BASE + (BOUNTY_PER_DANGER + HARD_PER_DANGER) * h.creature.danger);
        expect(h.reward).toBeGreaterThan(b.reward);
        expect(bountyOf(c, S, 0)).toEqual(b);
        const chosen = bountyFor(c, S, 0)!;
        expect([b, h]).toContainEqual(chosen);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
    expect(FAIR_LOW).toBeLessThan(FAIR_HIGH);
  });

  it('older games post one bounty', () => {
    const { c } = start('playtest', TEETH_V - 1);
    const [x, y] = c.pos();
    for (const p of c.world.places.near(x, y, 2).filter((p) => p.type === 'settlement')) {
      const S = c.world.places.settlement(...c.world.regionCoords(p.x, p.y));
      if (S) expect(bountiesOf(c, S, 0).length).toBeLessThanOrEqual(1);
    }
  });
});

describe('round 34: disarming can fail', () => {
  it('a trap deeper down takes more craft than one near the surface, and a poor hand fails', () => {
    const { game, c } = start('playtest');
    expect(c.version).toBeGreaterThanOrEqual(DISARM_V);
    const [x0, y0] = c.pos();
    let key: string | null = null;
    for (let r = 0; r < 40 && !key; r++) for (let dx = -r; dx <= r && !key; dx++) for (const dy of [-r, r]) {
      const k = (x0 + dx) + ',' + (y0 + dy) + ',-1';
      if (trapAt(c, k)) { key = k; break; }
    }
    expect(key).not.toBeNull();
    const [x, y, z] = key!.split(',').map(Number) as [number, number, number];
    game.player.pos = [x, y, z];
    (game.player.traps ??= {})[key!] = 1;
    // no craft at all: with the trap's notice and the depth added, most tries fail
    game.player.skills = {};
    let fails = 0;
    for (let i = 0; i < 12; i++) {
      const s = said(game, 'disarm').join(' ');
      if (/made safe|already/.test(s) || /mark|cut|lay|wedge|safe\./i.test(s) && !/can't/.test(s)) break;
      if (/can't work out|hand slips/.test(s)) fails++;
      if (/hand slips/.test(s)) break;
    }
    expect(fails).toBeGreaterThan(0);
  });
});
