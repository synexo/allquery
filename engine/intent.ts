/**
 * The intent model behind the advisor (stage 4).
 *
 * A small naive Bayes classifier that turns a loose sentence ("grab that
 * rock", "i'm thirsty") into the commands it most likely means. It is trained
 * from the paraphrase packs (packs/paraphrases) when a game starts, with their
 * slots filled from the packs' own words, so a pack that adds a verb and its
 * paraphrases teaches the model with no separate training step.
 *
 * Rules:
 * - It only ranks verbs the game's parser knows, and the advisor turns them
 *   into real commands that parse; it never acts, and it never says a fact.
 * - It is pure and runs anywhere the engine runs: in the browser for local
 *   worlds, on the server otherwise. Nothing is sent anywhere to read input.
 * - Scores are rounded before ranking, so every engine ranks the same way.
 */
import type { Registry, Entry } from './packs.js';
import type { ActionDef, CreatureDef, KindDef, ShopDef, VerbDef } from './types.js';
import { h32 } from './hash.js';
import { kindTags } from './world.js';

export interface ParaphraseDef extends Entry { verb: string; phrases: string[] }
export interface SlotDef extends Entry { words: string[] }

export interface IntentModel {
  verbs: string[];
  /** log P(feature | verb) for features seen in training, per verb. */
  weights: Map<string, Float64Array>;
  /** log of the smoothing mass for a feature a verb never saw. */
  unseen: Float64Array;
  /** Each verb's own words, from its paraphrases with the slots left empty (what is not a target). */
  verbWords: Map<string, Set<string>>;
  phrases: number;
  /** Words that name things or creatures (read as "a thing", not as part of a verb). */
  nouns: Set<string>;
}

/** How many times each paraphrase is filled with different slot words. */
const FILLS = 4;
const ALPHA = 0.5;
const THING = ' xobj ', PERSON = ' xwho ';
/** A verb's own words count this many times over a paraphrase. */
const VERB_WEIGHT = 3;

