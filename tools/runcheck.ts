/**
 * Automatic checks over a recorded playtest run (the `-full.txt` transcript `npm run playtest` writes), so reviewers can
 * spend their reading on fun and choice. It finds:
 *
 * - **loops**: stretches where the player keeps to a few rooms (`LOOP_ROOMS` or fewer over `LOOP_TURNS` turns or more),
 *   a round of three to six rooms walked three times running (a circle), and two rooms walked back and forth;
 * - **repeated taps**: one command tapped again and again within a short span;
 * - **repeated lines**: a line said twice in one turn, and the lines said most often in the run;
 * - **clashing advice**: two suggestions in one turn that tap different things, and a hint whose words name one direction
 *   while its tap goes another.
 *
 * It also scores **choice** (`choice`: the share of turns that offer two or more real options, taps that are not a move
 * and not the same as another), gives **story evidence** (`story`: the longest stretches between story beats and the people met
 * again and again), and counts **folded repeats** (`folds`: lines the folded transcript left out as already
 * said, each one something a human player would have read again).
 *
 * Rooms come from the `@x,y,z` the recorder puts after each command (older transcripts without it fall back to the
 * place line, the one with ` · `). Pure: text in, findings out.
 */

export interface Turn { n: number; cmd: string; at: string; lines: string[] }
export interface Finding { kind: 'loop' | 'circle' | 'ping-pong' | 'back again' | 'repeated tap' | 'doubled line' | 'frequent line' | 'clashing advice' | 'wrong direction'; from: number; to: number; count: number; what: string }

export const LOOP_TURNS = 30;
export const LOOP_ROOMS = 4;
/** Issue #299: steps between the same two rooms, PING_STEPS or more within PING_SPAN turns, even with a talk or a look
 * between them (a strict A, B, A, B of ten turns missed six steps between two rooms, and eight with talks between). */
export const PING_STEPS = 6, PING_SPAN = 20;
/** Issue #299: the same journey ending in the same room BACK_MIN times within BACK_SPAN turns, having gone elsewhere
 * between (a journey to a job's place, a wait, a journey away, and back again). */
export const BACK_MIN = 4, BACK_SPAN = 60;
/** A circle: the same round of CIRCLE_ROOMS_MIN to CIRCLE_ROOMS_MAX rooms walked CIRCLE_ROUNDS times running (#179: west,
 * north, south, east round four rooms of a crypt, three times a visit, and the loop check saw nothing). */
export const CIRCLE_ROOMS_MIN = 3, CIRCLE_ROOMS_MAX = 6, CIRCLE_ROUNDS = 3;
export const TAP_SPAN = 60;
export const TAP_MIN = 12;
/** Taps that are fine to repeat (resting and waiting out a watch). */
const RESTFUL = /^(wait|sleep|rest|look|status|journal)\b/;
const DIRS = ['north', 'south', 'east', 'west', 'northeast', 'northwest', 'southeast', 'southwest', 'up', 'down'];

/** Split a transcript into turns. */
export function parseRun(text: string): Turn[] {
  const out: Turn[] = [];
  let cur: Turn | null = null;
  for (const l of text.split(/\r?\n/)) {
    const m = /^\[(\d+)\] > (.*?)(?:\s+@(-?\d+,-?\d+,-?\d+))?$/.exec(l);
    if (m) { cur = { n: Number(m[1]), cmd: m[2]!.trim(), at: m[3] ?? '', lines: [] }; out.push(cur); continue; }
    if (cur && l) cur.lines.push(l);
  }
  // no positions recorded: the place line stands for the room
  let last = '';
  for (const t of out) if (!t.at) { const p = t.lines.find((l) => l.includes(' · ') && !l.startsWith('(picture)')); if (p) last = p; t.at = last; }
  return out;
}

const tapsOf = (l: string) => /\s\s\[([^\]]*)\]$/.exec(l)?.[1]?.split(' | ') ?? [];

/** Taps that only move the player: a step, a walk or a journey. */
const MOVE = /^(?:go\b|travel\b|walk\b|climb\b|enter\b|leave\b|(?:north|south|east|west|northeast|northwest|southeast|southwest|up|down|n|s|e|w|ne|nw|se|sw|u|d)$)/;

/**
 * How much real choice a run offered: a turn counts when the taps it offers (every suggestion line's taps together) hold
 * two or more different commands that are not moves.
 */
