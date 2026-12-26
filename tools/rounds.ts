/**
 * Pages for the destiny review rounds (11 to 20), built with the sample sessions: a results page for each round in
 * `rounds/round-<n>.json` (with the round's notes from `rounds/round-<n>.md`, if any), and the Destiny run: the best run
 * of the latest round (or the run `rounds/featured.json` names), replayed and written out in full, a chapter page for each
 * step toward its destiny.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Registry } from '../engine/packs.js';
import type { Message, Scene4 } from '../engine/index.js';
import { systems } from '../systems/index.js';
import { stepsFor, DESTINIES } from '../systems/destiny.js';

/** The steps as the newest game asks them (the Destiny run is played again now). */
const STEPS = stepsFor(Infinity);
import { playDestiny, KINDS, type DestinyRun, type RoundSummary } from './destiny.js';
import { esc, page, messageHtml, type Pictures } from './samples.js';

export interface RoundLink { href: string; title: string; blurb: string }
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const pct = (x: number) => Math.round(x * 100) + '%';
// Shares of turns move by tenths between rounds, so they keep one decimal (round 13's review read equal whole
// percents as a copy bug).
const pct1 = (x: number) => (Math.round(x * 1000) / 10).toFixed(1) + '%';
/** A step's words as the round's games asked it (rounds before version 36 kept no version). */
const stepWord = (d: string, s: string, v?: number) => stepsFor(v ?? 35)[d as keyof typeof STEPS]?.steps.find((x) => x.id === s)?.word ?? s;

