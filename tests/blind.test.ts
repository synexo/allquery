import { describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { blind, neutralName, scrub, shuffled } from '../tools/blind.js';

const head = (round: number) => [
  'Playtest run: destiny lineage (found a household with an heir come of age), world "playtest", generator v51, 2000 turns.',
  'The player only taps what the game suggests (a bot); the first command chooses the destiny.',
  'Tested on main at commit 1a2b3c4d.',
  'Reviewer score: 6/10.',
  'Destiny fulfilled on turn 686. Deaths: 1.',
  '',
  '[1] > look  @-5,-10,0',
  'You open your eyes beside a round-windowed house.',
  'Round ' + round + ' of the games begins in the square.',
].join('\n');

function runIn(dir: string, name: string, round: number): string {
  writeFileSync(join(dir, name + '.txt'), head(round) + '\n');
  writeFileSync(join(dir, name + '-full.txt'), head(round) + '\n(full)\n');
  writeFileSync(join(dir, name + '-checks.md'), '# Automatic checks: ' + name + '\n\n2000 turns. Turns spent in loops: 0.\n- a branch of the river\n');
  return join(dir, name + '.txt');
}

describe('the blind scoring kit', () => {
  it('names runs neutrally, in an order drawn from the seed', () => {
    expect([0, 1, 25, 26].map(neutralName)).toEqual(['run-A', 'run-B', 'run-Z', 'run-AA']);
    expect(shuffled([1, 2, 3, 4, 5], 7)).toEqual(shuffled([1, 2, 3, 4, 5], 7));
    expect([...shuffled([1, 2, 3, 4, 5], 7)].sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it('takes rounds, commits and scores out of the header and keeps the game\'s words', () => {
    const s = scrub(head(32), 'run-A', ['round-32-lineage']);
    expect(s).not.toMatch(/commit|score|6\/10|generator v51/i);
    expect(s).toContain('Destiny fulfilled on turn 686');
    expect(s).toContain('round-windowed house');
    expect(s).toContain('Round 32 of the games');
  });

  it('copies runs under neutral names, writes the brief and keeps the key apart', () => {
    const root = mkdtempSync(join(tmpdir(), 'blind-'));
    const src = join(root, 'src'); mkdirSync(src);
    const a = runIn(src, 'round-32-lineage', 32), b = runIn(src, 'round-33-lineage', 33);
    const out = join(root, 'kit'), key = join(root, 'key');
    expect(() => blind({ runs: [a, b], out, key: join(out, 'key') })).toThrow(/apart/);
    const r = blind({ runs: [a, b], out, key, seed: 3, rubric: '# Rubric\n\nFun, clarity, progress, choice.' });
    expect(readdirSync(out).sort()).toEqual(['run-A-checks.md', 'run-A-full.txt', 'run-A.txt', 'run-B-checks.md', 'run-B-full.txt', 'run-B.txt', 'scorer.md']);
    for (const f of readdirSync(out)) {
      const t = readFileSync(join(out, f), 'utf8');
      expect(t).not.toMatch(/round-3\d|commit|6\/10/);
    }
    expect(readFileSync(join(out, 'run-A-checks.md'), 'utf8')).toContain('a branch of the river');
    const k = JSON.parse(readFileSync(join(key, 'key.json'), 'utf8')) as { seed: number; runs: { name: string; from: string }[] };
    expect(k.seed).toBe(3);
    expect(k.runs.map((x) => x.from).sort()).toEqual([a, b].sort());
    expect(r.runs.map((x) => x.name)).toEqual(['run-A', 'run-B']);
    expect(existsSync(join(out, 'key.json'))).toBe(false);
    const brief = readFileSync(join(out, 'scorer.md'), 'utf8');
    for (const w of ['80%', '20%', 'never seen an earlier score', '70%', 'skim', '1,000-turn', 'which run is better', 'GAME', 'BOT', 'SCORING', '# Rubric']) expect(brief.toLowerCase()).toContain(w.toLowerCase());
  });
});
