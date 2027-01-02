/**
 * The tap curator (generator v51, docs/tap-curator.md).
 *
 * The vast world and everything a typed command can do stay as they are. The curator only changes what a player who
 * taps is offered: after `offerNext` has decided the turn's offer, it looks over every tap the turn holds and
 *
 * - puts them on one suggestion line, so two lines never pull different ways;
 * - ranks them by what they risk or bring (`stake`): danger, then the act at hand, then something to do here, then a
 *   journey with a purpose, then the home country, then filler (a bare step, a sight, something to examine);
 * - makes sure the turn offers at least two taps of different kinds, the second a real alternative with its own stakes,
 *   said with a few words on what it is for.
 *
 * A line that is already a decision (a danger's offer, a journey's stop, a situation's ways in) keeps its own order: the
 * curator only adds to it. Nothing here writes a delta; what it remembers is on the player (`alts`), like every other
 * note the offer system keeps.
 */
import type { GameContext } from './game.js';
import type { Intent } from './grammar.js';
import type { Line } from './systems.js';
import { fill } from './text.js';
import { limits } from './life.js';
import { guideSteps } from './guide.js';
import { acceptable, curationPool, failed, fitsFoe, foeHere, foeSoon, kindOf, parsesNow, stakeOf, type Offer } from './next.js';

/** Version 51: the curator. */
export const CURATE_V = 51;
/** At most this many taps on the turn's line. */
export const TAPS = 3;
/** Phase 3b: beside something to do here, a second thing to do here before a walk away. */
const HERE_V = 51;
/** Phase 3: beside a scene's answers, the best thing with at least this stake the turn would offer. */
export const BESIDE_V = 51, BESIDE = 60;
/** An alternative must bring at least this much (filler below it is never the second option). */
export const REAL = 20;
/** Another way to go is an alternative only with a purpose of its own (a town of the home country or better). */
export const WAY = 30;
/** An alternative shown this often lately, and never taken, gives way to another (`player.alts`). */
export const ALT_SHOWN = 3, ALT_WINDOW = 40;
/** Round 36: `head back` is only ever a second tap. */
export const FIRST_OUT_V = 51;

/** How the turn's offer was made (engine/next.ts sets it as it decides). */
/** True while a step is being worked out for pressing on (systems/onward.ts): the step itself is wanted then. */
let probe = false;
export function probing(on: boolean): void { probe = on; }
export const probingNow = (): boolean => probe;
export type Mode = 'danger' | 'direct' | 'lines' | 'tip' | 'pick' | 'hook' | 'none';

/** Commands that do something here and now, with stakes of their own: a job taken or handed in, a captive freed, a
 * judgement, a role in an event, work, a step of a destiny. */
const DOING = new Set(['accept', 'give', 'free', 'ransom', 'sweeten', 'investigate', 'rifle', 'judge', 'lend', 'hold', 'collect', 'unlock', 'disarm',
  'stand', 'propose', 'marry', 'woo', 'court', 'seek', 'pledge', 'heir', 'canvass', 'boast', 'compose', 'sketch', 'apprentice', 'masterclass', 'venture',
  'alms', 'grant', 'campaign', 'visit', 'answer']);
const USEFUL = new Set(['eat', 'drink', 'fill', 'light', 'wield', 'wear', 'gather', 'search', 'cure']);
const LOOKING = new Set(['examine', 'look', 'ask', 'read', 'status', 'quests', 'map', 'inventory', 'journal', 'pray', 'help']);
/** Taps the curator never adds as an alternative (the destiny verb has its own place, at a fulfilment). */
const NEVER = /^(?:abandon|destiny|attack|shoot|steal|quit|reset|wish|demolish|abdicate|insult)\b/;

const hurt = (c: GameContext) => { const b = c.player.body; return !!b && b.hp * 3 < limits(c).hp * 2; };

