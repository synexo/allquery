/**
 * The did-you-mean advisor (generator version 2).
 *
 * When a line can't be understood, or names something that isn't here, the
 * advisor offers a few real commands filled with things that are present,
 * ranked by how close they are to what was typed. It never guesses and acts: a
 * client shows the options as taps, and the text says the same for any client.
 */
import type { GameContext } from './game.js';
import type { Intent } from './grammar.js';
import { editDistance } from './grammar.js';
import type { Line } from './systems.js';
import type { VerbDef, ActionDef } from './types.js';
import { list } from './text.js';
import { intentModel, classify, targetWords } from './intent.js';

/** Edit distance where swapping two neighbouring letters counts once (typing "tkae" for "take"). */
function swaps(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const cost = a[i - 1] === b[j - 1] ? 0 : 1;
    d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
  }
  return d[a.length]![b.length]!;
}

/** 0 for the same word, 1 for nothing alike. */
const dist = (a: string, b: string) => (a === b ? 0 : Math.min(1, Math.min(editDistance(a, b), swaps(a, b)) / Math.max(a.length, b.length, 1)));

interface Candidate { cmd: string; cost: number; verbCost: number; objCost: number; obj: boolean }

/** Real commands for what's here: verbs that take a thing, each with each thing in reach, plus open directions. */
function candidates(c: GameContext): { verb: VerbDef; word: string; obj: string | null; cmd: string }[] {
  const out: { verb: VerbDef; word: string; obj: string | null; cmd: string }[] = [];
  const scope = c.scope();
  const objs = [...new Set(scope.map((s) => s.o.noun))];
  const rules = c.registry.all<ActionDef>('actions');
  /** Would this verb make sense on this thing at all? Offer nothing that can only fail. */
  const fits = (verb: string, n: string) => scope.some(({ o, where }) => o.noun === n && (
    verb === 'take' ? o.portable && where !== 'inv'
      : verb === 'drop' ? where === 'inv'
        : verb === 'open' || verb === 'close' ? !!o.container
          : verb === 'read' ? !!o.readable
            : verb === 'eat' ? o.tags.includes('food')
              : verb === 'wield' ? where === 'inv' && !!c.world.kindDef(o.kind).weapon
                : verb === 'wear' ? where === 'inv' && (!!c.world.kindDef(o.kind).armour || o.tags.some((t) => ['warm', 'waterproof', 'rad-proof', 'masked', 'warded', 'disguise'].includes(t)))
                  : verb === 'remove' ? c.player.equipped?.wield === o.id || (c.player.equipped?.worn ?? []).includes(o.id)
                    : true));
  for (const v of c.parser.verbs) {
    if (v.meta || !v.help) continue;
    const word = v.words[0]!;
    if (v.args === 'object') {
      for (const n of objs) {
        if (!fits(v.id, n)) continue;
        // only offer rule verbs for things a rule could touch
        const vr = rules.filter((r) => r.verb === v.id);
        if (vr.length) {
          const o = c.scope().find((s) => s.o.noun === n)!.o;
          if (!vr.some((r) => r.needs.every((t) => o.tags.includes(t)))) continue;
        }
        out.push({ verb: v, word, obj: n, cmd: word + ' the ' + n });
      }
    } else if (v.args === 'none' && (v.id !== 'talk' || c.actorHere())) out.push({ verb: v, word, obj: null, cmd: word });
  }
  const ex = c.world.exits(...c.pos());
  for (const d of c.parser.directions) if (ex[d.id]?.to) out.push({ verb: c.parser.verbs.find((v) => v.id === 'go')!, word: 'go', obj: d.name, cmd: 'go ' + d.name });
  return out;
}

function rank(c: GameContext, words: string[], wantObj: string[] | null): Candidate[] {
  const scored: Candidate[] = [];
  for (const cand of candidates(c)) {
    const vw = cand.verb.words.flatMap((w) => w.split(' '));
    let verbCost = words.length ? Math.min(...vw.map((w) => dist(words[0]!, w))) : 1;
    const rest = wantObj ?? words.slice(1);
    let objCost = cand.obj ? 0.5 : 0.3;
    if (cand.obj && rest.length) {
      const parts = cand.obj.split(/[\s-]+/);
      objCost = Math.min(...rest.map((r) => Math.min(...parts.map((p) => dist(r, p)))));
    } else if (!cand.obj && rest.length) objCost = 1;
    let cost = (wantObj ? 0 : verbCost) + objCost;
    // a lone misspelt direction ("nroth") means walking that way
    if (!wantObj && words.length === 1 && cand.verb.id === 'go' && cand.obj) {
      const d = dist(words[0]!, cand.obj);
      if (d <= 0.5) { verbCost = d; objCost = 0; cost = d; }
    }
    scored.push({ cmd: cand.cmd, cost, verbCost, objCost, obj: !!cand.obj });
  }
  return scored.sort((a, b) => a.cost - b.cost || (a.cmd < b.cmd ? -1 : 1));
}