/** Lower case, words only, light stemming so "grabbing", "grabbed" and "grabs" meet. */
export function tokens(text: string, filler: Set<string>): string[] {
  return text.toLowerCase().replace(/'s\b/g, '').split(/[^a-z0-9']+/).filter((w) => w && !filler.has(w)).map(stem);
}
function stem(w: string): string {
  w = w.replace(/'/g, '');
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2);
  if (w.length > 4 && w.endsWith('es')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}
/** Words and neighbouring pairs. */
export function features(toks: string[]): string[] {
  const out = [...toks];
  for (let i = 1; i < toks.length; i++) out.push(toks[i - 1] + '_' + toks[i]);
  return out;
}

const models = new WeakMap<Registry, Map<string, IntentModel>>();

/** The model for the verbs a parser knows (cached per registry and verb set). */
export function intentModel(reg: Registry, verbs: VerbDef[], filler: Set<string>): IntentModel {
  const ids = verbs.filter((v) => !v.meta).map((v) => v.id).sort();
  const key = ids.join(',');
  let byReg = models.get(reg);
  if (!byReg) models.set(reg, (byReg = new Map()));
  const had = byReg.get(key);
  if (had) return had;
  const m = train(reg, verbs.filter((v) => !v.meta), filler);
  byReg.set(key, m);
  return m;
}

function slotWords(reg: Registry, verb: string, slot: string): string[] {
  const kinds = reg.all<KindDef>('kinds').filter((K) => !K.deprecated);
  if (slot === 'thing') {
    const rules = reg.all<ActionDef>('actions').filter((r) => r.verb === verb);
    const fit = kinds.filter((K) => {
      const tags = kindTags(reg, K).tags;
      if (rules.length) return rules.some((r) => r.needs.every((t) => tags.includes(t)));
      if (verb === 'eat') return tags.includes('food');
      if (verb === 'read') return !!K.writing;
      if (verb === 'wield') return !!K.weapon;
      if (verb === 'wear' || verb === 'remove') return !!K.armour || tags.includes('warm');
      if (verb === 'open' || verb === 'close' || verb === 'unlock' || verb === 'lock') return !!K.container;
      return true;
    });
    return (fit.length ? fit : kinds).map((K) => K.id);
  }
  if (slot === 'creature') return reg.all<CreatureDef>('creatures').map((C) => C.word);
  if (slot === 'ware') return [...new Set(reg.all<ShopDef>('shops').flatMap((S) => (S as ShopDef & { made?: string[] }).made ?? []))];
  return reg.all<SlotDef>('paraphrase-slots').find((s) => s.id === slot)?.words ?? [slot];
}

function train(reg: Registry, verbs: VerbDef[], filler: Set<string>): IntentModel {
  const known = new Set(verbs.map((v) => v.id));
  const counts = new Map<string, Map<string, number>>();
  const totals = new Map<string, number>();
  const vocab = new Set<string>();
  let phrases = 0;
  const add = (verb: string, text: string, weight = 1) => {
    const f = features(tokens(text, filler));
    if (!f.length) return;
    phrases++;
    let c = counts.get(verb);
    if (!c) counts.set(verb, (c = new Map()));
    for (const x of f) { c.set(x, (c.get(x) ?? 0) + weight); vocab.add(x); }
    totals.set(verb, (totals.get(verb) ?? 0) + f.length * weight);
  };
  const verbWords = new Map<string, Set<string>>();
  const fill = (verb: string, phrase: string, weight = 1) => {
    let vw = verbWords.get(verb);
    if (!vw) verbWords.set(verb, (vw = new Set()));
    for (const t of tokens(phrase.replace(/\{\w+\}/g, ' '), filler)) vw.add(t);
    // things, creatures and wares are one placeholder: the model reads the verb, the advisor finds the thing
    const plain = phrase.replace(/\{(?:thing|creature|ware)\}/g, THING).replace(/\{person\}/g, PERSON).replace(/\{topic\}/g, ' ');
    if (!plain.includes('{')) return add(verb, plain, weight * FILLS);
    for (let n = 0; n < FILLS; n++) {
      let s = plain;
      for (const slot of [...plain.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!)) {
        const words = slotWords(reg, verb, slot);
        s = s.replace('{' + slot + '}', words[h32(verb + '|' + phrase + '|' + slot + '|' + n) % words.length]!);
      }
      add(verb, s, weight);
    }
  };
  for (const P of reg.all<ParaphraseDef>('paraphrases')) if (known.has(P.verb)) for (const ph of P.phrases) fill(P.verb, ph);
  // the verbs' own words are paraphrases too, and the surest ones
  for (const v of verbs) for (const w of v.words) fill(v.id, v.args === 'object' ? w + ' {thing}' : v.args === 'direction' ? w + ' {dir}' : w, VERB_WEIGHT);

  const ids = [...counts.keys()].sort();
  const V = vocab.size;
  const weights = new Map<string, Float64Array>();
  const unseen = new Float64Array(ids.length);
  ids.forEach((v, i) => { unseen[i] = Math.log(ALPHA / (totals.get(v)! + ALPHA * V)); });
  for (const f of vocab) {
    const w = new Float64Array(ids.length);
    ids.forEach((v, i) => { w[i] = Math.log(((counts.get(v)!.get(f) ?? 0) + ALPHA) / (totals.get(v)! + ALPHA * V)); });
    weights.set(f, w);
  }
  const own = new Set([...verbWords.values()].flatMap((x) => [...x]));
  const nouns = new Set<string>();
  for (const w of [...slotWords(reg, '', 'thing'), ...slotWords(reg, '', 'creature'), ...slotWords(reg, '', 'ware')]) for (const t of tokens(w, filler)) if (!own.has(t)) nouns.add(t);
  return { verbs: ids, weights, unseen, verbWords, phrases, nouns };
}

export interface Guess { verb: string; p: number }

/**
 * The verbs a sentence most likely means, best first, with their share of the
 * belief. Empty when no word of it was ever seen in training (a stab in the
 * dark is worse than no answer).
 */
export function classify(m: IntentModel, text: string, filler: Set<string>): Guess[] {
  const f = features(tokens(text, filler).map((t) => (m.nouns.has(t) ? 'xobj' : t))).filter((x) => m.weights.has(x));
  if (!f.length) return [];
  const score = m.verbs.map((_, i) => f.reduce((s, x) => s + m.weights.get(x)![i]!, 0));
  const top = Math.max(...score);
  const e = score.map((s) => Math.exp(s - top));
  const sum = e.reduce((a, b) => a + b, 0);
  return m.verbs.map((verb, i) => ({ verb, p: Math.round((e[i]! / sum) * 1e6) / 1e6 }))
    .sort((a, b) => b.p - a.p || (a.verb < b.verb ? -1 : 1));
}

/** Words of a sentence the model did not read as part of a verb: the likely target ("grab that *rock*"). */
export function targetWords(m: IntentModel, text: string, verb: string, filler: Set<string>): string[] {
  const raw = text.toLowerCase().split(/[^a-z0-9']+/).filter((w) => w && !filler.has(w));
  const own = m.verbWords.get(verb);
  return raw.filter((w) => !own?.has(stem(w.replace(/'s$/, ''))));
}