/** Version 51 (#403, as QUARRY_TAP_V in systems/earn.ts): the bounty's quarry here ranks as work in hand. */
const BOUNTY_TAP_V = 51;
/** What a tap risks or brings, as a rank: higher first. Read only. */
export function stake(c: GameContext, o: Offer): number {
  const cmd = o.cmd, v = cmd.split(' ')[0]!, keep = o.keep ? 10 : 0;
  if (o.soon !== undefined) return 100;
  // (version 51, #403: the bounty's own quarry here is a job's work, not a hunt by the way)
  if (/^attack\b/.test(cmd) && o.about === 'bounty' && c.version >= BOUNTY_TAP_V) return 80 + keep;
  if (/^(?:attack|dodge|brace)\b/.test(cmd)) return foeHere(c) ? 95 : 40;
  if (v === 'flee') return 90;
  if (DOING.has(v)) return 80 + keep;
  if (v === 'work' || v === 'train' || v === 'learn' || v === 'sell' || v === 'pay') return 70 + keep;
  if (v === 'buy') return 60 + keep;
  if (v === 'talk') return 55 + keep;
  if (USEFUL.has(v)) return 45 + keep;
  if (v === 'wares' || v === 'unload' || v === 'load' || v === 'ride' || v === 'mount') return 40 + keep;
  if (v === 'rest' || v === 'sleep') return (hurt(c) ? 50 : 22) + keep;
  // (round 36: hurt below ground, the way back up is always worth offering beside pressing on, however often it was shown)
  if (cmd === 'head back') return 60;
  // (phase 3b: waiting for someone to come comes after a day's work, before a walk away)
  // (check 51d: before a trip away that is pressed too, since two visitors a stay put it off a turn or two at most)
  if (v === 'wait') return (o.about === 'visit' || o.about?.startsWith('visit:')) && c.version >= HERE_V ? 71 : o.keep ? 75 : 10;
  if (v === 'travel') {
    const a = o.about ?? '';
    if (/^(?:quest|job)/.test(a) || /trouble|job|hand|owed/.test(o.say ?? '')) return 60 + keep;
    if (a.startsWith('person:') || a === 'home' || a.startsWith('court')) return 55 + keep;
    if (a.startsWith('dg:')) return 28 + keep;
    if (a.startsWith('lm:')) return 18 + keep;
    if (a.startsWith('set:')) return 32 + keep;
    return 40 + keep;
  }
  if (v === 'go') {
    const a = o.about ?? '';
    if (o.keep || /^(?:quest|job|person:)/.test(a)) return 38 + keep;
    if (a.startsWith('set:')) return 22;
    if (a.startsWith('lm:') || a.startsWith('dg:')) return 14;
    return o.to ? 18 : 8;
  }
  if (v === 'take') return o.say ? 30 : 18;
  if (v === 'read') return 22;
  // (status is offered once, to teach it)
  if (LOOKING.has(v)) return v === 'examine' ? 12 : v === 'ask' ? 16 : v === 'status' ? 25 : 8;
  return 30 + keep;
}

