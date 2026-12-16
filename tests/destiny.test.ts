/**
 * Destinies (generator v35): a player may set their heart on one of six; it changes only what the game offers to tap,
 * never what the world does. Every destiny's steps are marked for everyone, so a later choice sees what was done.
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { DESTINIES, DESTINY_V, STEPS, type DestinyState } from '../systems/destiny.js';
import { kindOf, plan, summarise, playDestiny } from '../tools/destiny.js';
import { loadRegistry } from '../tools/packs.js';
import { systems } from '../systems/index.js';
import type { GameContext } from '../engine/game.js';

const ctx = (g: unknown) => (g as { ctx: GameContext }).ctx;
const opts = (r: { lines: unknown[] }) => (r.lines as { opts?: string[] }[]).flatMap((l) => l.opts ?? []);
const text = (r: { lines: { s?: string }[] }) => r.lines.map((l) => l.s ?? '').join('\n');

describe('destinies', () => {
  it('are six, each with steps ending in the destiny itself', () => {
    expect(DESTINY_V).toBe(35);
    expect([...DESTINIES]).toEqual(['power', 'skill', 'lineage', 'wealth', 'renown', 'artistry']);
    for (const d of DESTINIES) expect(STEPS[d].steps.length).toBeGreaterThanOrEqual(3);
  });

  it('lists, chooses and changes a destiny; older games are unchanged', () => {
    const { game } = newGame('allquery-1', { startInTown: true });
    expect(text(game.command('destiny'))).toContain('Destinies');
    expect(text(game.command('destiny skill'))).toContain('Skill');
    expect((ctx(game).player as { destiny?: DestinyState }).destiny?.id).toBe('skill');
    expect(text(game.command('destiny wealth'))).toContain('Wealth');
    expect((ctx(game).player as { destiny?: DestinyState }).destiny?.id).toBe('wealth');
    expect(text(game.command('destiny of nothing much'))).toContain('Destinies are');
    const old = newGame('allquery-1', { fixedVersion: 34 }).game;
    expect(text(old.command('destiny'))).not.toContain('Destinies');
  });

  it('never offers the destiny verb as a tap', () => {
    const { game } = newGame('moss', { startInTown: true });
    game.command('destiny skill');
    for (let i = 0; i < 120; i++) {
      const o = opts(game.command(i ? 'look' : 'look'));
      expect(o.some((x) => x.startsWith('destiny'))).toBe(false);
      const r = game.command(o[0] ?? 'go north');
      expect(opts(r).some((x) => x.startsWith('destiny'))).toBe(false);
    }
  });

  it('marks the steps of every destiny, chosen or not', () => {
    const { game } = newGame('moss', { startInTown: true });
    game.command('destiny renown');
    for (let i = 0; i < 60; i++) { const o = opts(game.command('look')); game.command(o[0] ?? 'go north'); }
    const s = (ctx(game).player as { destiny?: DestinyState }).destiny!;
    expect(Object.keys(s.marks).sort()).toEqual([...DESTINIES].sort());
  });

  it('plans rounds by seed and sorts turns into kinds', () => {
    const p = plan(11, 2);
    expect(p.length).toBe(12);
    expect(new Set(p.map((r) => r.seed)).size).toBe(12);
    expect(kindOf('go north')).toBe(kindOf('n'));
    expect(kindOf('attack wolf')).not.toBe(kindOf('go north'));
  });

  it('runs a short destiny and sums it up', async () => {
    const r = await playDestiny({ registry: loadRegistry(), systems, seed: 'r0-skill-0', destiny: 'skill', botSeed: 1, turns: 150 });
    expect(r.failures).toEqual([]);
    expect(r.tapped).toBeGreaterThan(100);
    const s = summarise(0, [r]);
    expect(s.destinies.skill.runs).toBe(1);
  }, 60000);

  it('pays a finished need even when the person has moved on to another kind of need (round 11 crash)', async () => {
    const r = await playDestiny({ registry: loadRegistry(), systems, seed: 'r11-power-7', destiny: 'power', botSeed: 1100740, turns: 1000 });
    expect(r.failures).toEqual([]);
  }, 120000);
});
