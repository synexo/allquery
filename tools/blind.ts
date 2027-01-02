/**
 * A blind scoring kit: two or more playtest runs, renamed so a scorer can't tell which is which, with the instructions a
 * fresh scorer needs.
 *
 * Each run is its folded transcript (`<name>.txt`, as `npm run playtest` writes it), with `<name>-full.txt` and
 * `<name>-checks.md` beside it. They are copied into the out folder as `run-A.txt`, `run-A-full.txt`, `run-A-checks.md`,
 * `run-B...` in an order drawn from the seed, with anything that names a commit, a round or a score taken out (`scrub`).
 * Which run is which goes in `key.json`, in a folder of its own that the scorer is not shown. `scorer.md` is the brief.
 *
 *   npm run blind -- --out <dir> --key <dir> [--seed 7] a.txt b.txt ...
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { h32, rng } from '../engine/hash.js';

/** Where the rubric is kept between rounds; copied into the brief when it is there. */
export const RUBRIC_PATH = '/mnt/project-files/reviews/playtests/RUBRIC.md';

/** A short copy of the rubric, for when the kept one isn't there. */
export const RUBRIC = `# Playtest review rubric

Score each run on four things out of 10, and count bugs.

- **Fun** (would you keep playing?): 1-2 tedious, the same thing again and again; 5 some good moments between long dull
  stretches; 8 something worth reading most of the time, with surprises, danger and rewards; 10 hard to put down.
  Then, beside it: "From what you've seen, if you played this yourself making the decisions, what do you think the fun
  rating would be?"
- **Clarity** (do you know what is going on and why?): 1-2 contradictions, garbled or missing things; 5 mostly readable,
  often unclear why; 8 almost every turn makes sense; 10 never confused.
- **Progress** (getting somewhere?): 1-2 nothing marks the steps; 5 progress hard to see, long stalls; 8 steps come
  regularly and are marked; 10 a clear climb with a moment that feels earned.
- **Choice** (real, interesting choices?): 1-2 one option at a time, or options that don't matter; 5 most turns offer one
  obvious thing; 8 frequent choices with different consequences; 10 rich choices that shape the story.
- **Bugs per 1,000 turns**: distinct things the game does wrong (a contradiction, an offer that can't work, a wrong name
  or grammar slip, a loop it can't get out of), each counted once, divided by turns played, times 1,000.
`;

/** Joseph's question (Jan 2, 2027), asked after the fun score in every scored run from then on, word for word. */
export const PLAYED_Q = "From what you've seen, if you played this yourself making the decisions, what do you think the fun rating would be?";

/** Neutral names for n runs: run-A, run-B, ... (then run-AA, run-AB). */
export function neutralName(i: number): string {
  const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  return 'run-' + (i < 26 ? L[i] : L[Math.floor(i / 26) - 1]! + L[i % 26]);
}

/** The order the runs are shown in: a shuffle drawn from the seed. */
export function shuffled<T>(xs: T[], seed: number): T[] {
  const r = rng(seed), out = [...xs];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
  return out;
}

/**
 * Take out of a copied file anything that names a commit, a round or a score. In the header (the lines before the first
 * turn) and in a checks file: round numbers (`round-32`, `round 32`), the generator version, commit hashes and lines about
 * a commit, a branch or a score are taken out or masked. The turns themselves are the game's own words and are kept,
 * except a run's file name (`round-32-lineage`), which is masked wherever it appears.
 */
export function scrub(text: string, name: string, own: string[] = []): string {
  const lines = text.split('\n');
  const first = lines.findIndex((l) => /^\[\d+\] > /.test(l));
  const head = first < 0 ? lines.length : first;
  const names = own.filter(Boolean).sort((a, b) => b.length - a.length);
  const out: string[] = [];
  lines.forEach((l, i) => {
    let x = l;
    for (const n of names) x = x.split(n).join(name);
    if (i < head) {
      if (DROP.test(x)) return;
      x = x.replace(/\bround[- ]?\d+\b/gi, name).replace(/,? ?\bgenerator v\d+\b/gi, '').replace(/\b(?=[0-9a-f]*[a-f])(?=[0-9a-f]*\d)[0-9a-f]{7,40}\b/g, '(hidden)');
    } else x = x.replace(/\bround-\d+(?:-[a-z]+)*(?:-story-(?:on|off))?\b/g, name);
    out.push(x);
  });
  return out.join('\n');
}

/** A header or checks line that names a commit, a branch or a score is left out whole. */
export const DROP = /\bcommit\b|\bon (?:main|branch)\b|\bscored?\b|\bscores\b|\/10\b|\bout of 10\b/i;

/** The run's own name (its folded file's name without `.txt`), and its siblings. */
export function siblings(txt: string): { name: string; full: string; checks: string } {
  const p = resolve(txt), dir = dirname(p), name = basename(p).replace(/\.txt$/, '');
  return { name, full: join(dir, name + '-full.txt'), checks: join(dir, name + '-checks.md') };
}

