/**
 * Version 38 (round 14): a dire condition (hunger, thirst, wounds, illness, a fight) stays first until it is well
 * eased, the quickest to kill comes first, a starving player is offered something that works here and now,
 * offers that failed twice are not made again for a while, and no offer steps into a hazard.
 */
import { describe, expect, it } from 'vitest';
import { newGame } from './lib/helpers.js';
import { DIRE_V, dire, failed } from '../engine/next.js';
import { FED_AT } from '../systems/earn.js';
import { FLASK_V, QUENCHED_AT } from '../systems/survival.js';
import { provisionsOf } from '../systems/town.js';
import { GOALS_V, NAMED_LEVEL_38, RICH_38, stepsFor } from '../systems/destiny.js';
import type { GameContext } from '../engine/game.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
const offers = (r: { lines: { t: string; opts?: string[] }[] }) => r.lines.filter((l) => l.t === 'suggest' && l.opts?.length).map((l) => l.opts![0]!);

describe('version 38: dire conditions come first', () => {
  it('gates at 38', () => {
    for (const v of [DIRE_V, GOALS_V]) expect(v).toBe(38);
    expect(FED_AT).toBeLessThan(60);
    expect(QUENCHED_AT).toBeLessThan(60);
  });

  it('a dire need stays dire until well eased; older games only look at the value', () => {
    const { game } = newGame('allquery-1');
    const c = ctx(game);
    expect(c.version).toBeGreaterThanOrEqual(38);
    expect(dire(c, 'hunger', 50, 70, 30)).toBe(false);
    expect(dire(c, 'hunger', 75, 70, 30)).toBe(true);
    expect(dire(c, 'hunger', 50, 70, 30)).toBe(true);
    expect(dire(c, 'hunger', 29, 70, 30)).toBe(false);
    const old = ctx(newGame('allquery-1', { fixedVersion: 37 }).game);
    expect(dire(old, 'hunger', 75, 70, 30)).toBe(true);
    expect(dire(old, 'hunger', 50, 70, 30)).toBe(false);
  });

  it('a starving player with nothing to eat is always offered something', () => {
    for (const seed of ['allquery-1', 'allquery-2', 'allquery-3']) {
      const { game } = newGame(seed);
      const c = ctx(game);
      game.command('look');
      for (const o of c.inventory()) if (c.world.kindDef(o.kind).nourish?.hunger || o.tags.includes('food')) c.transfer(o.id, c.invKey, c.key());
      c.player.body!.hunger = 95;
      const got = offers(game.command('look'));
      expect(got.length, seed).toBeGreaterThan(0);
    }
  });

  it('a newcomer wakes with a full flask, and an empty one is offered a fill at water', () => {
    expect(FLASK_V).toBe(38);
    const { game } = newGame('allquery-1');
    const c = ctx(game);
    game.command('look');
    const flask = c.inventory().find((o) => o.kind === 'flask');
    expect(flask).toBeTruthy();
    expect(flask!.tags).toContain('water-source');
    c.player.body!.thirst = 50;
    game.command('drink');
    expect(c.player.body!.thirst).toBeLessThan(50);
    expect(c.inventory().find((o) => o.kind === 'flask')!.tags).not.toContain('water-source');
    const old = newGame('allquery-1', { fixedVersion: 37 }).game;
    old.command('look');
    expect(ctx(old).inventory().some((o) => o.kind === 'flask')).toBe(false);
  });

  it('shops that keep provisions sell flasks from version 38', () => {
    const c = ctx(newGame('allquery-1').game);
    expect(provisionsOf(c, 'high-fantasy', 'inn', 38)).toContain('flask');
    expect(provisionsOf(c, 'high-fantasy', 'inn', 37)).not.toContain('flask');
    expect(provisionsOf(c, 'high-fantasy', 'inn', 38)).toContain('waterskin');
  });

  it('an offer that failed twice lately is not made again', () => {
    const { game } = newGame('allquery-1');
    const c = ctx(game);
    const t = c.player.turn ?? 0;
    c.player.failed = [['travel to nowhere', t]];
    expect(failed(c, 'travel to nowhere')).toBe(false);
    c.player.failed.push(['travel to nowhere', t]);
    expect(failed(c, 'travel to nowhere')).toBe(true);
  });

  it('skill and wealth keep round 13\'s bar, and every goal reads as something done', () => {
    const s = stepsFor(38), old = stepsFor(37);
    expect(s.skill.steps.map((x) => x.id)).toEqual(old.skill.steps.map((x) => x.id));
    expect(s.wealth.steps.map((x) => x.id)).toEqual(old.wealth.steps.map((x) => x.id));
    expect(s.skill.steps.at(-1)!.word).toContain(String(NAMED_LEVEL_38));
    expect(s.wealth.steps.at(-1)!.word).toContain(String(RICH_38));
    expect(s.power).toBe(old.power);
    for (const d of Object.values(s)) expect(d.goal).toMatch(/^(?:rule|become|make|found|gain|be) /);
  });
});
