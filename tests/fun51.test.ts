/**
 * Version 51, fun (#394, #408): journeys stop only for real decisions (no bearings stop a few rooms short, on ground that
 * hurts or after a raid said why; water and medicine are never strong drink at a
 * border), and renown steps name the deed whose song brought each one, the boast tells the tale it offered, and the
 * director's renown piece is a tale of a kind not sung of yet.
 */
import { describe, expect, it } from 'vitest';
import { newGame, coreRegistry, coreSystems } from './lib/helpers.js';
import type { GameContext } from '../engine/game.js';
import type { Thing } from '../engine/world.js';
import { END_V } from '../systems/transport.js';
import { WATER_V, isBanned } from '../systems/finance.js';
import { SONG_NAMED_V, TALE_PIECE_V } from '../systems/destiny.js';
import { FRESH_TALE_V } from '../systems/legends.js';
import { STRIKE_BACK_V } from '../systems/combat.js';
import { playDestiny } from '../tools/destiny.js';
import { playtestPlan } from '../tools/playtest.js';

const ctxOf = (g: unknown) => (g as { ctx: GameContext }).ctx;
const thing = (kind: string, tags: string[]) => ({ id: 'x', kind, tags } as unknown as Thing);

describe('version 51: fun (#394, #408)', () => {
  it('gates at the open version', () => { for (const v of [END_V, WATER_V, SONG_NAMED_V, FRESH_TALE_V, TALE_PIECE_V, STRIKE_BACK_V]) expect(v).toBe(51); });

  it('water, brews and medicine are not strong drink at a border; grog is', () => {
    const { game } = newGame('allquery-1', { startInTown: true });
    const c = ctxOf(game);
    expect(isBanned(c, thing('water bottle', ['drink', 'small']), 'drink')).toBe(false);
    expect(isBanned(c, thing('waterskin', ['drink', 'small']), 'drink')).toBe(false);
    expect(isBanned(c, thing('potion of health', ['brew', 'drink', 'small', 'medicine', 'cure']), 'drink')).toBe(false);
    expect(isBanned(c, thing('bottle of grog', ['drink', 'small']), 'drink')).toBe(true);
    const old = ctxOf(newGame('allquery-1', { startInTown: true, fixedVersion: WATER_V - 1 }).game);
    expect(isBanned(old, thing('water bottle', ['drink', 'small']), 'drink')).toBe(true);
  });

  it('renown steps name a different deed each, and journeys never stop to get their bearings', async () => {
    const job = playtestPlan().find((j) => j.destiny === 'renown')!;
    const steps: string[] = [];
    let bearings = 0;
    await playDestiny({ registry: coreRegistry(), systems: coreSystems, seed: job.seed, destiny: 'renown', botSeed: job.botSeed, turns: 800,
      record: (_t, input, r) => {
        for (const m0 of r.messages as { text?: string }[]) {
          const s = String(m0.text ?? "");
          const m = /^A step toward your destiny \(\d of 6\): .*? how you (.+?) near /.exec(s);
          if (m) steps.push(m[1]!);
          if (/^travel to /.test(input) && /get your bearings/.test(s)) bearings++;
        }
      } });
    expect(steps.length).toBeGreaterThanOrEqual(4);
    expect(new Set(steps).size).toBe(steps.length);
    expect(bearings).toBe(0);
  }, 300_000);
});
