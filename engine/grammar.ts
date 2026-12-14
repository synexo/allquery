/**
 * The strict command grammar.
 *
 * The world is endless; the input is not. A line of typed English becomes one
 * or more intents built only from known verbs (packs/grammar/verbs.json),
 * directions and targets. The parser never touches world state, and anything
 * it can't read becomes a clear error with the closest real commands, never a
 * guess. A future helper model may only ever suggest intents from this grammar.
 */
import type { Registry } from './packs.js';
import type { DirectionDef, FillerDef, VerbDef } from './types.js';

export interface Intent {
  verb: string;
  /** Target words for verbs that take an object (filler dropped). */
  object: string[];
  /** Direction id for movement. */
  dir?: string;
  /** For `ask <target> about <topic>`. */
  target?: string[];
  topic?: string[];
  /** Free text, original case, for verbs that take text (carve, name, seed). */
  text: string;
  raw: string;
  meta?: boolean;
}

export interface ParseError {
  error: 'unknown-verb';
  word: string;
  suggestions: string[];
  raw: string;
}

export type Parsed = Intent | ParseError;
export const isError = (p: Parsed): p is ParseError => 'error' in p;

/** Split a line into chained commands on "then", "." and ";". */
export function splitChain(input: string): string[] {
  // a full stop only ends a command when a space or the end follows it, so "www.x.com" stays whole
  return input.split(/\s*(?:\.(?=\s|$)|;|\bthen\b)\s*/i).map((s) => s.trim()).filter(Boolean);
}

const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9'?\-]/g, '');

export function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0]![j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    dp[i]![j] = Math.min(dp[i - 1]![j]! + 1, dp[i]![j - 1]! + 1, dp[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return dp[a.length]![b.length]!;
}

/**
 * A parser for a game at `version`. Verbs of version 3 and later only exist in
 * games that have reached them; older verbs keep the reach they always had.
 */
export function createParser(reg: Registry, version = Number.MAX_SAFE_INTEGER) {
  const verbs = reg.all<VerbDef>('verbs').filter((v) => v.since < 3 || v.since <= version);
  const dirs = reg.all<DirectionDef>('directions');
  const filler = new Set(reg.all<FillerDef>('filler').flatMap((f) => f.words));
  const dirOf = new Map<string, string>();
  for (const d of dirs) for (const w of d.words) dirOf.set(w, d.id);
  // verb phrases, longest first, so "pick up" wins over "pick" and "look at" over "look"
  const phrases: { words: string[]; verb: VerbDef }[] = [];
  for (const v of verbs) for (const w of v.words) phrases.push({ words: w.split(' '), verb: v });
  phrases.sort((a, b) => b.words.length - a.words.length);
  const vocabulary = [...new Set(verbs.flatMap((v) => v.words.filter((w) => !w.includes(' ') && w.length > 1)).concat(dirs.map((d) => d.name)))];

  function suggest(word: string): string[] {
    return vocabulary
      .map((w) => ({ w, d: editDistance(word, w) }))
      .filter((x) => x.d <= (word.length > 4 ? 2 : 1))
      .sort((a, b) => a.d - b.d || (a.w < b.w ? -1 : 1))
      .slice(0, 3)
      .map((x) => x.w);
  }

  function parseOne(raw: string): Parsed | null {
    const rawWords = raw.trim().split(/\s+/).filter(Boolean);
    const pairs = rawWords.map((r) => ({ raw: r, w: norm(r) })).filter((p) => p.w);
    const words = pairs.map((p) => p.w);
    if (!words.length) return null;
    if (words.length === 1 && dirOf.has(words[0]!)) return { verb: 'go', object: [], dir: dirOf.get(words[0]!), text: '', raw };
    const match = phrases.find((p) => p.words.every((w, i) => words[i] === w));
    if (!match) return { error: 'unknown-verb', word: words[0]!, suggestions: suggest(words[0]!), raw };
    const v = match.verb;
    const rest = words.slice(match.words.length);
    const restRaw = pairs.slice(match.words.length).map((p) => p.raw).join(' ');
    const intent: Intent = { verb: v.id, object: rest.filter((w) => !filler.has(w)), text: restRaw, raw };
    if (v.meta) intent.meta = true;
    if (v.args === 'direction' || v.args === 'none') {
      const d = rest.map((w) => dirOf.get(w)).find(Boolean);
      if (d) intent.dir = d;
    }
    if (v.args === 'topic') {
      const i = rest.indexOf('about');
      intent.target = (i >= 0 ? rest.slice(0, i) : rest.slice(0, 1)).filter((w) => !filler.has(w));
      intent.topic = (i >= 0 ? rest.slice(i + 1) : rest.slice(1)).filter((w) => !filler.has(w));
    }
    return intent;
  }

  return {
    parse(input: string): Parsed[] {
      // stage 7: a verb that takes the whole line (say, tell, letters) keeps its full stops and its "then"s
      const whole = input.includes('.') || input.includes(';') || /\bthen\b/i.test(input) ? parseOne(input) : null;
      if (whole && !isError(whole) && verbs.find((v) => v.id === whole.verb)?.args === 'line') return [whole];
      return splitChain(input).map(parseOne).filter((p): p is Parsed => p !== null);
    },
    parseOne,
    filler,
    directions: dirs,
    verbs,
    suggest,
  };
}
export type Parser = ReturnType<typeof createParser>;