/** Suggestions after a turn. `after` is null when nothing in the line was understood. */
export function advise(c: GameContext, raw: string, after: { intent: Intent; result: Line[] } | null): Line[] {
  const words = raw.toLowerCase().split(/\s+/).map((w) => w.replace(/[^a-z0-9'-]/g, '')).filter((w) => w && !c.parser.filler.has(w));
  let picks: Candidate[];
  if (!after) {
    // a near-miss of a real verb, or a word that names something here; never a stab in the dark
    picks = rank(c, words, null).filter((p) => (p.verbCost <= 0.5 && p.cost < 1.5) || (p.obj && p.objCost <= 0.3));
  } else {
    const only = after.result.length === 1 ? after.result[0]! : null;
    const miss = only && only.t === 'text' ? /^You (?:see|have) no (.+?)(?: here)?\.$/.exec(only.s) : null;
    if (!miss) return [];
    c.gap('missing', raw);
    const verb = after.intent.verb;
    picks = rank(c, [verb], miss[1]!.split(' ')).filter((p) => p.cmd.split(' ')[0] === c.parser.verbs.find((v) => v.id === verb)?.words[0] && p.cost < 0.75);
  }
  let top = [...new Map(picks.map((p) => [p.cmd, p])).values()].slice(0, 3).map((p) => p.cmd);
  // version 4: the intent model reads looser wording ("grab that rock", "i'm thirsty")
  // (when it is sure, its reading goes first: a near miss of one word says less than a whole sentence)
  if (!after && c.version >= 4) {
    const mp = modelPicks(c, raw);
    const sure = modelSure(c, raw);
    // when it is sure, keep only near misses of the first word, not every command that names a thing here
    if (sure) top = [...new Map(picks.filter((p) => p.verbCost < 0.5).map((p) => [p.cmd, p])).values()].map((p) => p.cmd);
    top = (sure ? [...mp, ...top] : [...top, ...mp]).filter((x, i, a) => a.indexOf(x) === i).slice(0, 3);
  }
  if (!top.length) return [];
  return [{ t: 'suggest', s: 'You could try: ' + list(top).replace(/ and ([^,]*)$/, ' or $1') + '.', opts: top }];
}

/** How sure the model must be of a verb to offer it, and of the best verb to offer anything at all. */
const MODEL_FLOOR = 0.12, MODEL_TOP = 0.3, MODEL_SURE = 0.6;
const modelSure = (c: GameContext, raw: string) => (classify(intentModel(c.registry, c.parser.verbs, c.parser.filler), raw, c.parser.filler)[0]?.p ?? 0) >= MODEL_SURE;
const NEEDS_PERSON = new Set(['talk', 'buy', 'sell', 'wares', 'give', 'train', 'accept', 'quests', 'steal', 'work', 'news']);
const NEEDS_CREATURE = new Set(['attack', 'shoot', 'flee']);
const BARE_TEXT = new Set(['use', 'make', 'vow', 'journal', 'hints', 'pay']);

/**
 * Real commands for what the intent model thinks a line means, filled with
 * what is here. Each one is parsed again, so only commands of the grammar are
 * offered; a verb that could only fail here (talking with nobody about) is not.
 */
export function modelPicks(c: GameContext, raw: string): string[] {
  const filler = c.parser.filler;
  const m = intentModel(c.registry, c.parser.verbs, filler);
  const guesses = classify(m, raw, filler);
  if (!guesses.length || guesses[0]!.p < MODEL_TOP) return [];
  const person = c.actorHere();
  const cands = candidates(c);
  const out: string[] = [];
  for (const g of guesses.filter((x) => x.p >= MODEL_FLOOR).slice(0, 3)) {
    const v = c.parser.verbs.find((x) => x.id === g.verb);
    if (!v || v.meta) continue;
    if (NEEDS_PERSON.has(v.id) && !person) continue;
    if (NEEDS_CREATURE.has(v.id) && !c.creatures.creaturesAt(...c.pos(), c.clock.now()).length) continue;
    const want = targetWords(m, raw, v.id, filler);
    const word = v.words[0]!;
    let cmd: string | null = null;
    if (v.args === 'none') cmd = word;
    else if (v.args === 'direction') {
      const d = cands.find((k) => k.verb.id === 'go' && k.obj && want.some((w) => dist(w, k.obj!) <= 0.34 || w.startsWith(k.obj!)));
      cmd = d?.cmd ?? null;
    } else if (v.args === 'object') {
      const mine = cands.filter((k) => k.verb.id === v.id && k.obj);
      const scored = mine.map((k) => ({ k, d: want.length ? Math.min(...want.map((w) => Math.min(...k.obj!.split(/[\s-]+/).map((p) => dist(w, p))))) : 1 }));
      const best = scored.sort((a, b) => a.d - b.d)[0];
      cmd = best && (best.d <= 0.34 || mine.length === 1) ? best.k.cmd : null;
    } else if (v.args === 'topic') {
      const topic = want.filter((w) => !person || !person.name.toLowerCase().split(' ').includes(w)).pop();
      cmd = person && topic ? 'ask ' + person.name.split(' ')[0]!.toLowerCase() + ' about ' + topic : null;
    } else {
      // free text: a thing named here, a creature to fight, a place to find, or the verb alone where it says what it can do
      const thing = c.scope().map((s) => s.o.noun).find((n) => want.some((w) => n.split(/[\s-]+/).some((p) => dist(w, p) <= 0.2)));
      const beast = NEEDS_CREATURE.has(v.id) ? c.creatures.creaturesAt(...c.pos(), c.clock.now())[0] : null;
      if (thing && v.id !== 'locate') cmd = word + ' the ' + thing;
      else if (beast) cmd = word + ' the ' + beast.def.word;
      else if (v.id === 'locate' && want.length) cmd = 'where is ' + want[want.length - 1];
      else if (BARE_TEXT.has(v.id) || NEEDS_PERSON.has(v.id)) cmd = word;
    }
    if (!cmd) continue;
    // forced into the grammar: the command must parse back to the same verb
    const back = c.parser.parseOne(cmd);
    if (!back || 'error' in back || back.verb !== v.id) continue;
    if (!out.includes(cmd)) out.push(cmd);
  }
  return out;
}
