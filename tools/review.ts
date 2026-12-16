/**
 * The sample review: reads every sample session (tools/samples.ts) the way a person watching it would, and writes
 * down what looks wrong, confusing or dull. It is the automatic half of a loop (review/GUIDE.md): after the samples
 * are made, these checks run; then Claude reads the pages and pictures as a player and as a reviewer, writes the
 * round up in review/rounds/, and turns anything the checks missed into a new check here. So each round the checks
 * catch more, and the eyes can look further.
 *
 *   npm run review                        # play the samples, check them, write ./review-out
 *   npm run review -- --only first-hour   # one sample
 *
 * A check is a function over one played sample that returns findings. Each finding says who should fix it:
 * `game` (what the game said or drew), `bot` (what the sample player did), or `page` (how the page shows it).
 * Where the game and the bot disagree (the bot tries what the game said it could, and the game refuses), both are
 * named: those are the cheapest things to improve.
 */
import { loadRegistry } from './packs.js';
import { encodePng } from './png.js';
import type { BuiltSample, Turn } from './samples.js';
import { PROMISES } from './samples.js';
import { artKit, renderScene, PIXEL_W, PIXEL_H, type Message } from '../engine/index.js';
import { Canvas, stamp, type RGB } from '../engine/art/sprite.js';
import { HUE_WORDS, thingPaint, type Scene4 } from '../engine/art/scene.js';

export type Owner = 'game' | 'bot' | 'page';
export interface Finding {
  check: string;
  owner: Owner | 'game+bot';
  /** The turn (1-based, as the page numbers it) it shows on, if it is one turn. */
  turn?: number;
  /** What a person watching would notice, in a sentence. */
  say: string;
  /** How many times it happens in the sample (1 if once). */
  count: number;
}

/** What one sample is like to watch, in numbers. */
export interface Measures {
  turns: number;
  steps: number;
  /** Walks of several steps in one command (version 28). */
  walks: number;
  verbs: number;
  places: number;
  spoke: number;
  took: number;
  fights: number;
  creatures: number;
  fumbles: number;
  cues: number;
  dark: number;
  /** The longest run of turns in which nothing new happened (no new place, words, thing, fight or event). */
  dull: number;
  deaths: number;
}

export interface Reviewed { slug: string; title: string; measures: Measures; findings: Finding[] }

export interface Check {
  id: string;
  /** What the check looks for, for the report and the guide. */
  about: string;
  /** The round it was added in, so a round's log can say what the evaluator learned. */
  since: number;
  run(s: Sample): Finding[];
}

/** One played sample as the checks see it: the turns the page shows, with helpers to read them. */
export class Sample {
  constructor(readonly slug: string, readonly turns: Turn[], readonly kit: ReturnType<typeof artKit>, readonly names: Map<string, string>, readonly fixed: Set<string> = new Set()) {}
  texts(t: Turn, style?: string): string[] {
    return t.result.messages.filter((m): m is Extract<Message, { kind: 'text' }> => m.kind === 'text' && (!style || m.style === style)).map((m) => m.text);
  }
  all(t: Turn): string { return this.texts(t).join('\n'); }
  scene(t: Turn): Scene4 | null {
    const m = t.result.messages.find((x) => x.kind === 'scene');
    return m && m.kind === 'scene' ? (m.scene as Scene4) : null;
  }
  /** The page's number for a turn. */
  no(t: Turn): number { return t.n + 1; }
}

const MOVE = /^(?:go\s+)?(?:n|s|e|w|u|d|north|south|east|west|up|down)$/i;
/** A walk of several steps in one command (version 28): not counted as a step, but a run of steps and walks with nothing between is still only walking. */
const WALK = /^travel\b/i;
const FUMBLE = /^(?!You can't work out how)(?:You see no |You aren't carrying |I don't know the word|What do you mean|\w+ what\?$|You can't |There's nothing here to |You have no )/;
/** The game asks which of two things was meant: fair, but the bot could have named it in full. */
const WHICH = /^Which [a-z -]+, the /;
const FIGHT = /\b(?:you (?:strike|hit|miss|attack|swing)|attacks you|bites you|claws you|lunges at you|you kill|dies\.|falls dead|flees)\b/i;
/** Words that say a fight is over: the creature died (it leaves something, a milestone) or got away. */
const ENDED = /^It leaves |break off the fight|^Milestone|dies|falls dead|goes still|drops|lies still|flees|bolts|darts|scurries|is gone to the|away|escapes|You kill/im;
const HOSTILE = /\b(?:growls|bares its teeth|watches you hungrily|stalks|lunges|hisses|circles you)\b/i;
const STATUS = /^(?:status|stats|me|score|body|health|hp)$/i;
/** Rooms too dark to see in (round 3: the cave line "too dark to see much" too, which round 2 missed). */
const DARK = /too dark to (?:make anything out|see)/i;

const first = <T>(xs: T[]): T | undefined => xs[0];
/** Round 7: what each sample's blurb promises, as the commands its shown window should hold. */
/** Round 6: weather that covers the sky, its words, and lines that hold only by day. */
const COVER_IDS = new Set(['cloud', 'rain', 'storm', 'fog', 'snow', 'ashfall', 'spell-wind', 'neon-rain', 'acid-drizzle', 'dust-storm', 'squall', 'smog', 'omen-storm', 'witching-fog', 'sorcerous-gale', 'static-storm']);
const COVERED = /low cloud|grey lid|rain (?:falls|is coming)|storm lashes|thick fog|snow is falling|drizzle|smog hangs|squall/i;
const DAY_ONLY = /skylark|cloud shadows race|birds are loud|bees drone|sun feels close|light falling in patches|cicadas sing/i;
const norm = (x: string) => x.toLowerCase().replace(/\b(?:the|a|an)\b/g, ' ').replace(/\s+/g, ' ').trim();
const plural = (n: number, w: string) => n + ' ' + w + (n === 1 ? '' : 's');

// ---- colours: the words for colours, and what colour a drawn thing really is ----

/** Colour words in names, and the families of drawn colour that count as that word. */
const COLOUR_WORDS: Record<string, string[]> = {
  white: ['white', 'grey'], black: ['black', 'grey'], grey: ['grey', 'white', 'black'], gray: ['grey', 'white', 'black'], silver: ['grey', 'white'],
  red: ['red'], crimson: ['red'], scarlet: ['red'], orange: ['orange', 'brown'], yellow: ['yellow'], golden: ['yellow', 'orange'], gold: ['yellow', 'orange'],
  green: ['green'], blue: ['blue'], purple: ['purple'], violet: ['purple', 'blue'], pink: ['pink', 'red', 'purple'], brown: ['brown', 'orange', 'red'],
};

/** The family a colour belongs to (white, black, grey, red, orange, brown, yellow, green, blue, purple, pink). */
export function family([r, g, b]: RGB): string {
  const R = r / 255, G = g / 255, B = b / 255, mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = (mx + mn) / 2, d = mx - mn;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (s < 0.18 || d < 0.08) return l > 0.78 ? 'white' : l < 0.22 ? 'black' : 'grey';
  let h = mx === R ? ((G - B) / d) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4;
  h = (h * 60 + 360) % 360;
  if (h < 15 || h >= 345) return l > 0.72 ? 'pink' : 'red';
  if (h < 45) return l < 0.42 ? 'brown' : 'orange';
  if (h < 70) return l < 0.3 ? 'brown' : 'yellow';
  if (h < 165) return 'green';
  if (h < 255) return 'blue';
  if (h < 300) return 'purple';
  return l > 0.65 ? 'pink' : 'purple';
}

/** The share of a thing's drawn pixels in each colour family, as it is drawn on its own. */
export function drawnColours(kit: ReturnType<typeof artKit>, kind: string, tags: string[], fixture: boolean, accent: RGB, hue?: string): Map<string, number> {
  const P = kit.thingPart(kind, tags, fixture);
  const cv = new Canvas(P.w + 2, P.h + 2);
  stamp(cv, P, Math.floor((P.w + 2) / 2), P.h + 1, thingPaint(kit, P, { tags, hue }, accent));
  const out = new Map<string, number>();
  let n = 0;
  for (let i = 0; i < cv.d.length; i += 4) if (cv.d[i + 3]) { n++; const f = family([cv.d[i]!, cv.d[i + 1]!, cv.d[i + 2]!]); out.set(f, (out.get(f) ?? 0) + 1); }
  for (const [k, v] of out) out.set(k, v / Math.max(1, n));
  return out;
}

// ---- the map: what the grid draws next to you, and what the words say lies there ----

/** The glyph drawn one room north, east, south and west of @ in a text map. */
export function gridAround(rows: string[]): Record<string, string> | null {
  const body = rows.filter((r) => r.startsWith('│')).map((r) => r.slice(2, -2));
  const y = body.findIndex((r) => r.includes('@'));
  if (y < 0) return null;
  const x = body[y]!.indexOf('@');
  const at = (dx: number, dy: number) => body[y + dy]?.[x + dx * 2] ?? ' ';
  return { north: at(0, -1), east: at(1, 0), south: at(0, 1), west: at(-1, 0) };
}

/** What "Around you: ..." says lies north, east, south and west. */
export function wordsAround(line: string): Record<string, string> {
  const out: Record<string, string> = {};
  const body = line.replace(/^Around you:\s*/, '').split('.')[0]!;
  const D = '(?:north|south|east|west)';
  const all = /^(.+?) all round$/.exec(body.trim());
  if (all) { for (const w of ['north', 'east', 'south', 'west']) out[w] = all[1]!; return out; }
  for (const m of body.matchAll(new RegExp(`(?:^|, | and )([a-z][a-z' -]*?) to the (${D}(?:(?:, | and )${D})*)`, 'g'))) {
    for (const w of m[2]!.split(/, | and /)) out[w.trim()] = m[1]!.replace(/^and /, '');
  }
  return out;
}

/** What each glyph stands for, from the key line ("Key: @ you, \" meadow, # a settlement"). */
export function keyOf(line: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const part of line.replace(/^Key:\s*/, '').replace(/\.$/, '').split(/, (?=\S )/)) { const g = part[0]!; out.set(g, part.slice(2).replace(/^an? /, '')); }
  return out;
}