export function choice(turns: Turn[]): { turns: number; choices: number; score: number } {
  let choices = 0;
  for (const t of turns) {
    const real = new Set<string>();
    for (const l of t.lines) for (const tap of tapsOf(l)) { const c = tap.trim().toLowerCase(); if (c && !MOVE.test(c)) real.add(c); }
    if (real.size >= 2) choices++;
  }
  return { turns: turns.length, choices, score: turns.length ? choices / turns.length : 0 };
}

/** Folded repeats in a folded transcript: lines left out as already said, by turn, with the longest runs of folding turns. */
export function folds(folded: string): { lines: number; turns: number; stretches: { from: number; to: number; lines: number }[] } {
  let lines = 0, turns = 0, n = 0;
  const per: [number, number][] = [];
  for (const l of folded.split(/\r?\n/)) {
    const t = /^\[(\d+)\] > /.exec(l);
    if (t) { n = Number(t[1]); continue; }
    const f = /^\((\d+) lines? as before\)$/.exec(l);
    if (f && n) { lines += Number(f[1]); turns++; per.push([n, Number(f[1])]); }
  }
  const stretches: { from: number; to: number; lines: number }[] = [];
  for (const [t, k] of per) {
    const last = stretches[stretches.length - 1];
    if (last && t - last.to <= 2) { last.to = t; last.lines += k; } else stretches.push({ from: t, to: t, lines: k });
  }
  return { lines, turns, stretches: stretches.filter((s) => s.to - s.from >= 10).sort((a, b) => b.lines - a.lines).slice(0, 8) };
}