/** A little markdown: headings, bullets and paragraphs. */
function notesHtml(md: string): string {
  const out: string[] = [];
  let list: string[] = [];
  const flush = () => { if (list.length) out.push('<ul>' + list.map((l) => '<li>' + inline(l) + '</li>').join('') + '</ul>'); list = []; };
  const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  for (const para of md.split(/\n\s*\n/)) {
    for (const line of para.split('\n')) {
      if (/^\s*[-*] /.test(line)) { list.push(line.replace(/^\s*[-*] /, '')); continue; }
      flush();
      if (/^#{1,3} /.test(line)) out.push('<h2>' + inline(line.replace(/^#+ /, '')) + '</h2>');
      else if (line.trim()) out.push('<p class="blurb">' + inline(line) + '</p>');
    }
    flush();
  }
  return out.join('\n');
}

function resultsPage(n: number, S: RoundSummary, prev: RoundSummary | null, notes: string | null, ref: string, run: RoundLink | null): string {
  const GV = S.goals ?? S.version ?? 35, ST = stepsFor(GV);
  const rows = DESTINIES.map((d) => {
    const x = S.destinies[d]!, p = prev?.destinies[d];
    const was = p ? ' (round ' + prev!.round + ': ' + pct(p.rate) + ')' : '';
    const steps = ST[d].steps.filter((s) => x.steps[s.id]).map((s) => { const v = x.steps[s.id]!; return esc(s.word) + ': ' + v.reached + '/' + x.runs + (v.median !== null ? ', turn ' + v.median : ''); }).join('<br>');
    const stalls = Object.entries(x.stalls).sort((a, b) => b[1] - a[1]).map(([k, v]) => esc(stepWord(d, k, GV)) + ' (' + v + ')').join(', ') || 'none';
    // the target: more than 10% and fewer than 50% of runs
    const verdict = x.rate > 0.1 && x.rate < 0.5 ? 'on target' : x.rate >= 0.5 ? 'too easy' : 'too hard';
    return `<tr><td><b>${cap(d)}</b><br>${esc(ST[d].goal)}</td><td>${x.reached}/${x.runs}<br><b>${pct(x.rate)}</b>, ${verdict}${esc(was)}</td><td>${steps}</td><td>${stalls}</td><td>${(x.deaths / Math.max(1, x.runs)).toFixed(1)}</td></tr>`;
  }).join('\n');
  const total = Object.values(S.kinds).reduce((a, b) => a + b, 0) || 1;
  const kinds = [...KINDS.map(([k]) => k), 'other'].filter((k) => S.kinds[k]).map((k) => `<tr><td>${k}</td><td>${pct1(S.kinds[k]! / total)}</td>${prev ? `<td>${prev.kinds[k] ? pct1(prev.kinds[k]! / (Object.values(prev.kinds).reduce((a, b) => a + b, 0) || 1)) : '-'}</td>` : ''}</tr>`).join('');
  return page('Round ' + n + ' results - Allquery destinies', `<header><p class="crumb"><a href="index.html">All sample sessions</a></p>
<h1>Round ${n}: how often each destiny is reached</h1>
<p class="blurb">${S.runs} runs by a player who only taps what the game offers, ${S.runs / DESTINIES.length} for each destiny, ${S.turns.toLocaleString('en')} turns each (about ${Math.round(S.turns * 10 / 1440)} days of the game's time). The aim is that each destiny is reached in more than 10% and fewer than 50% of runs.</p>
${run ? `<p class="meta"><a href="${esc(run.href)}">${esc(run.title)}</a>: ${esc(run.blurb)}</p>` : ''}
</header>
<main>
${notes ? notesHtml(notes) : ''}
<h2>Destinies</h2>
<div class="wrap"><table><tr><th>Destiny</th><th>Reached</th><th>Steps (runs, median turn)</th><th>Where the others stopped</th><th>Deaths a run</th></tr>
${rows}</table></div>
<h2>How the turns were spent</h2>
<p class="meta">${pct(S.tappedShare)} of turns were a tap of what the game offered. ${S.deathsPerRun.toFixed(1)} deaths a run.${S.causes && Object.keys(S.causes).length ? ' Most often ' + Object.entries(S.causes).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => esc(k) + ' (' + v + ')').join(', ') + '.' : ''}</p>
<div class="wrap"><table><tr><th>Kind</th><th>Round ${n}</th>${prev ? `<th>Round ${prev.round}</th>` : ''}</tr>${kinds}</table></div>
${S.failures.length ? '<h2>Problems the runs found</h2><ul>' + S.failures.map((f) => '<li>' + esc(f) + '</li>').join('') + '</ul>' : ''}
</main>
<footer>Made by <code>npm run destiny</code> and <code>npm run samples</code> from Allquery ${esc(ref)}.</footer>`);
}

/** How many turns between pictures on the Destiny run (other views are said in a line). */
const PICTURE_EVERY = 30;

/** The most turns on one chapter page. */
const CHAPTER_MAX = 400;

/**
 * A run chosen by hand for the Destiny run page, in place of the latest round's best (`rounds/featured.json`): the
 * seeds and settings of a playtest run a reviewer scored well, replayed on the code being built, and why it was chosen.
 */
export interface Featured { seed: string; destiny: string; botSeed: number; turns: number; story?: 'on' | 'off'; why: string }

async function destinyRun(reg: Registry, pics: Pictures, ref: string, n: number, best: NonNullable<RoundSummary['best']> & { story?: 'on' | 'off'; why?: string }, turns: number): Promise<{ files: Map<string, string>; link: RoundLink }> {
  const log: { n: number; input: string; messages: Message[] }[] = [];
  const run: DestinyRun = await playDestiny({ registry: reg, systems, seed: best.seed, destiny: best.destiny, botSeed: best.botSeed, turns, ...(best.story ? { story: best.story } : {}), record: (t, input, r) => log.push({ n: t + 1, input, messages: r.messages }) });
  const steps = STEPS[best.destiny as keyof typeof STEPS].steps;
  const marks = steps.map((s) => ({ s, at: run.marks[best.destiny]?.[s.id] })).filter((x): x is { s: typeof steps[number]; at: number } => x.at !== undefined).sort((a, b) => a.at - b.at);
  // chapters end at each step reached; the last is what came after
  const chapters: { title: string; from: number; to: number }[] = [];
  let from = 1;
  // a long stretch is split into parts of CHAPTER_MAX turns, so no page is too big for a phone
  const add = (title: string, a: number, b: number) => {
    const parts = Math.ceil((b - a + 1) / CHAPTER_MAX);
    for (let k = 0; k < parts; k++) chapters.push({ title: parts > 1 ? title + ' (part ' + (k + 1) + ' of ' + parts + ')' : title, from: a + k * CHAPTER_MAX, to: Math.min(b, a + (k + 1) * CHAPTER_MAX - 1) });
  };
  for (const m of marks) { if (m.at >= from) { add(cap(m.s.word), from, m.at); from = m.at + 1; } }
  if (from <= log.length) add(run.reached ? 'After: the world goes on' : 'Still on the way', from, log.length);
  const files = new Map<string, string>();
  const slug = (i: number) => 'destiny-run-' + (i + 1) + '.html';
  const nav = (i: number) => `<p class="meta">${i > 0 ? `<a href="${slug(i - 1)}">Previous chapter</a> · ` : ''}<a href="destiny-run.html">All chapters</a>${i < chapters.length - 1 ? ` · <a href="${slug(i + 1)}">Next chapter</a>` : ''}</p>`;
  chapters.forEach((ch, i) => {
    const parts: string[] = [];
    let lastPic = -PICTURE_EVERY;
    for (const t of log.slice(ch.from - 1, ch.to)) {
      parts.push(`<p class="me" id="t${t.n}"><small><a href="#t${t.n}">${t.n}</a></small>${esc(t.input)}</p>`);
      for (const m of t.messages) {
        if (m.kind === 'scene') {
          const town = !!(m.scene as Scene4).art4?.town;
          if (t.n - lastPic >= PICTURE_EVERY || (town && t.n - lastPic >= 10)) { lastPic = t.n; parts.push(messageHtml(m, pics)); }
          else parts.push(`<p class="same">${esc(m.caption)}</p>`);
          continue;
        }
        if (m.kind === 'art') { if (m.art.view !== 'map') parts.push(messageHtml(m, pics)); continue; }
        if (m.kind === 'text' && m.style === 'pre') continue;
        parts.push(messageHtml(m, pics));
      }
    }
    files.set(slug(i), page('Chapter ' + (i + 1) + ': ' + ch.title + ' - Allquery Destiny run', `<header><p class="crumb"><a href="destiny-run.html">The Destiny run</a></p>
<h1>Chapter ${i + 1}: ${esc(ch.title)}</h1><p class="meta">Turns ${ch.from} to ${ch.to}</p>${nav(i)}</header>
<main id="log">
${parts.join('\n')}
</main>
<footer>${nav(i)}Made by <code>npm run samples</code> from Allquery ${esc(ref)}.</footer>`));
  });
  const goal = STEPS[best.destiny as keyof typeof STEPS].goal;
  const toc = chapters.map((ch, i) => `<li><a href="${slug(i)}">Chapter ${i + 1}: ${esc(ch.title)}</a> <span class="meta">turns ${ch.from} to ${ch.to}</span></li>`).join('\n');
  const blurb = 'A player who only taps set their heart on ' + cap(best.destiny) + ' (to ' + goal + ') and ' + (run.reached ? 'got there on turn ' + run.reached : 'was still on the way') + ', then played on to turn ' + log.length + '.';
  files.set('destiny-run.html', page('The Destiny run - Allquery', `<header><p class="crumb"><a href="index.html">All sample sessions</a></p>
<h1>The Destiny run: ${esc(cap(best.destiny))}</h1>
<p class="blurb">${esc(blurb)} ${best.why ? esc(best.why) : `It is the best run of round ${n}: of the destinies reached least often, the one reached soonest.`} Every turn is here, as the game answered it; a picture is shown every ${PICTURE_EVERY} turns or so, and the other views are named in a line.</p>
<p class="meta">World seed <b>${esc(best.seed)}</b>${best.story === 'on' ? ' · the storyteller on' : ''} · ${run.deaths} death${run.deaths === 1 ? '' : 's'} · ${Math.round(run.tapped / Math.max(1, log.length) * 100)}% of turns a tap${best.why ? '' : ` · <a href="round-${n}.html">Round ${n} results</a>`}</p>
</header>
<main><ol>
${toc}
</ol></main>
<footer>Made by <code>npm run samples</code> from Allquery ${esc(ref)}.</footer>`));
  return { files, link: { href: 'destiny-run.html', title: 'The Destiny run: ' + cap(best.destiny), blurb } };
}

/** Pages for every round in `dir`, and links for the index (the Destiny run first). */
export async function buildRounds(reg: Registry, pics: Pictures, ref: string, dir = join(process.cwd(), 'rounds'), turns?: number): Promise<{ files: Map<string, string>; links: RoundLink[] }> {
  const files = new Map<string, string>(), links: RoundLink[] = [];
  if (!existsSync(dir)) return { files, links };
  const rounds = readdirSync(dir).map((f) => /^round-(\d+)\.json$/.exec(f)).filter((m): m is RegExpExecArray => !!m).map((m) => Number(m[1])).sort((a, b) => a - b);
  if (!rounds.length) return { files, links };
  const load = (n: number) => (JSON.parse(readFileSync(join(dir, 'round-' + n + '.json'), 'utf8')) as { summary: RoundSummary }).summary;
  const latest = rounds[rounds.length - 1]!, L = load(latest);
  let run: RoundLink | null = null;
  const featuredFile = join(dir, 'featured.json');
  const featured = existsSync(featuredFile) ? JSON.parse(readFileSync(featuredFile, 'utf8')) as Featured : null;
  const best = featured ? { ...featured, reached: 0 } : L.best;
  if (best) {
    const r = await destinyRun(reg, pics, ref, latest, best, turns ?? (featured ? featured.turns : L.turns));
    for (const [k, v] of r.files) files.set(k, v);
    run = r.link;
    links.push(run);
  }
  for (const n of [...rounds].reverse()) {
    const S = load(n), i = rounds.indexOf(n), prev = i > 0 ? load(rounds[i - 1]!) : null;
    const notesFile = join(dir, 'round-' + n + '.md');
    files.set('round-' + n + '.html', resultsPage(n, S, prev, existsSync(notesFile) ? readFileSync(notesFile, 'utf8') : null, ref, n === latest && !featured ? run : null));
    const rates = DESTINIES.map((d) => cap(d) + ' ' + pct(S.destinies[d]?.rate ?? 0)).join(', ');
    links.push({ href: 'round-' + n + '.html', title: 'Round ' + n + ' results', blurb: S.runs + ' tap-only runs of ' + S.turns.toLocaleString('en') + ' turns: ' + rates + '.' });
  }
  return { files, links };
}
