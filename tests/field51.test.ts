/**
 * Version 51 (#432, from #315): the skill destiny's trade in the field. A trade can be practised anywhere out of town once
 * a day in each region (ply); a job is practice in the skill it tests; each rank in a trade is a trial with a named
 * master, judged another day; and the wage follows the rank held, more from journeyman on.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import type { Actor } from '../engine/world.js';
import type { JobDef } from '../systems/society.js';
import { workHooks } from '../systems/society.js';
import { ensureLife } from '../engine/life.js';
import { skillLevel } from '../engine/body.js';
import { realMsFor } from '../engine/clock.js';
import { FIELD_V, canPly } from '../systems/field.js';
import { JOB_PRACTICE_V, JOB_SKILL } from '../systems/quests.js';
import { TRIAL_V } from '../systems/honours.js';

const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;
const DAY = realMsFor(24 * 60);

function outOfTown(seed: string) {
  const { game, clock } = newGame(seed);
  play(game, ['look', 'hints off']);
  const c = ctxOf(game), [x0, y0] = c.pos();
  for (let r = 0; r < 30; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const rm = c.world.room(x0 + dx, y0 + dy, 0);
    if (!rm.exists || rm.settlement) continue;
    c.player.pos = [x0 + dx, y0 + dy, 0];
    return { game, clock, c };
  }
  throw new Error('no open country');
}

describe('version 51: a trade in the field (#432)', () => {
  it('gates at the open version', () => { for (const v of [FIELD_V, JOB_PRACTICE_V, TRIAL_V]) expect(v).toBe(51); });

  it('a trade is practised out in the country once a day a region, and not in town', () => {
    const { game, clock, c } = outOfTown('field-1');
    ensureLife(c);
    (c.player as { trades?: Record<string, number> }).trades = { survival: 1 };
    c.player.role = 'drifter';
    expect(canPly(c)).toBe('survival');
    const before = c.player.skills?.survival ?? 0;
    const out = play(game, ['ply']).join(' ');
    expect(out).toMatch(/tracks|snares/);
    expect(c.player.skills?.survival ?? 0).toBe(before + 1);
    expect(canPly(c)).toBeNull();
    expect(play(game, ['ply']).join(' ')).toMatch(/today already/);
    clock.advance(DAY);
    expect(canPly(c)).toBe('survival');
  });

  it('with no trade, ply says how to get one', () => {
    const { game, c } = outOfTown('field-2');
    c.player.role = 'drifter';
    (c.player as { trades?: Record<string, number> }).trades = {};
    expect(play(game, ['ply']).join(' ')).toMatch(/no trade/);
  });

  it('every kind of job tests a skill that exists', () => {
    const { c } = outOfTown('field-3');
    for (const k of Object.values(JOB_SKILL)) expect(c.registry.get('skills', k), k).toBeTruthy();
  });

  it('a rank is a trial set one day and judged another, under a named master, and the wage follows the rank held', () => {
    const { c, clock } = outOfTown('field-4');
    ensureLife(c);
    const J = { id: 'forge-work', skill: 'craft', wage: 10 } as unknown as JobDef;
    const a = { name: 'Ana Brightwell, a smith' } as unknown as Actor;
    const hook = workHooks.find((h) => h.toString().includes('trials'))!;
    (c.player.skills ??= {}).craft = 0;
    for (let i = 0; i < 400 && skillLevel(c.registry, c.player, 'craft') < 2; i++) c.player.skills.craft! += 1;
    const set = hook(c, J, a, 10);
    expect(set.lines.map((l) => l.s).join(' ')).toMatch(/Ana watches your work closely/);
    expect(set.wage).toBe(10);
    expect((c.player as { trades?: Record<string, number> }).trades?.craft ?? 0).toBe(0);
    // the same day: nothing more
    expect(hook(c, J, a, 10).lines).toEqual([]);
    let passed = false;
    for (let d = 0; d < 12 && !passed; d++) { clock.advance(DAY); passed = /Call yourself an apprentice/.test(hook(c, J, a, 10).lines.map((l) => l.s).join(' ')); }
    expect(passed).toBe(true);
    expect((c.player as { trades?: Record<string, number> }).trades?.craft).toBe(1);
    expect(c.player.journal?.some((j) => /apprentice in making under Ana/.test(j.text))).toBe(true);
    expect(hook(c, J, a, 10).wage).toBeGreaterThan(10);
  });

  it('older games are as they were', () => {
    const { game, c } = outOfTown('field-5');
    void game;
    const g = newGame('field-5', { fixedVersion: 50 }).game;
    expect(canPly(ctxOf(g))).toBeNull();
    expect(c.version).toBe(51);
  });
});
