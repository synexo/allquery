/**
 * Version 37 (round 13): four destinies ask one step more, `drink` drinks only drinks, a fight is weighed against everything
 * hostile in the room, and a destiny step that can be taken now comes before someone new to talk to.
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { HARDER_V, HAND_LEVEL, NAMED_LEVEL, SUNG_DEEDS, stepsFor } from '../systems/destiny.js';
import { SIP_V } from '../systems/survival.js';
import { PACK_V } from '../systems/combat.js';
import { READY_V } from '../engine/next.js';
import type { GameContext } from '../engine/game.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;

describe('version 37: harder destinies, fairer fights', () => {
  it('gates at 37', () => {
    for (const v of [HARDER_V, SIP_V, PACK_V, READY_V]) expect(v).toBe(37);
  });

  it('asks one step more of skill, lineage, renown and artistry; older games keep their steps', () => {
    const s = stepsFor(37), old = stepsFor(36);
    expect(s.skill.steps.map((x) => x.id)).toEqual([...old.skill.steps.map((x) => x.id), 'named']);
    expect(s.renown.steps.map((x) => x.id)).toEqual([...old.renown.steps.map((x) => x.id), 'five']);
    expect(s.artistry.steps.map((x) => x.id)).toEqual([...old.artistry.steps.map((x) => x.id), 'hand']);
    expect(s.lineage.steps.map((x) => x.id)).toEqual(old.lineage.steps.map((x) => x.id));
    expect(s.lineage.goal).toContain('come of age');
    expect(s.power).toBe(old.power);
    expect(s.wealth).toBe(old.wealth);
    expect([NAMED_LEVEL, HAND_LEVEL, SUNG_DEEDS]).toEqual([8, 7, 5]);
  });

  it('`drink` never eats food that only happens to quench', () => {
    const { game } = newGame('allquery-1');
    const c = ctx(game);
    const food = c.registry.all<{ id: string; nourish?: { hunger?: number; thirst?: number } }>('kinds').find((k) => k.nourish?.hunger && k.nourish?.thirst);
    if (!food) return;
    const id = 'test:' + food.id;
    c.record({ op: 'spawn', id, kind: food.id, at: c.key(), source: 'faucet:test' } as never);
    c.transfer(id, c.key(), c.invKey);
    expect(c.inventory().some((o) => o.id === id)).toBe(true);
    const r = game.command('drink');
    const text = (r.lines as { s?: string }[]).map((l) => l.s ?? '').join(' ');
    expect(text).not.toMatch(/You eat/);
    expect(c.inventory().some((o) => o.id === id)).toBe(true);
  });
});
