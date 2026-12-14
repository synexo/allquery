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
                : verb === 'wear' ? where === 'inv' && (!!c.world.kindDef(o.kind).armour || o.tags.some((t) => ['warm', 'waterproof', 'rad-proof', 'masked', 'warded'].includes(t)))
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
  const top = [...new Map(picks.map((p) => [p.cmd, p])).values()].slice(0, 3).map((p) => p.cmd);
  if (!top.length) return [];
  return [{ t: 'suggest', s: 'You could try: ' + list(top).replace(/ and ([^,]*)$/, ' or $1') + '.', opts: top }];
}