// ---- the checks ----

export const CHECKS: Check[] = [
  {
    id: 'map-words', since: 1, about: 'The text map and the "Around you" line under it say the same thing lies each way.',
    run(s) {
      const out: Finding[] = [];
      for (const t of s.turns) {
        const pre = s.texts(t, 'pre').join('\n').split('\n'), lines = s.texts(t).join('\n').split('\n'), around = lines.find((x) => x.startsWith('Around you:')), key = lines.find((x) => x.startsWith('Key:'));
        if (!around || !key || !pre.length) continue;
        const grid = gridAround(pre), words = wordsAround(around), k = keyOf(key);
        if (!grid) continue;
        const wrong = Object.entries(grid).filter(([w, g]) => g.trim() && words[w] && !(/^more of /.test(words[w]!) && /settlement|town|street/.test(k.get(g) ?? '')) && !(k.get(g) ?? '').split(' or ').some((l) => words[w]!.includes(l) || l.includes(words[w]!)));
        if (wrong.length) out.push({ check: 'map-words', owner: 'game', turn: s.no(t), count: 1, say: `The map draws ${wrong.map(([w, g]) => `${k.get(g) ?? g} (${g}) to the ${w}`).join(', ')}, but the line under it says ${wrong.map(([w]) => `${words[w]} to the ${w}`).join(', ')}.` });
      }
      return merge(out);
    },
  },
  {
    id: 'colour-words', since: 1, about: 'A thing named for its colour ("a blue flower") is drawn in that colour.',
    run(s) {
      const seen = new Map<string, number>();
      for (const t of s.turns) {
        const sc = s.scene(t);
        for (const th of sc?.art4?.things ?? []) if (!seen.has(th.kind)) seen.set(th.kind, s.no(t));
        for (const m of t.result.messages) if (m.kind === 'art' && m.art.view === 'closeup' && !seen.has(m.art.kind)) seen.set(m.art.kind, s.no(t));
      }
      const out: Finding[] = [];
      // Things the words give a colour the kind's own name doesn't have ("You notice a blue flower"): each is drawn
      // from the kind ("flower"), so read the colour from the words and the picture from the scene.
      const said = new Set<string>();
      for (const t of s.turns) {
        const sc = s.scene(t), notice = s.texts(t).filter((x) => /^(?:You notice |Fixed in place here: )/.test(x)).map((x) => x.replace(/^(?:You notice |Fixed in place here: )/, '').replace(/\.$/, '')).join(', ');
        if (!sc?.art4 || !notice) continue;
        for (const item of notice.split(/, | and /)) {
          const words = item.replace(/^(?:an?|some|the|two|three|\d+)\s+/, '').toLowerCase().split(/\s+/);
          const word = words.find((w) => COLOUR_WORDS[w]);
          const noun = words[words.length - 1]!;
          if (!word || said.has(word + ' ' + noun)) continue;
          const named = (x: { kind: string }) => [noun, noun.replace(/s$/, '')].includes(lastWord(s.names.get(x.kind) ?? x.kind));
          // two feathers in one room: the blue one is the one whose picture carries blue, if any does
          const th = sc.art4.things.find((x) => named(x) && x.hue === HUE_WORDS[word]) ?? sc.art4.things.find(named);
          if (!th || (s.names.get(th.kind) ?? '').includes(word)) continue;
          said.add(word + ' ' + noun);
          const drawn = drawnColours(s.kit.at(sc.v), th.kind, th.tags, th.fixture, s.kit.genre(sc.art4.genre ?? null).accent, th.hue);
          const share = COLOUR_WORDS[word]!.reduce((a, f) => a + (drawn.get(f) ?? 0), 0);
          if (share < 0.12) {
            const top = [...drawn].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([f]) => f).join(' and ');
            out.push({ check: 'colour-words', owner: 'game', turn: s.no(t), count: 1, say: `The words say "${words.join(' ')}", but it is drawn ${top}, with almost no ${word} in it.` });
          }
        }
      }
      for (const [kind, turn] of seen) {
        const name = s.names.get(kind) ?? kind;
        const word = name.split(/[\s-]+/).find((w) => COLOUR_WORDS[w]);
        if (!word) continue;
        const sc = s.turns.map((t) => s.scene(t)).find((x) => x?.art4?.things.some((th) => th.kind === kind));
        const th = sc?.art4?.things.find((x) => x.kind === kind);
        const tags = th?.tags ?? [];
        const drawn = drawnColours(sc ? s.kit.at(sc.v) : s.kit, kind, tags, th?.fixture ?? false, s.kit.genre(sc?.art4?.genre ?? null).accent, th?.hue);
        const share = COLOUR_WORDS[word]!.reduce((a, f) => a + (drawn.get(f) ?? 0), 0);
        if (share < 0.12) {
          const top = [...drawn].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([f]) => f).join(' and ');
          out.push({ check: 'colour-words', owner: 'game', turn, count: 1, say: `"${name}" is drawn ${top}, with almost no ${word} in it.` });
        }
      }
      if (out.length <= 2) return out;
      const pairs = out.map((f) => /"([^"]+)"[^,]*, but it is drawn ([a-z ]+?),|"([^"]+)" is drawn ([a-z ]+?),/.exec(f.say)).filter(Boolean).map((m) => `${m![1] ?? m![3]} (drawn ${m![2] ?? m![4]})`);
      return [{ check: 'colour-words', owner: 'game', turn: out[0]!.turn, count: out.length, say: `${plural(out.length, 'thing')} are drawn without the colour the words give them: ${pairs.slice(0, 5).join(', ')}${pairs.length > 5 ? '...' : ''}.` }];
    },
  },
  {
    id: 'scenery-or-thing', since: 1, about: 'The bot tries to take something the game listed beside the things it can take, and it turns out to be scenery.',
    run(s) {
      const out: Finding[] = [];
      s.turns.forEach((t, i) => {
        if (!/^(?:take|get|pick up)\b/i.test(t.input) || !/won't budge|too heavy|can't take|is fixed|part of the/i.test(s.all(t))) return;
        // the game said so if the room's last description listed it as fixed in place: then it's the bot's mistake
        const told = s.turns.slice(0, i).reverse().find((x) => /^(?:You notice |Fixed in place here: )/m.test(s.all(x)));
        const said = !!told && /^Fixed in place here: /m.test(s.all(told));
        out.push({ check: 'scenery-or-thing', owner: said ? 'bot' : 'game+bot', turn: s.no(t), count: 1, say: `"${t.input}": ${first(s.texts(t))} ${said ? 'The game had listed it as fixed in place.' : 'Nothing said it was scenery.'}` });
      });
      return merge(out);
    },
  },
  {
    id: 'looks-never-takes', since: 1, about: 'The bot examines small things it could carry but never picks any up.',
    run(s) {
      const examined: { noun: string; turn: number }[] = [];
      let took = 0;
      for (const t of s.turns) {
        const ex = /^(?:examine|look at|x)\s+(?:the\s+)?(.+)$/i.exec(t.input);
        if (ex && !s.fixed.has(lastWord(ex[1]!)) && !/far too heavy|won't budge|fixed|can't be moved/i.test(s.all(t)) && !FUMBLE.test(first(s.texts(t)) ?? '')) examined.push({ noun: ex[1]!, turn: s.no(t) });
        if (/^(?:take|get|pick up)\b/i.test(t.input) && /^You (?:take|pick up)/m.test(s.all(t))) took++;
      }
      return examined.length >= 5 && took === 0 ? [{ check: 'looks-never-takes', owner: 'bot', turn: examined[0]!.turn, count: examined.length, say: `It examines ${plural(examined.length, 'thing')} it could carry (${examined.slice(0, 4).map((e) => e.noun).join(', ')}...) and picks up none of them.` }] : [];
    },
  },
  {
    id: 'stats-unseen', since: 1, about: 'The player\'s health, needs and skills are shown at least once.',
    run(s) {
      const shown = s.turns.some((t) => STATUS.test(t.input.trim()) || /\bHealth \d+ of \d+\b.*\b(?:hunger|thirst|focus)\b/i.test(s.all(t)));
      return shown ? [] : [{ check: 'stats-unseen', owner: 'game+bot', count: 1, say: 'Nobody ever sees the character\'s health, needs or skills: the bot never asks, and the game shows them only when they drop.' }];
    },
  },
  {
    id: 'no-danger', since: 1, about: 'Somewhere in a session there is a creature to fight or flee: a hundred turns with no threat is dull.',
    run(s) {
      const fights = s.turns.filter((t) => FIGHT.test(s.all(t))).length;
      const threats = s.turns.filter((t) => HOSTILE.test(s.all(t)) || (s.scene(t)?.art4?.creatures.length ?? 0) > 0).length;
      if (fights) return [];
      return [{ check: 'no-danger', owner: 'game', count: 1, say: threats ? `Creatures show up ${plural(threats, 'time')}, but nothing is ever fought.` : `In ${s.turns.length} turns no creature shows up and nothing is fought.` }];
    },
  },
  {
    id: 'reflection-first', since: 1, about: 'A new character can see their reflection (and so shape how they look) in the very first room.',
    run(s) {
      const opening = s.turns[0];
      if (!opening) return [];
      const offered = s.turns.findIndex((t) => /reflection|mirror|still water|looking glass/i.test(s.all(t)) || t.result.messages.some((m) => m.kind === 'text' && m.options?.some((o) => /reflection/.test(o))));
      if (offered === 0) return [];
      return [{ check: 'reflection-first', owner: 'game', turn: offered >= 0 ? s.no(s.turns[offered]!) : undefined, count: 1, say: offered < 0 ? 'No reflection is ever offered, so the character never gets to choose how they look.' : `The first chance to see a reflection comes on turn ${s.no(s.turns[offered]!)}, not in the first room.` }];
    },
  },
  {
    id: 'fumbles', since: 1, about: 'The game refuses a command the bot typed (an unknown word, a thing not there).',
    run(s) {
      const out = s.turns.filter((t) => s.texts(t).some((x) => FUMBLE.test(x))).map((t) => ({ check: 'fumbles', owner: 'game+bot' as const, turn: s.no(t), count: 1, say: `"${t.input}": ${s.texts(t).find((x) => FUMBLE.test(x))}` }));
      return out.length > 2 ? merge(out) : out;
    },
  },
  {
    id: 'which', since: 2, about: 'The bot names a thing by one word where two things here share it, the game has to ask which, and the bot doesn\'t answer.',
    run(s) {
      const out = s.turns.filter((t, i) => s.texts(t).some((x) => WHICH.test(x)) && !(s.turns[i + 1] && s.turns[i + 1]!.input.split(' ')[0] === t.input.split(' ')[0] && !s.texts(s.turns[i + 1]!).some((x) => WHICH.test(x) || /^You see no /.test(x)))).map((t) => ({ check: 'which', owner: 'bot' as const, turn: s.no(t), count: 1, say: `"${t.input}": ${s.texts(t).find((x) => WHICH.test(x))}` }));
      return out.length > 2 ? merge(out) : out;
    },
  },
  {
    id: 'sent-on', since: 2, about: 'When someone sends the player to a person with a trouble, the player gets there.',
    run(s) {
      const sent = new Map<string, number>();
      const met = new Set<string>();
      s.turns.forEach((t, i) => {
        for (const m of s.all(t).matchAll(/(?:Go and see|If it's work you want,|I've nothing for you, but|On your way:) ([A-Z][a-z]+) the /g)) if (!sent.has(m[1]!)) sent.set(m[1]!, i);
        for (const m of s.all(t).matchAll(/^([A-Z][a-z]+), [^\n]*?is here\./gm)) met.add(m[1]! + '@' + i);
      });
      const out: Finding[] = [];
      for (const [who, i] of sent) {
        const there = [...met].some((k) => k.startsWith(who + '@') && Number(k.split('@')[1]) > i);
        if (!there) out.push({ check: 'sent-on', owner: 'bot', turn: s.no(s.turns[i]!), count: 1, say: `Sent to ${who} on turn ${s.no(s.turns[i]!)}, the player never gets there.` });
      }
      return out.length > 2 ? merge(out) : out;
    },
  },
  {
    id: 'creature-picture', since: 3, about: 'A creature in the picture is drawn by a shape made for it, not by one it shares with other animals or a stand-in.',
    run(s) {
      const out: Finding[] = [], seen = new Set<string>();
      for (const t of s.turns) {
        const sc = s.scene(t);
        for (const c of sc?.art4?.creatures ?? []) {
          if (seen.has(c.kind)) continue;
          seen.add(c.kind);
          const p = s.kit.at(sc!.v).creaturePart(c.kind, c.tags);
          // another kind counts only if it is still drawn by this part (a later part of its own takes it away)
          const others = (p.kinds ?? []).filter((k) => k !== c.kind && s.kit.at(sc!.v).creaturePart(k, []).id === p.id);
          if (!p.kinds?.includes(c.kind)) out.push({ check: 'creature-picture', owner: 'game', turn: s.no(t), count: 1, say: `The ${c.kind} has no picture of its own: it is drawn as "${p.id}".` });
          else if (others.length) out.push({ check: 'creature-picture', owner: 'game', turn: s.no(t), count: 1, say: `The ${c.kind} is drawn with the same shape as ${others.join(', ')}.` });
        }
      }
      return out;
    },
  },
  {
    id: 'fight-end', since: 3, about: 'When a fight stops, the words say how: the creature died, ran, or the player stopped or fled.',
    run(s) {
      const out: Finding[] = [];
      s.turns.forEach((t, i) => {
        if (!/^(?:attack|hit|fight|kill|shoot)\b/i.test(t.input) || !/^You (?:hit|miss) the /m.test(s.all(t))) return;
        const next = s.turns[i + 1];
        if (!next || /^(?:attack|hit|fight|kill|shoot)\b/i.test(next.input)) return;
        if (ENDED.test(s.all(t)) || /break off the fight|back away from/i.test(s.all(next))) return;
        out.push({ check: 'fight-end', owner: 'bot', turn: s.no(t), count: 1, say: `The fight stops after "${t.input}" with the creature still standing, and nothing says why: the player just turns to "${next.input}".` });
      });
      // the creature is gone the next time it is struck at, with no word of it leaving
      s.turns.forEach((t, i) => {
        const prev = s.turns[i - 1];
        if (!prev || !/^(?:attack|hit|fight|kill|shoot)\b/i.test(t.input) || !/^You (?:hit|miss) the /m.test(s.all(prev))) return;
        if (/^There is no .* here to fight/m.test(s.all(t)) && !ENDED.test(s.all(prev))) out.push({ check: 'fight-end', owner: 'game', turn: s.no(t), count: 1, say: `"${t.input}": the creature is gone mid-fight, with no word of it leaving.` });
      });
      return out.length > 2 ? merge(out) : out;
    },
  },
  {
    id: 'cues-ignored', since: 1, about: 'When the game says what to type, or offers a suggestion, the bot does it before long.',
    run(s) {
      let cues = 0, heeded = 0;
      const missed: string[] = [];
      s.turns.forEach((t, i) => {
        const said = [...s.all(t).matchAll(/\b[Tt]ype ([a-z][a-z' ]{1,30}?)(?= to | and |,|\.|$)/g)].map((m) => m[1]!.trim());
        const opts = t.result.messages.flatMap((m) => (m.kind === 'text' && m.options ? m.options : []));
        const asks = [...said, ...opts];
        if (!asks.length) return;
        cues++;
        const next = s.turns.slice(i + 1, i + 4).map((x) => x.input.toLowerCase());
        if (asks.some((a) => next.some((n) => n === a.toLowerCase() || n.startsWith(a.toLowerCase().split(' ')[0]! + ' ')))) heeded++;
        else missed.push(asks[0]!);
      });
      return cues >= 4 && heeded / cues < 0.5 ? [{ check: 'cues-ignored', owner: 'bot', count: cues - heeded, say: `The game suggests something ${plural(cues, 'time')}; the bot follows ${heeded}. It passed over, for example, "${missed.slice(0, 3).join('", "')}".` }] : [];
    },
  },
  {
    id: 'walking', since: 1, about: 'Most turns do something besides walking, and no long stretch is only steps.',
    run(s) {
      const steps = s.turns.filter((t) => MOVE.test(t.input.trim())).length;
      let run = 0, worst = 0, at = 0;
      s.turns.forEach((t) => { run = MOVE.test(t.input.trim()) || WALK.test(t.input.trim()) ? run + 1 : 0; if (run > worst) { worst = run; at = s.no(t) - run + 1; } });
      const out: Finding[] = [];
      if (steps / s.turns.length > 0.5) out.push({ check: 'walking', owner: 'bot', count: steps, say: `${steps} of ${s.turns.length} turns are steps.` });
      if (worst >= 8) out.push({ check: 'walking', owner: 'bot', turn: at, count: worst, say: `${worst} steps or walks in a row from turn ${at}, with nothing done between them.` });
      return out;
    },
  },
  {
    id: 'dark', since: 1, about: 'The player doesn\'t spend long in rooms too dark to see, where the picture and the words show nothing.',
    run(s) {
      let run = 0, worst = 0, at = 0;
      s.turns.forEach((t) => { run = DARK.test(s.all(t)) ? run + 1 : 0; if (run > worst) { worst = run; at = s.no(t) - run + 1; } });
      return worst >= 5 ? [{ check: 'dark', owner: 'game+bot', turn: at, count: worst, say: `${worst} turns in a row in the dark from turn ${at}: nothing to see, and the bot has no light.` }] : [];
    },
  },
  {
    id: 'hurt-without-warning', since: 1, about: 'When the character is badly hurt, the player saw it coming or chose the risk.',
    run(s) { return hurts(s).filter((h) => !h.warned).map((h) => ({ check: 'hurt-without-warning', owner: 'game' as const, turn: h.turn, count: 1, say: h.say + ' with no warning before it: ' + h.why })); },
  },
  {
    id: 'walks-into-harm', since: 1, about: 'When the game warns of danger (a killing cold, a trap, radiation), the bot turns back rather than walk on into it.',
    run(s) { return hurts(s).filter((h) => h.warned).map((h) => ({ check: 'walks-into-harm', owner: 'bot' as const, turn: h.turn, count: 1, say: `${h.say} after the game warned "${h.warned}"; the bot walked on.` })); },
  },
  {
    id: 'dull-stretch', since: 1, about: 'Something new happens often: a new place, someone speaking, a new thing, a fight, an event.',
    run(s) {
      const worst = dullest(s);
      return worst.len >= 12 ? [{ check: 'dull-stretch', owner: 'game+bot', turn: worst.at, count: worst.len, say: `${worst.len} turns from turn ${worst.at} in which nothing new happens.` }] : [];
    },
  },
  {
    id: 'same-again', since: 1, about: 'The bot doesn\'t repeat a command and get the very same answer again soon after.',
    run(s) {
      const out: Finding[] = [];
      s.turns.forEach((t, i) => {
        // (blows in a fight may miss twice running: that is the fight, not a repeat)
        if (MOVE.test(t.input.trim()) || t.input === 'look' || /^(?:attack|shoot|hit) /.test(t.input)) return;
        const prev = s.turns.slice(Math.max(0, i - 6), i).find((x) => x.input === t.input && s.all(x) === s.all(t));
        if (prev) out.push({ check: 'same-again', owner: 'bot', turn: s.no(t), count: 1, say: `"${t.input}" again, with the same answer as on turn ${s.no(prev)}.` });
      });
      return merge(out);
    },
  },
  {
    id: 'no-purpose', since: 1, about: 'Early on, the player is given something to do: a need to take on, work, a place to find. Wandering with no aim is the first thing a new player tires of.',
    run(s) {
      if ((s.turns[1]?.n ?? 1) > 2) return []; // the page shows a later stretch, not the start
      const early = s.turns.slice(0, 30);
      const aim = early.findIndex((t) => /Type accept to take it on|^You (?:take it on|agree)|You (?:start|begin) work|You earn \d+|wants you to|bounty/im.test(s.all(t)) || /^(?:accept|work|collect)\b/i.test(t.input));
      // round 2: being sent to someone with a trouble is an aim the game gives; the bot owns it if nothing comes of it
      const sent = early.findIndex((t) => /Go and see [A-Z]|has a trouble|could use a hand|On your way: /.test(s.all(t)));
      if (aim < 0 && sent >= 0) return [{ check: 'no-purpose', owner: 'bot', turn: s.no(early[sent]!), count: 1, say: `Someone sends the player to a person with a trouble on turn ${s.no(early[sent]!)}, but in the first ${early.length} turns no need is taken on.` }];
      return aim >= 0 ? [] : [{ check: 'no-purpose', owner: 'game+bot', turn: early[0] ? s.no(early[0]) : undefined, count: 1, say: `In the first ${early.length} turns nobody offers a need or work, and the bot takes none on: the player has no aim yet.` }];
    },
  },
  {
    id: 'same-picture', since: 1, about: 'The pictures change as the player goes: no long run of views that look all but the same (the same field, the same black).',
    run(s) {
      // round 6: only a new place counts; looking again at the room you stand in is meant to show the same picture
      const all = s.turns.flatMap((t) => { const sc = s.scene(t); return sc ? [{ turn: s.no(t), room: sc.roomSeed + ':' + sc.z, px: renderScene(sc, s.kit) }] : []; });
      const views = all.filter((v, i) => i === 0 || v.room !== all[i - 1]!.room);
      let best = { at: 0, len: 0 }, run = { at: 0, len: 0 };
      for (let i = 0; i < views.length; i++) {
        const same = i > 0 && likeness(views[i - 1]!.px, views[i]!.px) > 0.85;
        run = same ? { at: run.at, len: run.len + 1 } : { at: views[i]!.turn, len: 1 };
        if (run.len > best.len) best = run;
      }
      return best.len >= 6 ? [{ check: 'same-picture', owner: 'game', turn: best.at, count: best.len, say: `${best.len} places in a row from turn ${best.at} look all but the same.` }] : [];
    },
  },
  {
    id: 'wall-of-text', since: 1, about: 'A room\'s description fits on a phone screen (under about 70 words).',
    run(s) {
      const long = s.turns.filter((t) => s.texts(t, 'text').some((x) => x.split(/\s+/).length > 70));
      return long.length ? [{ check: 'wall-of-text', owner: 'game', turn: s.no(long[0]!), count: long.length, say: `${plural(long.length, 'turn')} carry a paragraph of more than 70 words.` }] : [];
    },
  },
  // ---- round 6: turn against turn, from what two outside critiques caught and the counts didn't ----
  {
    id: 'sky-clash', since: 6, about: 'The words about the sky agree with each other and with the hour: no stars under cloud or rain, no skylark or cloud shadows at night, no sun drawn in the rain.',
    run(s) {
      const bad = s.turns.filter((t) => {
        const a = s.all(t), sc = s.scene(t);
        const night = /It is night\b/.test(a);
        if (/stars are out/.test(a) && COVERED.test(a)) return true;
        if (night && DAY_ONLY.test(a)) return true;
        return !!sc?.art4 && sc.phase === 'day' && COVER_IDS.has(sc.art4.weather ?? '') && !(sc.art4 as { overcast?: boolean }).overcast && sc.v >= 30;
      });
      return bad.length ? [{ check: 'sky-clash', owner: 'game', turn: s.no(bad[0]!), count: bad.length, say: `${plural(bad.length, 'turn')} say or draw a sky that can't be: ${first(s.texts(bad[0]!).filter((x) => /stars|skylark|cloud shadows|birds are loud|bees drone|sun/i.test(x)))?.slice(0, 90) ?? 'the picture shows sun under cloud'}.` }] : [];
    },
  },
  {
    id: 'weather-jump', since: 6, about: 'One step does not take you from a storm or rain to a clear sky (or back) within the same hour.',
    run(s) {
      let n = 0, at = 0;
      for (let i = 1; i < s.turns.length; i++) {
        const a = s.scene(s.turns[i - 1]!), b = s.scene(s.turns[i]!);
        const pa = s.turns[i - 1]!.result.status, pb = s.turns[i]!.result.status;
        if (!a?.art4 || !b?.art4 || pa.z !== 0 || pb.z !== 0) continue;
        if (Math.abs(pa.x - pb.x) + Math.abs(pa.y - pb.y) !== 1 || Math.abs(pa.hour - pb.hour) > 1) continue;
        const wa = a.art4.weather ?? 'clear', wb = b.art4.weather ?? 'clear';
        if (wa !== wb && (COVER_IDS.has(wa) !== COVER_IDS.has(wb)) && !/out from under|in under a sky/i.test(s.all(s.turns[i]!))) { n++; at ||= s.no(s.turns[i]!); }
      }
      return n >= 2 ? [{ check: 'weather-jump', owner: 'game', turn: at, count: n, say: `${plural(n, 'step')} go straight from cloud or rain to an open sky, or back.` }] : [];
    },
  },
  {
    id: 'out-of-place', since: 6, about: 'Lines about roofs, streets and streetlights come only where there are houses or a road; lines about trees only among trees.',
    run(s) {
      const bad = s.turns.filter((t) => {
        const sc = s.scene(t), a = s.texts(t, 'text').join(' ');
        if (!sc || sc.z !== 0) return false;
        const town = !!sc.art4?.town, road = /\broad\b|\btrack\b|\bstreet\b|\blane\b/i.test(a);
        if (!town && /even on the roofs|sweeping the street|billboard flickers|pod cars glide/i.test(a)) return true;
        if (!town && !road && /streetlights/i.test(a)) return true;
        return !['woods', 'forest', 'canopy'].includes(sc.biome) && /(?:between|among) the trees|the trees here grow/i.test(a);
      });
      return bad.length >= 2 ? [{ check: 'out-of-place', owner: 'game', turn: s.no(bad[0]!), count: bad.length, say: `${plural(bad.length, 'turn')} speak of roofs, streets or trees where there are none.` }] : [];
    },
  },
  {
    id: 'silent-change', since: 6, about: 'A stat or the most health you can have never changes without a line saying so.',
    run(s) {
      let max: string | null = null, st: string | null = null, toldMax = false, toldSt = false, bad = 0, at = 0;
      for (const t of s.turns) {
        const a = s.all(t);
        if (/rises to|falls to|hardier|frailer|most health|stronger|you feel (?:tougher|weaker)/i.test(a)) { toldMax = true; toldSt = true; }
        const h = /Health \d+ of (\d+)/.exec(a), b = /Body (\d+), mind (\d+), will (\d+), reflex (\d+), presence (\d+)/.exec(a);
        if (h) { if (max !== null && max !== h[1] && !toldMax) { bad++; at ||= s.no(t); } max = h[1]!; toldMax = false; }
        if (b) { const now = b.slice(1).join(','); if (st !== null && st !== now && !toldSt) { bad++; at ||= s.no(t); } st = now; toldSt = false; }
      }
      return bad ? [{ check: 'silent-change', owner: 'game', turn: at, count: bad, say: `Health or a stat changed ${plural(bad, 'time')} with no line saying so.` }] : [];
    }
  },
  {
    id: 'grammar', since: 6, about: 'No doubled words ("the the"), no "a" before a plural ("A ripe berries"), no "There is" before a plural, no line starting in lower case.',
    run(s) {
      const bad: { t: Turn; x: string }[] = [];
      // (round 8: the picture in words is read too)
      for (const t of s.turns) for (const x of t.result.messages.flatMap((m) => (m.kind === 'text' && m.style !== 'pre' && m.style !== 'art' ? [m.text] : m.kind === 'scene' ? [m.alt] : []))) {
        if (/\b(the|a|an|to|of) \1\b/i.test(x) || /\b[Aa] (?![Oo]ne\b|[Uu](?:ni|s[eu]|r)|[Ee]u)[aeiouAEIOU][a-z]/.test(x) || /\b[Aa]n? (?:[a-z]+ )?(?:berries|leaves|coins|seeds|scraps)\b/.test(x) || /\bThere is [a-z]+(?:ies|es)\b for/.test(x) || /^[a-z]/.test(x) || /\b[Aa]n us[eu]/.test(x) || /\bA [a-z]+ are (?:there|here)\b/.test(x) || /\b(?:driftwood|firewood)s\b/.test(x)) bad.push({ t, x });
      }
      return bad.length ? [{ check: 'grammar', owner: 'game', turn: s.no(bad[0]!.t), count: bad.length, say: `${plural(bad.length, 'line')} with a slip, like "${bad[0]!.x.slice(0, 70)}".` }] : [];
    },
  },
  {
    id: 'vanished', since: 6, about: 'A creature in view one turn is not simply gone the next with no line saying where it went.',
    run(s) {
      let n = 0, at = 0;
      for (let i = 1; i < s.turns.length; i++) {
        const t = s.turns[i]!, w = /^(?:attack|hit|fight|shoot) (.+)$/i.exec(t.input);
        if (w && /^There is no .+ here to fight/m.test(s.all(t)) && (s.scene(s.turns[i - 1]!)?.art4?.creatures ?? []).some((k) => k.kind.includes(w[1]!.split(' ').pop()!))) { n++; at ||= s.no(t); }
      }
      return n ? [{ check: 'vanished', owner: 'game+bot', turn: at, count: n, say: `${plural(n, 'time')} a creature seen the turn before was simply not there, with no word of where it went.` }] : [];
    },
  },
  {
    id: 'stuck-walk', since: 6, about: 'Travel moves you: no run of travel commands that stop without a single step.',
    run(s) {
      let n = 0, at = 0;
      for (const t of s.turns) if (WALK.test(t.input) && !/^You walk /m.test(s.all(t)) && /^You stop/m.test(s.all(t))) { n++; at ||= s.no(t); }
      return n >= 2 ? [{ check: 'stuck-walk', owner: 'game+bot', turn: at, count: n, say: `${plural(n, 'travel')} stopped before a single step.` }] : [];
    },
  },
  {
    id: 'nag', since: 6, about: 'The same tip or reminder doesn\'t come back again and again: no line of advice shown more than four times.',
    run(s) {
      const seen = new Map<string, { n: number; at: number }>();
      // a bare tap the player took next ("You could try: attack rat." through a fight) is a button, not a nag
      const tookBare = (t: Turn, m: { text: string; options?: string[] }) => /^You could try: [^.]+\.$/.test(m.text) && !!m.options?.length && norm(s.turns[s.turns.indexOf(t) + 1]?.input ?? '') === norm(m.options[0]!);
      for (const t of s.turns) for (const m of t.result.messages) if (m.kind === 'text' && (m.style === 'hint' || m.style === 'suggest' || m.style === 'dim') && /\b(?:try|could|reflection|tip)\b/i.test(m.text) && !tookBare(t, m)) {
        const e = seen.get(m.text) ?? { n: 0, at: s.no(t) }; e.n++; seen.set(m.text, e);
      }
      // the way on (a step toward somewhere, or from version 34 the journey there) is a pointer shown where it applies, not a tip
      const worst = [...seen.entries()].filter(([x]) => !/^You could try: go (?:north|south|east|west|up|down|[nsewud])\b|^You could (?:try: )?travel to /.test(x)).sort((a, b) => b[1].n - a[1].n)[0];
      return worst && worst[1].n > 4 ? [{ check: 'nag', owner: 'game', turn: worst[1].at, count: worst[1].n, say: `"${worst[0].slice(0, 70)}" shows ${worst[1].n} times.` }] : [];
    },
  },
  {
    id: 'suggest-done', since: 6, about: 'Suggestions don\'t offer what the player has just done (examine the bone, straight after examining it).',
    run(s) {
      let n = 0, at = 0;
      for (let i = 1; i < s.turns.length; i++) {
        const recent = new Set(s.turns.slice(Math.max(0, i - 3), i + 1).map((t) => norm(t.input)));
        const offered = s.turns[i]!.result.messages.flatMap((m) => (m.kind === 'text' && m.options ? m.options : []));
        if (offered.some((o) => /^(?:examine|look at|read|take|talk to)\b/.test(o) && recent.has(norm(o)))) { n++; at ||= s.no(s.turns[i]!); }
      }
      return n >= 2 ? [{ check: 'suggest-done', owner: 'game', turn: at, count: n, say: `${plural(n, 'turn')} suggest something the player just did.` }] : [];
    },
  },
  {
    id: 'hidden-exit', since: 6, about: 'An exit up or down is named in the room\'s words (a cave mouth, stairs, a hole), not only in the list of exits.',
    run(s) {
      let n = 0, at = 0;
      for (const t of s.turns) {
        const ex = s.texts(t, 'exits').join(' ');
        if (!/\bdown\b/.test(ex)) continue;
        if (/cave|stair|steps|hole|shaft|hatch|below|descend|down|ladder|pit|mouth|opening|well|crack|tunnel|entrance|cellar/i.test(s.texts(t).filter((x) => !/^You can go /.test(x)).join(' '))) continue;
        n++; at ||= s.no(t);
      }
      return n >= 3 ? [{ check: 'hidden-exit', owner: 'game', turn: at, count: n, say: `${plural(n, 'room')} list a way down the words never mention.` }] : [];
    },
  },
  {
    id: 'placeholder', since: 7, about: 'No line reads like a blank left unfilled: "the fleet under someone", "and someone was never found", braces or a missing value.',
    run(s) {
      const bad: { t: Turn; x: string }[] = [];
      for (const t of s.turns) for (const m of t.result.messages) {
        if (m.kind !== 'text' || m.style === 'pre') continue;
        if (/\b(?:under|by|of|against|led by|and) someone\b(?!'s| (?:who|whose|else|long ago))|\bsomeone was never\b|\{[a-z]+\}|\bundefined\b|\bNaN\b|\bnull\b/.test(m.text)) bad.push({ t, x: m.text });
      }
      return bad.length ? [{ check: 'placeholder', owner: 'game', turn: s.no(bad[0]!.t), count: bad.length, say: `${plural(bad.length, 'line')} read like a blank left unfilled, like "${bad[0]!.x.slice(0, 80)}".` }] : [];
    },
  },
  {
    id: 'event-as-tip', since: 7, about: 'A tip tells the player what they could do. Something that happens (a trap you stop short of, coming home) is told as an event, not dressed as a tip.',
    run(s) {
      const bad: { t: Turn; x: string }[] = [];
      for (const t of s.turns) for (const x of s.texts(t, 'hint')) {
        if (/\b(?:type|try|go|ask|tell|find|take|use|look|walk|head|you could|press|tap|follow|buy|sell|help|reflect|examine|talk|say|keep|carry|come|sleep|eat|drink|rest|wait|search|read|light|get|show|return|see|check)\b/i.test(x)) continue;
        bad.push({ t, x });
      }
      return bad.length ? [{ check: 'event-as-tip', owner: 'game', turn: s.no(bad[0]!.t), count: bad.length, say: `${plural(bad.length, 'happening')} shown as a tip, like "${bad[0]!.x.slice(0, 80)}".` }] : [];
    },
  },
  {
    id: 'dark-alt', since: 7, about: 'Where it is too dark to see, the picture in words (for screen readers) is just as dark: it lists no things, people or creatures.',
    run(s) {
      let n = 0, at = 0;
      for (const t of s.turns) {
        if (!DARK.test(s.all(t))) continue;
        const m = t.result.messages.find((x) => x.kind === 'scene');
        if (m && m.kind === 'scene' && /In it:| stands there| there too/.test(m.alt)) { n++; at ||= s.no(t); }
      }
      return n ? [{ check: 'dark-alt', owner: 'game', turn: at, count: n, say: `${plural(n, 'dark room')} whose words for screen readers still list what is there.` }] : [];
    },
  },
  {
    id: 'unseen-illness', since: 7, about: 'An illness the player is told about ("the marsh fever drags at you") shows when they ask how they are.',
    run(s) {
      let ill: string | null = null, n = 0, at = 0;
      for (const t of s.turns) {
        const a = s.all(t), m = /The ([a-z ]+?) drags? at you\./.exec(a);
        if (m) ill = m[1]!;
        if (/\b(?:you are|you feel) (?:well again|better)|recover|cured\b/i.test(a)) ill = null;
        if (ill && STATUS.test(t.input.trim()) && !a.toLowerCase().includes(ill.split(' ').pop()!)) { n++; at ||= s.no(t); }
      }
      return n ? [{ check: 'unseen-illness', owner: 'game', turn: at, count: n, say: `${plural(n, 'status')} left out an illness the player had been told about.` }] : [];
    },
  },
  {
    id: 'junk-word', since: 7, about: 'The bot doesn\'t build commands out of stray words ("buy here", "sell in", "buy try"), or sell what it isn\'t carrying.',
    run(s) {
      const bad: Turn[] = [];
      for (const t of s.turns) {
        const i = t.input.trim().toLowerCase();
        if (/^(?:buy|sell|take|examine|load|give|train|learn|ask about|talk to) (?:here|there|somewhere|a|an|the|in|on|try|it|to|of|and|you|this|that|what|now|out|up)$/.test(i)) bad.push(t);
        else if (/^sell /.test(i) && /^You aren't carrying|^You have no /m.test(s.all(t))) bad.push(t);
      }
      return bad.length >= 2 ? [{ check: 'junk-word', owner: 'bot', turn: s.no(bad[0]!), count: bad.length, say: `${plural(bad.length, 'command')} made of stray words or selling what isn't carried, like "${bad[0]!.input}".` }] : [];
    },
  },
  {
    id: 'bare-again', since: 7, about: 'Told "Load what? Here you can load food…", the bot answers with one of the options, not the bare word again.',
    run(s) {
      let n = 0, at = 0;
      const asked = new Map<string, number>();
      for (let i = 0; i < s.turns.length; i++) {
        const t = s.turns[i]!, w = t.input.trim().toLowerCase();
        if (/^[a-z]+$/.test(w) && new RegExp('^' + w + ' (?:what|whom|which|where)\\b', 'im').test(s.all(t))) {
          const last = asked.get(w);
          if (last !== undefined && i - last <= 20) { n++; at ||= s.no(t); }
          asked.set(w, i);
        }
      }
      return n ? [{ check: 'bare-again', owner: 'bot', turn: at, count: n, say: `${plural(n, 'time')} the bot typed a bare word again after the game had named what could follow it.` }] : [];
    },
  },
  {
    id: 'promise', since: 7, about: 'The page shows what its blurb promises: a trader trades, a courtier goes to court. Each sample names the commands its window should hold.',
    run(s) {
      const def = PROMISES[s.slug];
      if (!def) return [];
      const done = (t: Turn) => !s.texts(t).some((x) => FUMBLE.test(x) || /^There is nobody here|^Nobody here|^You can't|^You have nothing/.test(x));
      const missing = def.filter(([, re]) => !s.turns.some((t) => re.test(t.input.trim()) && done(t)));
      return missing.length ? [{ check: 'promise', owner: 'bot', turn: 1, count: missing.length, say: `The blurb promises ${missing.map(([w]) => w).join(', ')}, and the turns shown have none of it.` }] : [];
    },
  },
  {
    id: 'dead-end', since: 8, about: 'A refusal that leaves the player stuck ("nobody here to work for", "nobody answers", "no water here") says where to go next, with something to tap.',
    run(s) {
      const bad: { t: Turn; x: string }[] = [];
      for (const t of s.turns) {
        const x = s.texts(t).find((y) => /^There is nobody here to work for|^You say hello\. Nobody answers|^There is no water here/.test(y));
        if (x && !t.result.messages.some((m) => m.kind === 'text' && !!m.options?.length)) bad.push({ t, x });
      }
      return bad.length ? [{ check: 'dead-end', owner: 'game', turn: s.no(bad[0]!.t), count: bad.length, say: `${plural(bad.length, 'refusal')} with no way on, like "${bad[0]!.x.slice(0, 60)}".` }] : [];
    },
  },
  {
    id: 'easy-uncaught', since: 8, about: 'A creature the game calls easy is one the player can catch: easy prey that always runs from a blade is said to be quick, not "no match".',
    run(s) {
      let n = 0, at = 0, easy = '';
      for (const t of s.turns) {
        const a = s.all(t), e = /^The ([a-z -]+?) (?:looks easy prey|would be no match for you)(?!, but)/m.exec(a);
        if (e) easy = e[1]!;
        if (easy && /^attack /.test(t.input) && t.input.includes(easy.split(' ').pop()!) && /is gone to the|bolts|flees|runs off/i.test(a)) { n++; at ||= s.no(t); }
      }
      return n >= 2 ? [{ check: 'easy-uncaught', owner: 'game', turn: at, count: n, say: `${plural(n, 'time')} a creature the game called easy got away from the player.` }] : [];
    },
  },
  {
    id: 'ambient-repeat', since: 8, about: 'The sky, the season and the air are said now and then, not in nearly every room: no one such line in more than a third of the rooms walked into.',
    run(s) {
      const rooms = s.turns.filter((t) => !!s.scene(t));
      if (rooms.length < 12) return [];
      const seen = new Map<string, number>();
      for (const t of rooms) {
        const paras = s.texts(t, 'text').slice(1).join(' ').split(/(?<=[.!?])\s+/).filter((x) => x.length > 12);
        for (const x of new Set(paras)) seen.set(x, (seen.get(x) ?? 0) + 1);
      }
      const top = [...seen].filter(([, n]) => n >= 6 && n / rooms.length > 1 / 3).sort((a, b) => b[1] - a[1]);
      return top.length ? [{ check: 'ambient-repeat', owner: 'game', turn: 1, count: top[0]![1], say: `"${top[0]![0].slice(0, 60)}" comes in ${top[0]![1]} of ${rooms.length} rooms.` }] : [];
    },
  },
  {
    id: 'out-of-season', since: 8, about: 'Words about gulls and salt wind come only by water; new growth and green things not on snow or in dry scrub; leaves turning only in autumn.',
    run(s) {
      // the game lets the sea be heard a step from it: water walked by within two turns of the room counts as near
      const wet = (i: number) => s.turns.slice(Math.max(0, i - 2), i + 3).some((u) => { const b = s.scene(u); return !!b && b.z === 0 && ['shore', 'lake', 'marsh'].includes(b.biome); });
      const bad = s.turns.filter((t, i) => {
        const sc = s.scene(t), a = s.texts(t, 'text').join(' ');
        if (!sc || sc.z !== 0) return false;
        if (!wet(i) && /\bgulls\b|salt wind|tideline/i.test(a)) return true;
        if (['snow', 'scrub'].includes(sc.biome) && /new growth|green things|green and heavy/i.test(a)) return true;
        return false;
      });
      return bad.length >= 2 ? [{ check: 'out-of-season', owner: 'game', turn: s.no(bad[0]!), count: bad.length, say: `${plural(bad.length, 'room')} speak of gulls far from water, or new growth on snow or dry ground.` }] : [];
    },
  },
  {
    id: 'no-tap', since: 9, about: 'Every turn offers at least one command to tap (version 33): a player who only taps can always go on.',
    run(s) {
      const bad = s.turns.filter((t) => t.n > 0 && !t.result.messages.some((m) => m.kind === 'text' && !!m.options?.length));
      return bad.length ? [{ check: 'no-tap', owner: 'game', turn: s.no(bad[0]!), count: bad.length, say: `${plural(bad.length, 'turn')} offered nothing to tap, after "${bad[0]!.input}".` }] : [];
    },
  },
  {
    id: 'refused-tap', since: 34, about: 'A command the game itself offered as a tap is never refused when the player taps it.',
    run(s) {
      const out: Finding[] = [];
      for (let i = 1; i < s.turns.length; i++) {
        const t = s.turns[i]!, offered = s.turns[i - 1]!.result.messages.flatMap((m) => (m.kind === 'text' && m.options ? m.options : [])).map(norm);
        // (besides the usual fumbles: a purchase the player can't pay for, a journey that can't set off)
        // (a walk that got some of the way and says why it stopped is a walk, not a refusal)
        const travel = /^(?:travel|ride|sail|fly)\b/.test(norm(t.input)) && !s.texts(t).some((x) => /^You walk /.test(x));
        const no = s.texts(t).find((x) => FUMBLE.test(x) || /and you haven't got it/.test(x) || travel && /^You could travel to (?!.* in one go)|^On foot, you can travel only|^The way on isn't clear|^You know of nowhere/.test(x));
        if (no && offered.includes(norm(t.input))) out.push({ check: 'refused-tap', owner: 'game', turn: s.no(t), count: 1, say: `The game offered "${t.input}" as a tap, then refused it: ${no}` });
      }
      return out.length > 2 ? merge(out) : out;
    },
  },
  {
    id: 'retry-refused', since: 8, about: 'A command the game refused is not tried again, word for word, a few turns later in the same place.',
    run(s) {
      let n = 0, at = 0;
      const refused = new Map<string, number>();
      s.turns.forEach((t, i) => {
        const w = t.input.trim().toLowerCase(), a = s.all(t);
        if (MOVE.test(w) || WALK.test(w)) return;
        const no = s.texts(t).some((x) => FUMBLE.test(x) || /^You know no |^You don't know a spell|no god holds sway|Nothing happens\.|^There is nobody here/.test(x));
        if (no && refused.has(w) && i - refused.get(w)! <= 12 && !a.includes('Milestone')) { n++; at ||= s.no(t); }
        if (no) refused.set(w, i);
      });
      return n >= 2 ? [{ check: 'retry-refused', owner: 'bot', turn: at, count: n, say: `${plural(n, 'time')} the bot tried again what the game had just refused.` }] : [];
    },
  },
];

const WARNING = /[^.!?\n]*(?:You stop short|you step around|warning|careful|danger|could go either way|could kill you|a fair match|bites to the bone|killing|hurts to breathe|skin prickles|radiation)[^.!?\n]*[.!?]?/i;

/** Every time health falls by a quarter or more in one turn, and the warning, if any, in the two turns before. */
function hurts(s: Sample): { turn: number; say: string; why: string; warned: string }[] {
  const out: { turn: number; say: string; why: string; warned: string }[] = [];
  let hp: number | null = null;
  s.turns.forEach((t, i) => {
    const m = /Health (\d+) of (\d+)/.exec(s.all(t));
    if (!m) return;
    const now = +m[1]!, max = +m[2]!;
    const before = hp ?? max;
    hp = now;
    if (before - now < max / 4) return;
    const warned = s.turns.slice(Math.max(0, i - 2), i).map((x) => WARNING.exec(s.all(x))?.[0]?.trim()).find(Boolean) ?? '';
    const texts = s.texts(t);
    const why = texts.find((x) => /!/.test(x)) ?? texts.find((x) => /radiation|cold|burn|bleed|poison/i.test(x)) ?? texts.find((x) => x.trim() && !/^Health/.test(x)) ?? '';
    out.push({ turn: s.no(t), say: `Health falls from ${before} to ${now} of ${max} on "${t.input}"`, why, warned });
  });
  return out;
}

/** The share of pixels two pictures have nearly alike (each channel within 24). */
export function likeness(a: Uint8ClampedArray | Uint8Array, b: Uint8ClampedArray | Uint8Array): number {
  let same = 0, n = 0;
  for (let i = 0; i < a.length && i < b.length; i += 4) { n++; if (Math.abs(a[i]! - b[i]!) < 24 && Math.abs(a[i + 1]! - b[i + 1]!) < 24 && Math.abs(a[i + 2]! - b[i + 2]!) < 24) same++; }
  return n ? same / n : 0;
}

/** The longest run of turns with nothing new. */
function dullest(s: Sample): { len: number; at: number } {
  const places = new Set<string>(), things = new Set<string>();
  let run = 0, worst = 0, at = 0;
  for (const t of s.turns) {
    const st = t.result.status, key = st.x + ',' + st.y + ',' + st.z, text = s.all(t);
    let fresh = !places.has(key);
    places.add(key);
    for (const th of s.scene(t)?.art4?.things ?? []) if (!things.has(th.kind)) { things.add(th.kind); fresh = true; }
    if (t.result.messages.some((m) => m.kind === 'text' && (m.style === 'npc' && !/ is here\.$/.test(m.text) || m.style === 'event'))) fresh = true;
    if (FIGHT.test(text) || /\b(?:coin|you (?:buy|sell|earn|learn|make|take))\b/i.test(text)) fresh = true;
    run = fresh ? 0 : run + 1;
    if (run > worst) { worst = run; at = s.no(t) - run + 1; }
  }
  return { len: worst, at };
}

/** Many findings of one check become one, with the first turn and a count, so a report stays short. */
function merge(xs: Finding[]): Finding[] {
  if (xs.length <= 2) return xs;
  return [{ ...xs[0]!, count: xs.length, say: xs[0]!.say + ` (and ${xs.length - 1} more like it)` }];
}

function measure(s: Sample): Measures {
  const T = s.turns;
  return {
    turns: T.length,
    steps: T.filter((t) => MOVE.test(t.input.trim())).length,
    walks: T.filter((t) => WALK.test(t.input.trim()) && /^You walk /m.test(s.all(t))).length,
    verbs: new Set(T.map((t) => t.input.split(/\s+/)[0]!.toLowerCase())).size,
    places: new Set(T.map((t) => t.result.status.x + ',' + t.result.status.y + ',' + t.result.status.z)).size,
    spoke: T.filter((t) => t.result.messages.some((m) => m.kind === 'text' && m.style === 'npc' && !/ is here\.$| is waiting /.test(m.text))).length,
    took: T.filter((t) => /^(?:take|get|pick up)\b/i.test(t.input) && /^You (?:take|pick up)/m.test(s.all(t))).length,
    fights: T.filter((t) => FIGHT.test(s.all(t))).length,
    creatures: T.filter((t) => (s.scene(t)?.art4?.creatures.length ?? 0) > 0).length,
    fumbles: T.filter((t) => s.texts(t).some((x) => FUMBLE.test(x))).length,
    cues: T.filter((t) => t.result.messages.some((m) => m.kind === 'text' && (m.options?.length || /\b[Tt]ype [a-z]/.test(m.text)))).length,
    dark: T.filter((t) => DARK.test(s.all(t))).length,
    dull: dullest(s).len,
    deaths: T.filter((t) => /\byou die\b|you have died|darkness takes you/i.test(s.all(t))).length,
  };
}

const lastWord = (s: string): string => s.trim().toLowerCase().split(/\s+/).pop() ?? '';

/** The last words of things that can't be carried (gate, boulder), where no carryable thing ends in the same word. */
export function fixedWords(kinds: { name: string; portable: boolean }[]): Set<string> {
  const carry = new Set(kinds.filter((k) => k.portable).map((k) => lastWord(k.name)));
  return new Set(kinds.filter((k) => !k.portable).map((k) => lastWord(k.name)).filter((w) => !carry.has(w)));
}

/** Runs every check over the samples' shown turns. */
export function review(runs: BuiltSample[]): Reviewed[] {
  const reg = loadRegistry(), kit = artKit(reg);
  const kinds = reg.all<{ id: string; name?: string; portable?: boolean } & import('../engine/packs.js').Entry>('kinds');
  const names = new Map(kinds.map((k) => [k.id, k.name ?? k.id]));
  const fixed = fixedWords(kinds.map((k) => ({ name: k.name ?? k.id, portable: !!k.portable })));
  return runs.map((b) => {
    const s = new Sample(b.def.slug, b.shown, kit, names, fixed);
    const findings = CHECKS.flatMap((c) => c.run(s));
    return { slug: b.def.slug, title: b.def.title, measures: measure(s), findings };
  });
}

const PAGE = 'https://synexo.github.io/allquery/samples/';

/** The findings as markdown, for the round's log and for a person to read. */
/** Round 3: each sample played again with other bot seeds, so a check is judged over many runs, not one. */
export function steadiness(sets: Reviewed[][]): string {
  const runs = sets.flat();
  const L = ['## Over more runs', '', `Each sample played ${sets.length} times with different bot seeds (${runs.length} runs): how many runs each check flags. One run moves a lot when the bot changes; this is the steadier measure.`, '', '| Check | Runs flagged |', '|---|---|'];
  for (const c of CHECKS) L.push(`| ${c.id} | ${runs.filter((r) => r.findings.some((f) => f.check === c.id)).length} of ${runs.length} |`);
  const sum = (k: keyof Measures) => runs.reduce((a, r) => a + r.measures[k], 0);
  // round 9: the same count for each sample, so a change between builds can be traced to the page it came from
  const slugs = [...new Set(runs.map((r) => r.slug))];
  L.push('', '### By sample', '', '| Check | ' + slugs.join(' | ') + ' |', '|---|' + slugs.map(() => '---|').join(''));
  for (const c of CHECKS) {
    const n = slugs.map((sl) => runs.filter((r) => r.slug === sl && r.findings.some((f) => f.check === c.id)).length);
    if (n.some(Boolean)) L.push(`| ${c.id} | ${n.join(' | ')} |`);
  }
  L.push('', `On average a run shows ${(sum('fights') / runs.length).toFixed(1)} fight turns, ${(sum('spoke') / runs.length).toFixed(1)} spoken lines, ${(sum('took') / runs.length).toFixed(1)} things taken, ${(sum('fumbles') / runs.length).toFixed(1)} fumbles and ${Math.round((100 * sum('steps')) / Math.max(1, sum('turns')))}% steps, with ${(sum('walks') / runs.length).toFixed(1)} walks.`);
  return L.join('\n') + '\n';
}

/** Round 6: what a run tried and left untried, over every turn played (not only the shown window). */
export interface Coverage { verbs: string[]; untried: string[]; tips: number; tipsTaken: number; chips: number; chipsTaken: number; examined: number; talked: number; offered: number; accepted: number; finished: number; firsts: Record<string, number> }

/** The verbs a newcomer would expect a sample to show, in the order they matter. */
export const MAIN_VERBS = ['look', 'examine', 'take', 'talk', 'ask', 'read', 'search', 'eat', 'drink', 'use', 'buy', 'sell', 'work', 'accept', 'attack', 'travel', 'sleep', 'make', 'reflect', 'journal', 'down'];

export function coverage(turns: Turn[]): Coverage {
  const T = turns;
  const txt = (t: Turn) => t.result.messages.filter((m): m is Extract<Message, { kind: 'text' }> => m.kind === 'text');
  const verb = (x: string) => { if (/reflection|mirror|\breflect\b/i.test(x)) return 'reflect'; const w = x.trim().toLowerCase().split(/\s+/); return w[0] === 'go' ? (w[1] === 'd' || w[1] === 'down' ? 'down' : 'go') : w[0] === 'd' ? 'down' : w[0] === 'x' || w[0] === 'l' && w[1] === 'at' ? 'examine' : w[0]!; };
  const used = new Set(T.map((t) => verb(t.input)));
  let tips = 0, tipsTaken = 0, chips = 0, chipsTaken = 0;
  T.forEach((t, i) => {
    const next = T.slice(i + 1, i + 4).map((u) => norm(u.input));
    for (const m of txt(t)) {
      const tip = /\b[Tt](?:ry|ype) ([a-z][a-z' -]+?)(?:[.,]| to | and |$)/.exec(m.text);
      if (tip && m.style !== 'suggest') { tips++; if (next.some((x) => x.startsWith(norm(tip[1]!).split(' ')[0]!))) tipsTaken++; }
    }
    const opts = txt(t).flatMap((m) => m.options ?? []);
    if (opts.length && T[i + 1]) { chips++; if (opts.some((o) => norm(o) === norm(T[i + 1]!.input))) chipsTaken++; }
  });
  const firsts: Record<string, number> = {};
  T.forEach((t) => { const v = verb(t.input); if (MAIN_VERBS.includes(v) && !(v in firsts)) firsts[v] = t.n + 1; });
  return {
    verbs: [...used].sort(), untried: MAIN_VERBS.filter((v) => !used.has(v)), tips, tipsTaken, chips, chipsTaken,
    examined: T.filter((t) => verb(t.input) === 'examine').length,
    talked: T.filter((t) => /^(?:talk|ask|greet|say)\b/i.test(t.input)).length,
    offered: T.filter((t) => txt(t).some((m) => /^Type accept to take it on/.test(m.text))).length,
    accepted: T.filter((t) => /^accept\b/i.test(t.input) && txt(t).some((m) => /"Good\. Thank you\."/.test(m.text))).length,
    finished: T.filter((t) => !/^(?:work|collect|sell|withdraw)\b/i.test(t.input) && txt(t).some((m) => /^You are paid /.test(m.text))).length,
    firsts,
  };
}

/** The coverage of each run as a table, with what a newcomer never saw it do. */
export function coverageReport(runs: { title: string; turns: Turn[] }[]): string {
  const L = ['## Coverage', '', 'Over every turn each sample played, not only the turns its page shows. Tips taken: a "try …" line followed within three turns. Chips taken: the next command was one of the suggestions.', '',
    '| Sample | Verbs | Tips taken | Chips taken | Examined | Talked | Needs offered, taken, met | Never tried |', '|---|---|---|---|---|---|---|---|'];
  for (const r of runs) {
    const c = coverage(r.turns), pct = (a: number, b: number) => b ? `${a} of ${b} (${Math.round((100 * a) / b)}%)` : '0';
    L.push(`| ${r.title} | ${c.verbs.length} | ${pct(c.tipsTaken, c.tips)} | ${pct(c.chipsTaken, c.chips)} | ${c.examined} | ${c.talked} | ${c.offered}, ${c.accepted}, ${c.finished} | ${c.untried.join(', ') || 'none'} |`);
  }
  return L.join('\n') + '\n';
}

export function report(rs: Reviewed[], round: number | string): string {
  const L: string[] = [`# Sample review, round ${round}: automatic checks`, '',
    'What the checks in tools/review.ts found in the turns each page shows. Owner says who should fix it: game, bot (the sample player) or page. Read with review/GUIDE.md.', '',
    '| Sample | Steps | Verbs | Places | Spoke | Took | Fights | Creatures | Fumbles | Dark | Longest dull run | Deaths |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  for (const r of rs) { const m = r.measures; L.push(`| ${r.title} | ${m.steps} of ${m.turns} | ${m.verbs} | ${m.places} | ${m.spoke} | ${m.took} | ${m.fights} | ${m.creatures} | ${m.fumbles} | ${m.dark} | ${m.dull} | ${m.deaths} |`); }
  L.push('');
  const by = new Map<string, number>();
  for (const r of rs) for (const c of new Set(r.findings.map((f) => f.check))) by.set(c, (by.get(c) ?? 0) + 1);
  L.push('## By check', '', '| Check | Samples | What it looks for |', '|---|---|---|');
  for (const c of CHECKS) L.push(`| ${c.id} | ${by.get(c.id) ?? 0} of ${rs.length} | ${c.about} |`);
  for (const r of rs) {
    L.push('', `## ${r.title}`, '');
    if (!r.findings.length) { L.push('Nothing found.'); continue; }
    for (const f of r.findings) L.push(`- **${f.check}** (${f.owner})${f.turn ? ` [turn ${f.turn}](${PAGE}${r.slug}.html#t${f.turn})` : ''}: ${f.say}`);
  }
  return L.join('\n') + '\n';
}

/** Every view a sample shows, side by side, six to a row, for eyes to run down quickly; with the turn of each. */
export function viewSheet(b: BuiltSample, kit: ReturnType<typeof artKit>): { png: Buffer; turns: number[] } {
  const views = b.shown.flatMap((t) => t.result.messages.filter((m) => m.kind === 'scene').map((m) => ({ sc: (m as { scene: Scene4 }).scene, turn: t.n + 1 })));
  const cols = 6, rows = Math.max(1, Math.ceil(views.length / cols)), gap = 4;
  const W = cols * (PIXEL_W + gap), H = rows * (PIXEL_H + gap);
  const d = new Uint8ClampedArray(W * H * 4);
  views.forEach((v, i) => {
    const px = renderScene(v.sc, kit), ox = (i % cols) * (PIXEL_W + gap), oy = Math.floor(i / cols) * (PIXEL_H + gap);
    for (let y = 0; y < PIXEL_H; y++) for (let x = 0; x < PIXEL_W; x++) { const s = (y * PIXEL_W + x) * 4, o = ((oy + y) * W + ox + x) * 4; d[o] = px[s]!; d[o + 1] = px[s + 1]!; d[o + 2] = px[s + 2]!; d[o + 3] = 255; }
  });
  return { png: encodePng(W, H, d, 2), turns: views.map((v) => v.turn) };
}
