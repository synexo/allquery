/**
 * Version 51, the storyteller (opt-in, the storyteller design): `storyteller on|off`, and what it may and may not do.
 * Off, play is as it was. On, it keeps a tension number and a beat log on the player, spaces the beats the systems
 * bring, and never writes to the world: it only orders what normal play brings.
 */
import { describe, expect, it } from 'vitest';
import { coreRegistry, coreSystems } from './lib/helpers.js';
import { playDestiny } from '../tools/destiny.js';
import { playtestPlan } from '../tools/playtest.js';
import { AIM_GAP, lets, noteBeat, storyOf, storyOn, type Story } from '../engine/story.js';
import { conservation } from '../engine/deltas.js';
import type { GameContext } from '../engine/game.js';

async function run(destiny: string, story: 'on' | 'off' | undefined, turns: number, opening2?: string) {
  const job = playtestPlan().find((j) => j.destiny === destiny)!;
  const lines: string[] = [];
  let ctx: GameContext | undefined;
  await playDestiny({ registry: coreRegistry(), systems: coreSystems, seed: job.seed, destiny, botSeed: job.botSeed, turns, ...(story ? { story } : {}),
    record: (_t, input, r, g) => { ctx = ((g as unknown as { ctx?: GameContext }).ctx ?? (g as unknown as GameContext)); lines.push(input + ' => ' + r.messages.flatMap((m) => (m.kind === 'text' ? [m.text] : [])).join(' | ')); } });
  void opening2;
  return { lines, ctx: ctx! };
}

describe('version 51: the storyteller', () => {
  it('is turned on and off by command, and is off until then', async () => {
    const off = await run('lineage', undefined, 6);
    expect(storyOn(off.ctx)).toBe(false);
    const on = await run('lineage', 'on', 6);
    expect(storyOn(on.ctx)).toBe(true);
    expect(on.lines[2]).toMatch(/^storyteller on => The storyteller is on/);
    const back = await run('lineage', 'off', 6);
    expect(storyOn(back.ctx)).toBe(false);
  }, 60_000);

  it('off, play goes on as it would without it', async () => {
    // (typed `storyteller off` leaves nothing on: the run after it is the run after `storyteller` alone, turn for turn)
    const a = await run('wealth', 'off', 160);
    const job = playtestPlan().find((j) => j.destiny === 'wealth')!;
    const b: string[] = [];
    const { simulate } = await import('../tools/sim.js');
    await simulate({ registry: coreRegistry(), systems: coreSystems, seed: job.seed, bot: 'tapper', turns: 160, botSeed: job.botSeed, opening: ['destiny wealth', 'storyteller'], checkEvery: 500, lazySave: true,
      record: (_t, input, r) => { b.push(input + ' => ' + r.messages.flatMap((m) => (m.kind === 'text' ? [m.text] : [])).join(' | ')); } });
    expect(a.lines.slice(3)).toEqual(b.slice(3));
  }, 120_000);

  it('on, beats are spaced, tension stays in bounds, and the world still conserves', async () => {
    const { ctx } = await run('artistry', 'on', 400);
    const s = storyOf(ctx) as Story;
    expect(s.tension).toBeGreaterThanOrEqual(0);
    expect(s.tension).toBeLessThanOrEqual(100);
    const log = s.log ?? [];
    expect(log.length).toBeGreaterThan(10);
    // build beats and choices that don't serve the aim are never on top of each other
    const builds = log.filter((e) => e[2] === 'build' || e[2] === 'choice');
    for (let i = 1; i < builds.length; i++) expect(builds[i]![0] - builds[i - 1]![0]).toBeGreaterThanOrEqual(AIM_GAP);
    expect(conservation(ctx.store.log).problems).toEqual([]);
  }, 120_000);

  it('never writes to the world: asking and noting change only the player', async () => {
    const { ctx } = await run('power', 'on', 40);
    const before = ctx.store.log.length;
    for (const cls of ['build', 'peak', 'release', 'choice'] as const) { lets(ctx, cls, 'test'); noteBeat(ctx, 'test', cls); }
    expect(ctx.store.log.length).toBe(before);
  }, 60_000);

  it('the same commands typed meet the same beats', async () => {
    // (the game can't tell a tap from typing: replaying a tap-only run's commands as typed input gives the same turns)
    const a = await run('renown', 'on', 150);
    const cmds = a.lines.map((l) => l.split(' => ')[0]!);
    const job = playtestPlan().find((j) => j.destiny === 'renown')!;
    const b: string[] = [];
    const { simulate } = await import('../tools/sim.js');
    await simulate({ registry: coreRegistry(), systems: coreSystems, seed: job.seed, bot: 'tapper', turns: 150, botSeed: job.botSeed + 7, opening: cmds.slice(1), checkEvery: 500, lazySave: true,
      record: (_t, input, r) => { b.push(input + ' => ' + r.messages.flatMap((m) => (m.kind === 'text' ? [m.text] : [])).join(' | ')); } });
    expect(b).toEqual(a.lines);
  }, 120_000);
});
