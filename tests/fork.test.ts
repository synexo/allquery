import { describe, expect, it } from 'vitest';
import { loadRegistry } from '../tools/packs.js';
import { systems } from '../systems/index.js';
import { basePoints, compare, forkMarkdown, ForkMismatch, playBranches, playtestWorld, spread, summary } from '../tools/fork.js';

const registry = loadRegistry();

describe('the fork test', () => {
  it('spreads points over a window', () => {
    expect(spread([1, 2, 3, 50, 51, 99], 3, 0, 100)).toEqual([1, 50, 99]);
    expect(spread([5, 6], 4, 0, 100)).toEqual([5, 6]);
    expect(spread([5, 6, 200], 4, 0, 100)).toEqual([5, 6]);
  });

  it('replays deterministically, forks one branch per answer and reports them', async () => {
    const world = playtestWorld('lineage');
    const after = 20;
    const { base, points, jobs } = await basePoints({ registry, systems, world, points: 1, from: 40, to: 90, after });
    expect(points).toHaveLength(1);
    const p = points[0]!, job = jobs[0]!;
    expect(p.answers.length).toBeGreaterThanOrEqual(2);
    expect(p.answers.every((a) => a.startsWith('choose '))).toBe(true);
    // the run's own answer, replayed, gives the run's own turns after the fork too
    const f = p.turn + 1;
    const [again] = await playBranches({ registry, systems, ...job, answers: [p.took] });
    expect(again!.turns.map((t) => t.input)).toEqual(base.recs.slice(f, f + after + 1).map((t) => t.input));
    expect(again!.turns.map((t) => t.lines)).toEqual(base.recs.slice(f, f + after + 1).map((t) => t.lines));
    expect(again!.outcome).toEqual(base.ends.get(f));
    // a replay that doesn't match the run is refused
    const bad = job.lines.map((l, i) => (i === job.lines.length - 1 ? [...l, 'a line the run never saw'] : l));
    await expect(playBranches({ registry, systems, ...job, lines: bad, answers: [p.answers[0]!] })).rejects.toBeInstanceOf(ForkMismatch);
    // every answer branches off (the run's own answer among them, matching the run), and the report names each
    const branches = await playBranches({ registry, systems, ...job });
    expect(branches.map((b) => b.answer)).toEqual(p.answers);
    for (const b of branches) { expect(b.turns[0]!.input).toBe(b.answer); expect(b.turns).toHaveLength(after + 1); expect(b.turns.every((t) => typeof t.state === 'string')).toBe(true); }
    expect(branches.find((b) => b.answer === p.took)?.turns.map((t) => t.lines)).toEqual(p.answers.includes(p.took) ? base.recs.slice(f, f + after + 1).map((t) => t.lines) : undefined);
    const r = compare(p, branches);
    expect(r.unique).toHaveLength(branches.length);
    const report = { world, after, from: 40, to: 90, candidates: 1, points: [r], ms: 0, replays: branches.length };
    const md = forkMarkdown(report);
    for (const a of p.answers) expect(md).toContain('`' + a + '`');
    expect(summary(report).points).toBe(1);
  }, 120_000);
});
