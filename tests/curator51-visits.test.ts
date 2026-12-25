/**
 * Version 51, phase 3b of the tap curator (docs/tap-curator.md): people of the home country come to a player who waits
 * in one of its towns (with a want, work, trouble, news, a finished job to collect, or, for lineage, the one courted),
 * a job's place has a scene of its own, and a long way to a job is one journey, not a journey beside a step.
 */
import { describe, expect, it } from 'vitest';
import { coreRegistry, coreSystems } from './lib/helpers.js';
import { playDestiny } from '../tools/destiny.js';
import { playtestPlan } from '../tools/playtest.js';
import { DECKS } from '../systems/decks.js';
import type { GameContext } from '../engine/game.js';

const MOVE = /^(?:go|travel|press on)\b/;
async function run(destiny: string, turns = 300) {
  const job = playtestPlan().find((j) => j.destiny === destiny)!;
  const lines: { cmd: string; out: string[] }[] = [];
  let c: GameContext | undefined;
  await playDestiny({ registry: coreRegistry(), systems: coreSystems, seed: job.seed, destiny, botSeed: job.botSeed, turns,
    record: (_t, input, r, g) => {
      c = (g as unknown as { ctx: GameContext }).ctx ?? (g as unknown as GameContext);
      lines.push({ cmd: input, out: r.messages.flatMap((m) => (m.kind === 'text' ? [m.text] : [])) });
    } });
  const times = ((c!.player as { scenes?: { times?: Record<string, number> } }).scenes?.times ?? {});
  return { lines, c: c!, times };
}

describe('version 51, phase 3b: people come to you, and job sites', () => {
  it('visit and site decks have answers that change something, and the courted have a visit of their own', () => {
    const visits = DECKS.filter((D) => D.role === 'visit');
    expect(visits.map((D) => D.id).sort()).toEqual(['visit.ask', 'visit.collect', 'visit.court', 'visit.errand', 'visit.gift', 'visit.lend', 'visit.letter', 'visit.market', 'visit.mend', 'visit.news', 'visit.song', 'visit.tale', 'visit.trouble']);
    expect(DECKS.find((D) => D.id === 'visit.court')!.d).toBe('lineage');
    expect(DECKS.some((D) => D.role === 'site')).toBe(true);
    for (const D of [...visits, ...DECKS.filter((x) => x.role === 'site')]) for (const opts of Object.values(D.beats)) for (const o of opts) expect(Object.keys(o.eff).length > 0 || !!o.next, D.id + ' ' + o.w).toBe(true);
  });

  for (const d of ['lineage', 'skill']) {
    it(d + ': waiting in a town brings visitors, a job site has its scene, and under a fifth of turns move', async () => {
      const { lines, times } = await run(d);
      expect(times['visit'] ?? 0).toBeGreaterThanOrEqual(5);
      const moving = lines.filter((l) => MOVE.test(l.cmd)).length;
      expect(moving / lines.length).toBeLessThan(0.2);
      // a long way to a job is offered as one journey: never a journey and a step the same way on one line
      for (const l of lines) for (const s of l.out) expect(/in one go, or go (?:north|south|east|west) a step at a time/.test(s), s).toBe(false);
    }, 300_000);
  }

  it('a job site scene comes in some destiny run', async () => {
    let sites = 0;
    for (const d of ['lineage', 'skill', 'power']) sites += (await run(d)).times['site'] ?? 0;
    expect(sites).toBeGreaterThan(0);
  }, 600_000);
});
