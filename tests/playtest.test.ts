import { describe, expect, it } from 'vitest';
import { loadRegistry } from '../tools/packs.js';
import { systems } from '../systems/index.js';
import { fold, playtest, playtestPlan } from '../tools/playtest.js';
import { DESTINIES } from '../systems/destiny.js';

describe('playtest runs', () => {
  it('has a fixed world per destiny every round, and a fresh one when asked', () => {
    expect(playtestPlan(15).map((j) => j.seed)).toEqual(playtestPlan(16).map((j) => j.seed));
    expect(playtestPlan(15).length).toBe(DESTINIES.length);
    expect(playtestPlan(16, true).filter((j) => j.fresh).length).toBe(DESTINIES.length);
  });

  it('records every turn with what the game sent back', async () => {
    const { run, text } = await playtest({ registry: loadRegistry(), systems, job: playtestPlan(15)[1]!, turns: 30 });
    expect(text).toMatch(/^Playtest run: destiny skill/);
    expect(text).toContain('[2] > destiny skill');
    expect(text).toContain('[30] > ');
    expect(text).toMatch(/\(picture\) /);
    expect(run.turns).toBe(30);
    expect(text).toMatch(/lines? as before\)/);
  }, 60_000);

  it('folds a line shown before, and counts it', () => {
    const out = fold(['[1] > look', 'A field.', '(picture) A picture of a field at dawn, at the heart of Moss. Sun.', '', '[2] > look', 'A field.', '(picture) A picture of a field at dawn, at the heart of Moss. Rain.']);
    expect(out.slice(0, 7)).toEqual(['[1] > look', 'A field.', '(picture) A picture of a field at dawn, at the heart of Moss. Sun.', '', '[2] > look', '(2 lines as before)', '']);
    expect(out).toContain('1 x A field.');
  }, 60_000);
});