/** A tap from a system's own line, ranked without the offer it came from (its words say why). */
function lineOffer(cmd: string, l: Line): Offer {
  const s = typeof l.s === 'string' ? l.s : '';
  const o: Offer = { cmd, say: s };
  // a system line's step is a way with a reason (a job's, a person's), never a bare stroll
  if (/^(?:go|travel to) /.test(cmd)) {
    o.about = /trouble|job|work|way to|on your way|hand|owed|back to|home/i.test(s) ? 'quest:line' : 'line';
    const to = /\btoward ([A-Z][^,.(]*[^,.( ])/.exec(s)?.[1];
    if (to) o.to = to;
  }
  if (l.t === 'suggest' && /\bkeep\b|\bstanding watch\b/i.test(s)) o.keep = true;
  return o;
}

const shownLately = (c: GameContext, cmd: string) => {
  const t = c.player.turn ?? 0;
  return ((c.player as { alts?: [string, number][] }).alts ?? []).filter(([x, at]) => x === cmd && t - at <= ALT_WINDOW).length;
};
function noteAlt(c: GameContext, cmd: string): void {
  const p = c.player as { alts?: [string, number][] }, a = (p.alts ??= []);
  a.push([cmd, c.player.turn ?? 0]);
  if (a.length > 60) a.splice(0, a.length - 60);
}

/** Curate the turn's taps (see the top of this file). `first` is the offer the turn's own suggestion was made from, when
 * `offerNext` made one. */
export const STAY_TAP_V = 51;
export function curate(c: GameContext, last: Intent | null, out: Line[], mode: Mode, first?: Offer | null): void {
  if (c.version < CURATE_V || !c.player.pos || c.player.ended) return;
  noteTaught(c);
  const foe = foeHere(c), wary = foe ?? (foeSoon(c) ? 'near' : null);
  // the line the turn's taps end on: the last suggestion with taps, else the last line with any
  let mi = -1;
  for (let i = out.length - 1; i >= 0 && mi < 0; i--) if (out[i]!.t === 'suggest' && out[i]!.opts?.length) mi = i;
  for (let i = out.length - 1; i >= 0 && mi < 0; i--) if (out[i]!.opts?.length) mi = i;
  if (mi < 0) return;
  const main = out[mi]!;
  // every other line's taps join the pool; their lines keep their words
  const others: Offer[] = [];
  for (let i = out.length - 1; i >= 0; i--) {
    const l = out[i]!;
    // (a tip keeps its own tap: it teaches the command it names)
    if (i === mi || !l.opts?.length || l.t === 'hint') continue;
    for (const cmd of l.opts) if (!main.opts!.includes(cmd)) others.push(lineOffer(cmd, l));
    delete l.opts;
    if (l.t === 'suggest') l.t = 'dim';
  }
  const mainOffers: Offer[] = main.opts!.map((cmd, i) => (i === 0 && first?.cmd === cmd ? first : lineOffer(cmd, main)));
  // a danger's offer, a system's answer to what was just done, and a tip the game teaches with keep their order: the curator
  // only adds to them. What it may reorder is the turn's own filler, picked when nothing else was on.
  const decision = mode === 'danger' || mode === 'lines' || mode === 'tip' || !!foe || !!first?.keep || !!mainOffers[0]?.keep;
  const kinds = () => new Set(main.opts!.map(kindOf));

  // the alternatives, looked for only when the turn needs them (as the turn's own offers would be: reads only)
  let pool: Offer[] | null = null;
  const alternatives = (): Offer[] => {
    if (pool) return pool;
    const found = [...others, ...curationPool(c, last, mode === 'danger', foe)];
    const seen = new Set(main.opts);
    pool = found.filter((o) => {
      if (seen.has(o.cmd) || NEVER.test(o.cmd) && !(foe && /^attack\b/.test(o.cmd))) return false;
      seen.add(o.cmd);
      return fitsFoe(wary, o.cmd, c.version) && parsesNow(c, o.cmd, !!o.note);
    }).sort((a, b) => stake(c, b) - stake(c, a));
    return pool;
  };

  // stakes first: filler that spoke last gives way to something worth doing (never inside a decision)
  const top = mainOffers[0]!;
  if (!decision && mode !== 'direct' && mode !== 'hook' && stake(c, top) < REAL) {
    // (round 36: heading back up is a second choice beside pressing on, never the turn's own offer in its place)
    const best = alternatives().find((o) => stake(c, o) >= WAY && !(c.version >= FIRST_OUT_V && o.cmd === 'head back') && (acceptable(c, o) || others.includes(o)));
    if (best) {
      const old = main.opts!.filter((x) => x !== best.cmd);
      main.opts = [best.cmd, ...old.slice(0, TAPS - 1)];
      main.s = (best.say && /\b(?:try|could|offer)\b/i.test(best.say) ? best.say : fill(phraseOf(c, 'next.try') ?? 'You could try: {cmd}.', { cmd: best.cmd + (best.note ? ' (' + best.note + ')' : '') }));
      if (old.length) main.s = joinOr(c, main.s, old.slice(0, TAPS - 1).map((cmd) => lineOffer(cmd, main)));
      main.t = 'suggest';
      pool = alternatives().filter((o) => o !== best);
    }
  }

  // at least two real options, of different kinds
  if (kinds().size < 2 && main.opts!.length < 2) {
    const ks = kinds(), danger = mode === 'danger';
    const fits = (o: Offer) => (danger || stake(c, o) >= REAL) && (stake(c, o) >= 60 || shownLately(c, o.cmd) < ALT_SHOWN) && (others.includes(o) || acceptable(c, o));
    // another kind of step first; with none, another way to go that has a purpose of its own (a town of the home
    // country, someone with work), never a second step the same way
    const goes = (o: Offer) => /^(?:go|travel to) /.test(o.cmd) && stake(c, o) >= WAY && !main.opts!.some((m) => /^go /.test(m) && /^go /.test(o.cmd));
    // (a lesser thing to do here, like a closer look, is still a choice beside a step: before any lesson in a command)
    // (never beside a tip: a closer look named in a tip's sentence reads as the tip's own example)
    const lesser = (o: Offer) => !danger && c.version >= ONCE_V && main.t !== 'hint' && !/^(?:go|travel to) /.test(o.cmd) && stake(c, o) >= LESSER && shownLately(c, o.cmd) < ALT_SHOWN && (others.includes(o) || acceptable(c, o));
    // (phase 3: something to do here before a way to go elsewhere, when the turn's own offer is already a way to go)
    const moves = (o: Offer) => /^(?:go|travel to|press on) /.test(o.cmd + ' ');
    const stay = c.version >= STAY_V && main.opts!.some((m) => moves({ cmd: m })) ? alternatives().find((o) => !ks.has(kindOf(o.cmd)) && !moves(o) && fits(o)) : undefined;
    // (phase 3b: likewise beside something to do here, a second thing to do here comes before a walk away, when there is one)
    const here = !stay && c.version >= HERE_V ? alternatives().find((o) => !ks.has(kindOf(o.cmd)) && !moves(o) && fits(o)) : undefined;
    // (check 51d: beside a way to go, another way to go is no second choice: something to do here, or a lesson)
    // (version 51: beside waiting for someone on their way, a walk away is no second choice either: they would come to nobody)
    const twoWays = c.version >= HERE_V && (main.opts!.some((m) => moves({ cmd: m })) || (c.version >= STAY_TAP_V && !!top.about?.startsWith('visit')));
    const alt = stay ?? here ?? alternatives().find((o) => !ks.has(kindOf(o.cmd)) && fits(o) && !(twoWays && moves(o))) ?? (danger || twoWays ? undefined : alternatives().find((o) => goes(o) && fits(o)))
      ?? alternatives().find((o) => !ks.has(kindOf(o.cmd)) && lesser(o));
    // with no real second option, one that teaches a command fitting the moment (Joseph: an organic tutorial, whose
    // answer may shape the next choice)
    const shown = alt ?? (danger ? undefined : teach(c, main.opts!));
    if (shown) {
      const alt = shown;
      main.opts = [...main.opts!, alt.cmd];
      if (typeof main.s === 'string') main.s = joinOr(c, main.s, [alt]);
      if (main.t !== 'suggest' && main.t !== 'npc' && main.t !== 'hint') main.t = 'suggest';
      noteAlt(c, alt.cmd);
    }
  }
  // (phase 3: a scene's answers are one choice; something with stakes the turn would have offered is still beside it,
  // a scene never takes away a buy, a sale or a job's next step)
  if (c.version >= BESIDE_V && !foe && mode !== 'danger' && main.opts!.length && main.opts!.every((o) => /^choose /.test(o))) {
    // (not a word with the one the scene is with: answering it is that)
    const here = c.actorHere()?.name.split(/[ ,]/)[0]!.toLowerCase();
    const alt = alternatives().find((o) => stake(c, o) >= BESIDE && !/^(?:go|travel to|press on|choose) /.test(o.cmd + ' ') && !(here && /^(?:talk to|ask) /.test(o.cmd) && o.cmd.includes(here)) && (others.includes(o) || acceptable(c, o)));
    // (three taps at most: the scene's last answer is still in its words, and can be typed)
    if (alt) { main.opts = [...main.opts!.slice(0, TAPS - 1), alt.cmd]; if (typeof main.s === 'string') main.s = joinOr(c, main.s, [alt]); }
  }
  // phase 2: a step that isn't part of a decision is a run of steps in one tap (press on), not a turn a room
  const lead = main.opts?.[0], m = lead && /^go (north|south|east|west|up|down)$/.exec(lead);
  // (a system's way shown is a step like any; never in a danger, a fight, a tip, or a choice at a creature in the way)
  const choice = typeof main.s === 'string' && /face it|turn back|leave it be|go round|around the /.test(main.s);
  // (nor the advisor's answer to a word it didn't know: that step is what the player meant to type)
  // (below ground, from phase 3, any lone step on a level is a delve: the passages are the way, not a choice)
  const below = c.version >= DELVE_STEP_V && c.pos()[2] < 0 && !!m && /^go (north|south|east|west)$/.test(lead!);
  stepLine = m && !probe && mode !== 'danger' && !foe && !choice && c.version >= ONWARD_V && (below || mode !== 'tip' && !(mode === 'lines' && !last)) ? main : null;
  // (and where it leads, when the offer knows: pressing on keeps on toward it, not toward whatever a later turn would offer)
  stepAt = stepLine && first && first.cmd === lead ? first.at : undefined;
  stepWho = stepLine && first && first.cmd === lead && first.about?.startsWith('person:') ? first.to : undefined;
  // (a step a system's line or a hook gave has a purpose of its own: pressing on keeps to it, below ground too)
  stepLed = !!stepLine && (mode === 'lines' || mode === 'hook' || mode === 'direct');
}
/** Check 51f: a step toward someone becomes calling on them only when they live in this town, where calling finds them
 * (round check-story-ab6: "call on larallie" offered and refused, "You don't know anyone of that name", 25 times). */
export const CALL_FOUND_V = 51;
function callable(c: GameContext, who: string): boolean {
  const [x, y, z] = c.pos(), st = z === 0 ? c.world.places.settlementAt(x, y)?.s : undefined, first = who.split(/[ ,]/)[0]!.toLowerCase();
  return !!st && st.cells.some((k) => { const [cx, cy] = k.split(',').map(Number) as [number, number]; const a = c.world.room(cx, cy, 0).actor; return !!a?.person && a.name.toLowerCase().split(/[ ,]/)[0] === first; });
}
/** Version 51 (#297): a lone step into a room with a trap's sign stays a step, said as going in on your guard. */
export const GUARD_STEP_V = 51;
const GUARDED = 'That way is the one you were warned of: you would go in on your guard.';
let stepWho: string | undefined;
let stepLine: Line | null = null, stepAt: [number, number] | undefined, stepLed = false;
/** After the turn's lines are mended (engine/next.ts): the lone step kept by `curate` becomes pressing on, with the way
 * still named in its words ("press on (west first)"). */
export function pressOn(c: GameContext): void {
  const main = stepLine, at = stepAt, who = stepWho, led = stepLed;
  stepLine = null; stepAt = undefined; stepWho = undefined;
  // (phase 3: a step toward someone in this town is calling on them: the walk there and the word with them, in one tap)
  if (main && who && c.version >= MEET_V && main.opts?.[0] && /^go /.test(main.opts[0]) && c.world.room(...c.pos()).settlement) {
    const cmd = 'call on ' + who.split(/[ ,]/)[0]!.toLowerCase();
    if (parsesNow(c, cmd) && !failed(c, cmd) && (c.version < CALL_FOUND_V || callable(c, who))) {
      const step = main.opts[0];
      main.opts = [cmd, ...main.opts.slice(1).filter((o) => o !== cmd)];
      if (typeof main.s === 'string') { const said = main.s.replace(new RegExp('(try:? )' + step + '\\b(?: \\([^)]*\\))?'), '$1' + cmd); main.s = said !== main.s ? said : main.s.replace(/\s*$/, '') + ' You could ' + cmd + '.'; }
      return;
    }
  }
  const m = main?.opts?.[0] && /^go (north|south|east|west|up|down)$/.exec(main.opts[0]);
  // (version 51, #297: a step into a room the game just warned of is never pressed on blind: it stays the step, and its
  // words say you would go in on your guard; round check-story-ab6 pressed on into a trap twice, a turn after its sign)
  if (main && m && c.version >= GUARD_STEP_V) {
    const to = c.world.exits(...c.pos())[m[1]!.charAt(0)]?.to?.join(',');
    if (to && c.player.signs?.[to] && !c.player.traps?.[to]) {
      if (typeof main.s === 'string' && !main.s.includes(GUARDED)) main.s = main.s.replace(/\s*$/, '') + ' ' + (phraseOf(c, 'onward.warned') ?? GUARDED);
      return;
    }
  }
  if (!main || !m || !parsesNow(c, 'press on') || failed(c, 'press on') && !(c.version >= DELVE_STEP_V && c.pos()[2] < 0)) return;
  // (the step itself and where it leads, kept for the tap: the turn that offered it can't be worked out again exactly)
  // (below ground, a step offered toward the way out keeps to it: the delve then goes up, not on to the next thing)
  // (only the offer's own words count: "Or you could: head back (the way up and out)" beside it sent a delve up the stairs)
  const up = c.pos()[2] < 0 && typeof main.s === 'string' && /toward the way (?:out|up)|back toward daylight|the way up/.test(c.version >= OWN_WORDS_V ? main.s.replace(/\s*(?:Or you could|Other ways on):[^]*$/, '') : main.s);
  (c.player as { onward?: Onward }).onward = { dir: m[1]!, from: c.key(), turn: c.player.turn ?? 0, ...(at ? { at } : {}), ...(up ? { up } : {}), ...(led ? { led } : {}) };
  main.opts = ['press on', ...main.opts!.slice(1).filter((o) => o !== 'press on')];
  if (typeof main.s === 'string') {
    const said = main.s.replace(new RegExp('(try:? )go ' + m[1] + '\\b'), '$1press on (' + m[1] + ' first)');
    main.s = said !== main.s ? said : main.s.replace(/\s*$/, '') + ' ' + (phraseOf(c, 'onward.offer') ?? 'You could press on, {dir} first.').replace('{dir}', m[1]!);
  }
}

/** The content round (generator v51): whether a step leads out is read from the offer's own words, not its alternatives. */
export const OWN_WORDS_V = 51;
/** The step pressing on was offered with (systems/onward.ts). */
export interface Onward { dir: string; from: string; turn: number; at?: [number, number]; up?: boolean; led?: boolean }
/** A line with alternatives added: into its own "Or you could" when it has one, else as a sentence of their own. */
function joinOr(c: GameContext, s: string, alts: Offer[]): string {
  s = s.replace(/\s*$/, '');
  const m = /(?:Or you could|Other ways on): [^]*\.$/.exec(s);
  if (m) return s.slice(0, -1) + ', or ' + alts.map((a) => a.cmd + ((n) => (n ? ' (' + n + ')' : ''))(stakeOf(c, a))).join(', or ') + '.';
  return s + ' ' + orLine(c, alts);
}
/** Commands a second tap can teach, each with when it fits the moment (most fitting first). */
const TEACH: { cmd: string; fits: (c: GameContext, taps: string[]) => number }[] = [
  { cmd: 'status', fits: (c) => { const b = c.player.body; return b && (hurt(c) || b.hunger >= 40 || b.thirst >= 40 || b.fatigue >= 50) ? 3 : 1; } },
  { cmd: 'map', fits: (c, taps) => (c.pos()[2] === 0 && taps.some((t) => /^(?:go|travel to) /.test(t)) ? 3 : c.pos()[2] === 0 ? 1 : 0) },
  { cmd: 'quests', fits: (c) => ((c.player.quests ?? []).some((q) => q.state === 'open') ? 2 : 0) },
  { cmd: 'inventory', fits: (c) => (c.inventory().length >= 3 ? 1 : 0) },
  { cmd: 'time', fits: (c) => (/dusk|night/.test(c.phase()) ? 2 : 0) },
  { cmd: 'news', fits: (c) => (c.pos()[2] === 0 && c.world.room(...c.pos()).settlement ? 1 : 0) },
  { cmd: 'journal', fits: (c) => ((c.player.journal ?? []).length >= 3 ? 1 : 0) },
  { cmd: 'where is water', fits: (c) => { const b = c.player.body; return c.pos()[2] === 0 && !c.world.room(...c.pos()).settlement ? (b && b.thirst >= 25 ? 3 : 1) : 0; } },
  { cmd: 'recipes', fits: (c) => (c.inventory().length >= 4 ? 1 : 0) },
  { cmd: 'standing', fits: (c) => (c.pos()[2] === 0 && c.world.room(...c.pos()).settlement ? 1 : 0) },
  { cmd: 'laws', fits: (c) => (c.pos()[2] === 0 && c.world.room(...c.pos()).settlement ? 1 : 0) },
  { cmd: 'look', fits: () => 1 },
  { cmd: 'help', fits: () => 1 },
];
/** However often a command was used, it may be taught again after this many turns. */
export const TEACH_MOST = 60, TEACH_AGAIN = 6;
/** How often a taught command may come again: each use halves how often (a command used twice is taught rarely). */
export const TEACH_GAP = 12;
/** Each command is taught this many times at most (and not again once used), and a lesser thing to do here (a closer
 * look, something to take) of at least this stake is a second tap before any lesson. */
export const ONCE_V = 51, TEACH_TIMES = 2, LESSER = 12;
/** Phase 2 (Joseph): a lesson always stands in for a missing second option; no "another way" filler. */
export const ALWAYS_V = 51;
/** Phase 2: a lone step is offered as pressing on (systems/onward.ts). */
export const ONWARD_V = 51;
/** Phase 3: beside a way to go, the second tap is something to do here first, when there is one. */
export const STAY_V = 51;
/** Phase 3: below ground, every lone step along a level is pressing on (a delve, systems/onward.ts). */
export const DELVE_STEP_V = 51;
/** Phase 3: a step toward someone in this town is calling on them (systems/onward.ts). */
export const MEET_V = 51;
/** Check 51f: a lesson is never in a command used, or taught, in the last LESSON_REST turns. */
export const LESSON_V = 51, LESSON_REST = 8;
/** A command to teach as the second tap: what fits now, used least, not shown lately. Never what the turn already offers. */
function teach(c: GameContext, taps: string[]): Offer | undefined {
  const t = c.player.turn ?? 0, p = c.player as { taught?: Record<string, number>; teachUsed?: Record<string, number> };
  const shownAt = (p.taught ??= {}), used = (p.teachUsed ??= {});
  const cands = TEACH.map((x) => ({ cmd: x.cmd, f: x.fits(c, taps), u: used[x.cmd] ?? 0, at: shownAt[x.cmd] ?? -1e9 }))
    .filter((x) => x.f > 0 && !taps.includes(x.cmd) && parsesNow(c, x.cmd));
  // (Joseph, Dec 24: with no other viable second option, the second tap is always a lesson, fit to the moment, commands
  // not yet used first. Round 31's short fix taught each twice at most and filled the rest with "go another way",
  // and the fun check fell from 4 to 3: the lesson was never the problem, the empty steps were.)
  const times = ((p as { taughtN?: Record<string, number> }).taughtN ??= {});
  // (check 51f: never a lesson in a command just used, or shown in the last few turns: map, map region, map, map)
  const lately = (c.player.recent ?? []).slice(-LESSON_REST).map((r) => r.split(' ')[0]);
  const fresh = c.version >= LESSON_V ? cands.filter((x) => !lately.includes(x.cmd.split(' ')[0]!) && t - x.at >= LESSON_REST) : cands;
  const best = c.version >= ALWAYS_V
    ? fresh.filter((x) => t - x.at >= 1).sort((a, b) => Math.sign(a.u) - Math.sign(b.u) || b.f - a.f || (times[a.cmd] ?? 0) - (times[b.cmd] ?? 0) || a.at - b.at)[0]
      ?? (fresh.length ? fresh : cands).sort((a, b) => a.at - b.at)[0]
    : c.version >= ONCE_V
    ? cands.filter((x) => ((times[x.cmd] ?? 0) < TEACH_TIMES && !x.u || guidePending(c, x.cmd)) && t - x.at >= TEACH_GAP).sort((a, b) => b.f - a.f || a.at - b.at)[0]
    : cands.filter((x) => t - x.at >= Math.min(TEACH_MOST, TEACH_GAP * (1 + x.u))).sort((a, b) => b.f - a.f || a.u - b.u || a.at - b.at)[0]
      ?? cands.filter((x) => t - x.at >= TEACH_AGAIN).sort((a, b) => a.at - b.at)[0];
  if (!best) return undefined;
  shownAt[best.cmd] = t;
  times[best.cmd] = (times[best.cmd] ?? 0) + 1;
  return { cmd: best.cmd };
}
/** A command the first hour's guide still waits for the player to use (taught as before until then). */
function guidePending(c: GameContext, cmd: string): boolean {
  const g = c.player.guide;
  return !!g && !g.off && guideSteps(c).some((s) => s.verbs.includes(cmd) && !g.done.includes(s.id));
}
/** A command taught here that the player then used is taught less often (counted once a turn, as the curator runs). */
function noteTaught(c: GameContext): void {
  const last = (c.player.recent ?? []).slice(-1)[0], p = c.player as { teachUsed?: Record<string, number> };
  if (last && TEACH.some((x) => x.cmd === last)) (p.teachUsed ??= {})[last] = (p.teachUsed[last] ?? 0) + 1;
}
const phraseOf = (c: GameContext, id: string) => c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0];
/** "Or you could: X (what it is for), or Y." */
function orLine(c: GameContext, alts: Offer[]): string {
  const or = phraseOf(c, 'next.or') ?? 'Or you could: {cmd}.';
  return fill(or, { cmd: alts.map((a) => a.cmd + ((n) => (n ? ' (' + n + ')' : ''))(stakeOf(c, a))).join(', or ') });
}