/** Every finding in one run, in order of where it starts. */
export function checkRun(turns: Turn[]): Finding[] {
  const out: Finding[] = [];
  // loops: a window of LOOP_TURNS turns that stays in LOOP_ROOMS rooms or fewer, grown while it holds, above ground or below
  let i = 0;
  while (i + LOOP_TURNS <= turns.length) {
    const rooms = (a: number, b: number) => new Set(turns.slice(a, b).map((t) => t.at));
    const moves = (a: number, b: number) => turns.slice(a, b).filter((t) => /^(go|travel|press on|head back|n|s|e|w|ne|nw|se|sw|u|d|north|south|east|west|up|down)\b/.test(t.cmd)).length;
    if (rooms(i, i + LOOP_TURNS).size <= LOOP_ROOMS && rooms(i, i + LOOP_TURNS).size > 1 && moves(i, i + LOOP_TURNS) >= LOOP_TURNS / 2) {
      let j = i + LOOP_TURNS;
      while (j < turns.length && rooms(i, j + 1).size <= LOOP_ROOMS) j++;
      out.push({ kind: 'loop', from: turns[i]!.n, to: turns[j - 1]!.n, count: moves(i, j), what: 'walked between ' + rooms(i, j).size + ' rooms: ' + [...rooms(i, j)].join(' / ') });
      i = j;
    } else i++;
  }
  // circles: a round of three to six rooms walked again and again (each turn's room the one a round before), shorter than
  // a loop's window, so a few times round on a visit is still seen; a stretch inside a loop already found is left out
  const inLoop = (n: number) => out.some((x) => x.kind === 'loop' && x.from <= n && n <= x.to);
  for (let k = 0; k < turns.length;) {
    let best: { p: number; end: number } | undefined;
    for (let p = CIRCLE_ROOMS_MIN; p <= CIRCLE_ROOMS_MAX; p++) {
      if (k + p >= turns.length || new Set(turns.slice(k, k + p).map((t) => t.at)).size !== p) continue;
      let j = k + p;
      while (j < turns.length && turns[j]!.at === turns[j - p]!.at) j++;
      if (j - k >= p * CIRCLE_ROUNDS && (!best || j > best.end)) best = { p, end: j };
    }
    if (best && !inLoop(turns[k]!.n)) {
      const round = turns.slice(k, k + best.p);
      out.push({ kind: 'circle', from: turns[k]!.n, to: turns[best.end - 1]!.n, count: Math.floor((best.end - k) / best.p), what: 'round ' + best.p + ' rooms: ' + round.map((t) => t.at).join(' / ') + ' (' + round.map((t) => t.cmd).join(', ') + ')' });
      k = best.end;
    } else k++;
  }
  // ping-pong: steps between the same two rooms again and again, whatever is done in either room between them
  const steps = new Map<string, number[]>();
  for (let k = 1; k < turns.length; k++) {
    const a = turns[k - 1]!.at, b = turns[k]!.at;
    // single steps only: a journey there and back again is 'back again'
    const pa = a.split(',').map(Number), pb = b.split(',').map(Number);
    // (round 41: a step on the diagonal, or press on going one room each way, counts too; a scorer found 430 turns of press on
    // between two rooms a step apart on the diagonal that no check saw)
    if (a === b || Math.max(...pa.map((x, i) => Math.abs(x - pb[i]!))) !== 1) continue;
    const pair = a < b ? a + ' / ' + b : b + ' / ' + a;
    (steps.get(pair) ?? steps.set(pair, []).get(pair)!).push(k);
  }
  for (const [pair, ks] of steps) {
    for (let i = 0; i < ks.length;) {
      let e = i;
      // a stretch: each step within PING_SPAN turns of the step PING_STEPS - 1 before it
      while (e + 1 < ks.length && ks[e + 1]! - ks[Math.max(i, e + 2 - PING_STEPS)]! < PING_SPAN) e++;
      if (e - i + 1 >= PING_STEPS && ks[i + PING_STEPS - 1]! - ks[i]! < PING_SPAN) {
        const first = turns[ks[i]! - 1]!, last = turns[ks[e]!]!;
        out.push({ kind: 'ping-pong', from: first.n, to: last.n, count: e - i + 1, what: 'back and forth: ' + pair + ' (' + turns[ks[i]!]!.cmd + ', ' + turns[ks[i + 1]!]!.cmd + ')' });
        i = e + 1;
      } else i++;
    }
  }
  // back again: one journey ending in the same room again and again, with time spent elsewhere between
  const ends = new Map<string, number[]>();
  for (let k = 1; k < turns.length; k++) {
    const t = turns[k]!;
    if (!/^travel\b/.test(t.cmd) || t.at === turns[k - 1]!.at) continue;
    const key = t.cmd + ' @' + t.at;
    (ends.get(key) ?? ends.set(key, []).get(key)!).push(k);
  }
  for (const [key, ks] of ends) {
    for (let i = 0; i + BACK_MIN - 1 < ks.length;) {
      if (ks[i + BACK_MIN - 1]! - ks[i]! >= BACK_SPAN) { i++; continue; }
      let e = i + BACK_MIN - 1;
      while (e + 1 < ks.length && ks[e + 1]! - ks[e + 2 - BACK_MIN]! < BACK_SPAN) e++;
      out.push({ kind: 'back again', from: turns[ks[i]!]!.n, to: turns[ks[e]!]!.n, count: e - i + 1, what: key });
      i = e + 1;
    }
  }
  // repeated taps: one command TAP_MIN times or more within TAP_SPAN turns
  const seen = new Map<string, number>();
  for (let k = 0; k < turns.length; k++) {
    const c = turns[k]!.cmd;
    if (RESTFUL.test(c) || (seen.get(c) ?? -1) >= k) continue;
    const at: number[] = [];
    for (let j = k; j < turns.length && j < k + TAP_SPAN * 4; j++) if (turns[j]!.cmd === c) { if (at.length && j - at[at.length - 1]! > TAP_SPAN) break; at.push(j); }
    seen.set(c, at[at.length - 1]!);
    if (at.length >= TAP_MIN) out.push({ kind: 'repeated tap', from: turns[at[0]!]!.n, to: turns[at[at.length - 1]!]!.n, count: at.length, what: c });
  }
  // lines: said twice in one turn; and the lines said most often (not room words or pictures)
  const doubled = new Map<string, number[]>(), often = new Map<string, number[]>();
  for (const t of turns) {
    const here = new Set<string>();
    for (const l of t.lines) {
      if (l.startsWith('(picture)')) continue;
      if (here.has(l)) (doubled.get(l) ?? doubled.set(l, []).get(l)!).push(t.n);
      here.add(l);
      if (!/^Suggest:/.test(l)) (often.get(l) ?? often.set(l, []).get(l)!).push(t.n);
    }
  }
  for (const [l, ns] of doubled) out.push({ kind: 'doubled line', from: ns[0]!, to: ns[ns.length - 1]!, count: ns.length, what: l });
  const places = new Set(turns.flatMap((t) => t.lines.filter((l) => l.includes(' · '))));
  const top = [...often].filter(([l, ns]) => ns.length >= turns.length / 50 && !places.has(l) && l.length < 200).sort((a, b) => b[1].length - a[1].length).slice(0, 15);
  for (const [l, ns] of top) out.push({ kind: 'frequent line', from: ns[0]!, to: ns[ns.length - 1]!, count: ns.length, what: l });
  // clashing advice and a hint that names one way and taps another
  const clash = new Map<string, number[]>(), wrong = new Map<string, number[]>();
  for (const t of turns) {
    const sug = t.lines.filter((l) => l.startsWith('Suggest:'));
    const firsts = [...new Set(sug.map((l) => tapsOf(l)[0]).filter((x): x is string => !!x))];
    if (firsts.length > 1) { const k = firsts.slice(0, 2).join(' / '); (clash.get(k) ?? clash.set(k, []).get(k)!).push(t.n); }
    for (const l of sug) {
      const tap = tapsOf(l)[0] ?? '', go = /^go (\w+)$/.exec(tap)?.[1];
      const said = /\bis (?:to the |)(north(?:east|west)?|south(?:east|west)?|east|west|up|down)\b/.exec(l.replace(/\s\s\[.*$/, ''))?.[1];
      // (a diagonal that holds the step, "southeast" and go east, is the way; so is a line that says why it turns aside)
      const why = /\bgoes (?:north|south|east|west) from here\b|\baround\b/.test(l);
      if (go && said && DIRS.includes(go) && said !== go && !said.includes(go) && !why) { const k = 'says ' + said + ', taps go ' + go; (wrong.get(k) ?? wrong.set(k, []).get(k)!).push(t.n); }
    }
  }
  for (const [k, ns] of clash) out.push({ kind: 'clashing advice', from: ns[0]!, to: ns[ns.length - 1]!, count: ns.length, what: k });
  for (const [k, ns] of wrong) out.push({ kind: 'wrong direction', from: ns[0]!, to: ns[ns.length - 1]!, count: ns.length, what: k });
  return out.sort((a, b) => a.from - b.from);
}

/**
 * Journeys (#239): a trip is the travels toward one place, with at most three other turns between them (a stop's choice
 * taken); its length is the distance from where it set out to where its last travel ended. For the trips of 20 rooms or
 * more, how many stops each had on the way (travels that ended short of the place).
 */
export function journeys(turns: Turn[]): { trips: number; long: number; stops: number; mean: number } {
  // ("travel to X around the wolf" carries on the trip before it)
  let last: string | undefined;
  const dest = (cmd: string) => (/^travel to \S+ around\b/.test(cmd) ? last : (last = /^travel to (.*)$/.exec(cmd)?.[1] ?? last, /^travel to /.test(cmd) ? last : undefined));
  const at = (t: Turn | undefined) => (t?.at.match(/^(-?\d+),(-?\d+),/) ?? []).slice(1).map(Number);
  let trips = 0, long = 0, stops = 0;
  for (let i = 0; i < turns.length; i++) {
    const d = dest(turns[i]!.cmd);
    if (!d) continue;
    let j = i, gap = 0, k = i + 1, stopped = 0;
    for (; k < turns.length && gap <= 3; k++) { if (dest(turns[k]!.cmd) === d) { if (!/come (?:at last )?to /.test(turns[j]!.lines.join(' '))) stopped++; j = k; gap = 0; } else gap++; }
    const a = at(turns[i - 1]), b = at(turns[j]);
    trips++;
    if (a.length === 2 && b.length === 2 && Math.abs(a[0]! - b[0]!) + Math.abs(a[1]! - b[1]!) >= 20) { long++; stops += stopped; }
    i = j;
  }
  return { trips, long, stops, mean: long ? stops / long : 0 };
}

/** A story beat (#432): a scene's choice offered, a step toward the destiny, a new act, or a destiny fulfilled. */
const BEAT = /\(choose [^)]+\)|^A step toward your destiny|^Act [IVX]+ of your story|destiny is fulfilled|^You have fulfilled/;
/** Someone named in the room (`Riatan, an old ... of Sabawbrook, is here.`). */
const HERE = /^([A-Z][a-z'-]+), (?:an?|the) [^.]*\bis here\.$/;
/** A meeting with the same person counts again only after MEET_APART turns without them. */
export const MEET_APART = 10;

/**
 * Story evidence (#432): the longest stretches between story beats (from the first turn and to the last), and how many
 * named people were met three times or more (a meeting is a turn they are here or spoken to, after `MEET_APART` turns
 * without them), with the most met first.
 */
export function story(turns: Turn[]): { beats: number; gaps: { from: number; to: number }[]; recurring: { name: string; met: number }[] } {
  const at: number[] = [];
  const seen = new Map<string, { last: number; met: number }>();
  for (const t of turns) {
    if (t.lines.some((l) => BEAT.test(l))) at.push(t.n);
    const names = new Set<string>();
    for (const l of t.lines) { const m = HERE.exec(l); if (m) names.add(m[1]!); }
    const spoke = /^(?:talk to|call on|ask|give \S+(?: \S+)? to) (\S+)/i.exec(t.cmd)?.[1];
    if (spoke) names.add(spoke[0]!.toUpperCase() + spoke.slice(1).toLowerCase());
    for (const n of names) {
      const s = seen.get(n);
      if (!s) seen.set(n, { last: t.n, met: 1 });
      else { if (t.n - s.last > MEET_APART) s.met++; s.last = t.n; }
    }
  }
  const first = turns[0]?.n ?? 0, end = turns[turns.length - 1]?.n ?? 0;
  const marks = [first, ...at, end];
  const gaps: { from: number; to: number }[] = [];
  for (let i = 1; i < marks.length; i++) if (marks[i]! > marks[i - 1]!) gaps.push({ from: marks[i - 1]!, to: marks[i]! });
  gaps.sort((a, b) => (b.to - b.from) - (a.to - a.from));
  const recurring = [...seen].filter(([, s]) => s.met >= 3).map(([name, s]) => ({ name, met: s.met })).sort((a, b) => b.met - a.met);
  return { beats: at.length, gaps: gaps.slice(0, 5), recurring };
}

/** The findings as a short markdown report, biggest first within each kind. */
export function report(name: string, turns: Turn[], f: Finding[], folded?: string): string {
  const kinds: Finding['kind'][] = ['loop', 'circle', 'ping-pong', 'back again', 'repeated tap', 'clashing advice', 'wrong direction', 'doubled line', 'frequent line'];
  const lost = f.filter((x) => x.kind === 'loop' || x.kind === 'circle').reduce((s, x) => s + x.to - x.from + 1, 0);
  const out = ['# Automatic checks: ' + name, '', turns.length + ' turns. Turns spent in loops: ' + lost + '.', ''];
  const c = choice(turns);
  out.push('## choice', '', 'Turns offering two or more real options (different taps that are not moves): ' + c.choices + ' of ' + c.turns + ' (' + Math.round(c.score * 1000) / 10 + '%).', '');
  const j = journeys(turns);
  out.push('## journeys', '', j.trips + ' trips; ' + j.long + ' of 20 rooms or more, with ' + Math.round(j.mean * 10) / 10 + ' stops on the way each (a few is the aim: never none, never a stop at every step).', '');
  const st = story(turns);
  out.push('## story', '', st.beats + ' story beats (a scene offered, a destiny step, a new act). Longest stretches without one: ' + (st.gaps.map((g) => 'turns ' + g.from + '-' + g.to + ' (' + (g.to - g.from) + ')').join(', ') || 'none') + '.',
    'Named people met three times or more: ' + st.recurring.length + (st.recurring.length ? ' (' + st.recurring.slice(0, 8).map((r) => r.name + ' ' + r.met).join(', ') + ')' : '') + '.', '');
  if (folded !== undefined) {
    const r = folds(folded);
    out.push('## folded repeats', '', r.lines + ' lines left out as already said, in ' + r.turns + ' turns. Long stretches of turns that repeat (10 turns or more):', '');
    for (const x of r.stretches) out.push('- turns ' + x.from + '-' + x.to + ': ' + x.lines + ' lines repeated');
    out.push('');
  }
  for (const k of kinds) {
    const of = f.filter((x) => x.kind === k).sort((a, b) => (k === 'loop' || k === 'circle' || k === 'ping-pong' || k === 'back again' ? (b.to - b.from) - (a.to - a.from) : b.count - a.count));
    out.push('## ' + k + ' (' + of.length + ')', '');
    for (const x of of.slice(0, 20)) out.push('- turns ' + x.from + (x.to !== x.from ? '-' + x.to : '') + ', ' + x.count + ' times: ' + x.what.slice(0, 220));
    if (of.length > 20) out.push('- and ' + (of.length - 20) + ' more');
    out.push('');
  }
  return out.join('\n');
}