/** The brief for a fresh scorer. */
export function scorerBrief(o: { names: string[]; rubric: string; turns?: number }): string {
  const list = o.names.map((n) => '- `' + n + '.txt` (folded), `' + n + '-full.txt` (every line), `' + n + '-checks.md` (automatic checks)').join('\n');
  return `# Scoring playtest runs, blind

You are scoring ${o.names.length} recorded runs of Allquery, a text game. They are named only by letter, in an order drawn
at random. You don't know which build or which change each one comes from, and you are not to find out: score what is in
front of you.

${list}

## Who is playing

The player is a bot, the **tapper**. It never types. Each turn it looks at the lines the game just sent that offer taps
(the \`[a | b | c]\` after a suggestion). Most of the time (80%) it taps the first tap of the last such line; the other
20% of the time, when there is more than one tap in all, it taps one of all the taps offered that turn at random. When
nothing is offered it types \`look\`. Its first command chooses its destiny. So it never weighs a choice: a scene's first
answer is the one it takes four times in five, and a choice that is offered but never tapped tells you nothing about what
the other answers would have done. Judge the game, not the bot: when something goes wrong because of how the bot picks,
say so and label it BOT.

## What you must not do

- You have never seen an earlier score for these runs or for this game, and you must not look for one: no earlier
  reviews, score files, issues, changelogs or notes, in this folder or anywhere else. Don't open anything but the files
  listed above.
- Don't guess which run is newer or what changed between them. If you notice something that seems to say so, ignore it
  and say in your report that you saw it (label it SCORING).

## How to read

- The folded transcript leaves out a line already shown earlier in the run and says how many were left out on that turn
  (\`(12 lines as before)\`), with the most repeated lines listed at the end. Late in a run about 70% of the lines are
  such repeats. Score fun as if every folded line had been read again: a long fold is a long stretch of reading the same
  thing, and it counts against fun. Use the \`-full\` file to see what was folded where it matters.
- Ambient lines about the room (the street, the weather, the light, what is fixed in place) are what a person would skim.
  Weigh them less than play: what the player did, what came of it, who they met, what changed.
- Read the \`-checks.md\` file of each run first. It counts loops, repeats and choices for you, so you can spend your
  reading on fun and choice.
- Pictures are given as their words (\`(picture) ...\`); read them as a player would glance at a picture.

## What to give

1. For each run, a score on each part of the rubric below for each 1,000-turn stretch (turns 1 to 1,000, 1,001 to
   2,000, ...${o.turns ? '; ' + stretches(o.turns) : ''}), and for the run as a whole, each with a sentence on why.
2. For each run, after its fun scores, your answer to this question, as a number out of 10 with a sentence on why (the
   fun score above stays as it is, so it can be compared with earlier rounds): "${PLAYED_Q}"
3. Which run is better, and why, in a short paragraph. Say how sure you are, and what would change your mind.
4. Your findings, each labelled:
   - **GAME**: something the game does wrong or dull (a bug, a repeat, a choice that leads nowhere, a dead stretch);
   - **BOT**: something that happened only because of how the tapper picks;
   - **SCORING**: something about these files or this brief that made scoring harder or may have biased you.
   Give each finding the run and the turns it was seen at.

## The rubric

${rubricFor(o.rubric)}
`;
}

const stretches = (turns: number) => { const n = Math.ceil(turns / 1000); return n === 1 ? 'a run of ' + turns + ' turns is one stretch' : n + ' stretches in a run of ' + turns + ' turns'; };

/** The rubric as the brief gives it: nothing about rounds or comparing scores, its headings under the brief's own. */
export function rubricFor(text: string): string {
  const out: string[] = [];
  for (const l of text.trim().split('\n')) {
    const x = l.replace(/[^.]*so scores can be compared\.\s*/i, '').replace(/\s*\(rounds? [\d ,to-]+\)/i, '').replace(/^(#+) /, '$1## ');
    if (x.trim() || !l.trim()) out.push(x);
  }
  return out.join('\n');
}

export interface BlindResult { out: string; key: string; runs: { name: string; from: string; files: string[] }[] }

/** Make the kit. */
export function blind(o: { runs: string[]; out: string; key: string; seed?: number; rubric?: string; turns?: number }): BlindResult {
  if (o.runs.length < 2) throw new Error('Give two or more runs to score blind.');
  const out = resolve(o.out), key = resolve(o.key);
  const inside = (a: string, b: string) => { const r = relative(b, a); return r === '' || (!r.startsWith('..') && !r.startsWith(sep) && !/^[a-zA-Z]:/.test(r)); };
  if (inside(key, out) || inside(out, key)) throw new Error('The key must go in a folder apart from the kit (the scorer is shown the kit, never the key).');
  for (const r of o.runs) if (!existsSync(r)) throw new Error('No run ' + r);
  const seed = o.seed ?? h32(String(Date.now()));
  const order = shuffled(o.runs.map((r) => resolve(r)), seed);
  mkdirSync(out, { recursive: true }); mkdirSync(key, { recursive: true });
  const rubric = o.rubric ?? (existsSync(RUBRIC_PATH) ? readFileSync(RUBRIC_PATH, 'utf8') : RUBRIC);
  const own = order.map((r) => siblings(r).name);
  const runs = order.map((r, i) => {
    const name = neutralName(i), sib = siblings(r), files: string[] = [];
    const put = (from: string, suffix: string) => {
      if (!existsSync(from)) return;
      const to = join(out, name + suffix);
      writeFileSync(to, scrub(readFileSync(from, 'utf8'), name, own));
      files.push(to);
    };
    put(r, '.txt'); put(sib.full, '-full.txt'); put(sib.checks, '-checks.md');
    return { name, from: r, files };
  });
  writeFileSync(join(out, 'scorer.md'), scorerBrief({ names: runs.map((r) => r.name), rubric, ...(o.turns ? { turns: o.turns } : {}) }));
  writeFileSync(join(key, 'key.json'), JSON.stringify({ seed, kit: out, runs: runs.map((r) => ({ name: r.name, from: r.from })) }, null, 1) + '\n');
  return { out, key, runs };
}

/** Turns in a run, read from its header ("..., 5000 turns."). */
export function turnsOf(txt: string): number | undefined {
  const m = /, (\d+) turns\./.exec(readFileSync(txt, 'utf8').slice(0, 2000));
  return m ? Number(m[1]) : undefined;
}

