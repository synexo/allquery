/**
 * Making things and taking vows (stage 3).
 *
 * Recipes (packs/recipes) are rules over tags: an input is anything that
 * carries the input's tags, a tool is carried and kept, a place is a tag on
 * something here (a fire, a forge). A recipe is known once you have made it or
 * been taught it; `recipes` also lists anything you could make right now, so
 * finding the parts is how you find the recipe.
 *
 * Made things are spawned from the 'craft' faucet with ids built from the
 * maker and their count, so replaying a save makes the same things.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { RecipeDef, VowDef } from '../engine/types.js';
import type { Thing } from '../engine/world.js';
import { ensureLife, journalAdd, vowed } from '../engine/life.js';
import { check, practise, skillLevel } from '../engine/body.js';
import { QUALITY_V, qualityOf } from '../engine/quality.js';
import { list } from '../engine/text.js';
import { v3 } from './survival.js';
import { spare } from '../engine/next.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const an = (w: string) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;

interface Plan { R: RecipeDef; inputs: Thing[]; missing: string[] }

/**
 * Version 5 making (alchemy, building): each hook may take a `make` first and
 * returns null when the words aren't its business; `recipes` adds each hook's
 * lines. The words are the player's, filler dropped.
 */
export const makeHooks: { make: (c: GameContext, i: Intent, words: string[]) => Line[] | null; recipes?: (c: GameContext) => Line[] }[] = [];

const MASS = new Set(['wood', 'metal', 'stone', 'cloth', 'meat', 'fungus', 'hide', 'bone', 'glass', 'leather', 'scrap']);
const QUALITIES = new Set(['small', 'large', 'raw', 'sharp', 'heavy', 'light', 'dry', 'wet', 'hot', 'cold', 'flammable', 'burning']);

/** Tags as words a player can act on: ['sharp', 'stone'] is "a sharp stone", ['sharp'] is "something sharp". */
function wanted(tags: readonly string[]): string {
  const adj = tags.filter((t) => QUALITIES.has(t)), noun = tags.filter((t) => !QUALITIES.has(t));
  if (!noun.length) return 'something ' + adj.join(' and ');
  if (MASS.has(noun[noun.length - 1]!)) return adj.length ? an(adj.join(' ')) + ' piece of ' + noun.join(' ') : 'some ' + noun.join(' ');
  return an([...adj, ...noun].join(' '));
}

const NUMBER = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
function wantedMany(tags: readonly string[], n: number): string {
  const adj = tags.filter((t) => QUALITIES.has(t)), noun = tags.filter((t) => !QUALITIES.has(t));
  const num = NUMBER[n] ?? String(n);
  if (!noun.length) return num + ' things that are ' + adj.join(' and ');
  if (MASS.has(noun[noun.length - 1]!)) return num + ' ' + (adj.length ? adj.join(' ') + ' ' : '') + 'pieces of ' + noun.join(' ');
  return num + ' ' + [...adj, ...noun].join(' ') + 's';
}

/** What a recipe would use from what you carry, and what it still lacks. */
/** Version 48 (#163): making never uses up a thing a job waits for (`spare`, as eating and selling do). */
export const SPARE_MAKE_V = 48;
export function plan(c: GameContext, R: RecipeDef): Plan {
  const inv = c.inventory().filter((o) => c.player.equipped?.wield !== o.id && !(c.player.equipped?.worn ?? []).includes(o.id) && (c.version < SPARE_MAKE_V || spare(c, o)));
  const used = new Set<string>();
  const inputs: Thing[] = [];
  const missing: string[] = [];
  const lacking = new Map<string, { tags: readonly string[]; n: number }>();
  for (const inp of R.inputs) {
    for (let n = 0; n < (inp.count ?? 1); n++) {
      const o = inv.find((t) => !used.has(t.id) && inp.tags.every((g) => t.tags.includes(g)));
      if (o) { used.add(o.id); inputs.push(o); }
      else { const k = inp.tags.join(','), e = lacking.get(k); if (e) e.n++; else lacking.set(k, { tags: inp.tags, n: 1 }); }
    }
  }
  for (const { tags, n } of lacking.values()) missing.push(n === 1 ? wanted(tags) : wantedMany(tags, n));
  const all = c.inventory();
  for (const t of R.tool ?? []) if (!all.some((o) => o.tags.includes(t))) missing.push(wanted([t]) + ' to work with');
  if (R.place?.length) {
    const here = [...c.roomThings(c.key()), ...all];
    for (const p of R.place) if (!here.some((o) => o.tags.includes(p))) missing.push(p === 'fire' ? 'a fire' : p === 'tech' ? 'a workbench or machine nearby' : 'something ' + p + ' nearby');
  }
  return { R, inputs, missing };
}

const known = (c: GameContext, R: RecipeDef) => (c.player.recipes ?? []).includes(R.id);

function recipes(c: GameContext): Line[] {
  if (!v3(c)) return say('You know no recipes yet.');
  const all = c.registry.at<RecipeDef>('recipes', c.version);
  const ready = all.filter((R) => !plan(c, R).missing.length);
  const kn = all.filter((R) => known(c, R) && !ready.includes(R));
  const out: Line[] = [];
  if (ready.length) out.push({ t: 'text', s: 'With what you have here, you could make ' + list(ready.map((R) => an(R.makes))) + '.' });
  if (kn.length) out.push({ t: 'dim', s: 'You also know how to make ' + list(kn.map((R) => an(R.makes))) + ', given the parts.' });
  if (c.version >= 5) for (const h of makeHooks) out.push(...(h.recipes?.(c) ?? []));
  if (!out.length) out.push({ t: 'text', s: 'Nothing comes to mind from what you carry. Gather things and look again.' });
  return out;
}

function make(c: GameContext, i: Intent): Line[] {
  if (!v3(c)) return say('You fiddle with what you have, but nothing comes of it.');
  ensureLife(c);
  const want = i.text.toLowerCase().split(/\s+/).filter((w) => w && !c.parser.filler.has(w) && w !== 'a' && w !== 'an' && w !== 'some');
  if (c.version >= 5) for (const h of makeHooks) { const r = h.make(c, i, want); if (r) return r; }
  if (!want.length) return recipes(c);
  const all = c.registry.at<RecipeDef>('recipes', c.version);
  const fits = all.filter((R) => want.every((w) => R.makes.split(' ').some((p) => p.startsWith(w)) || R.id.split('-').some((p) => p.startsWith(w))));
  if (!fits.length) return say('You don\'t know how to make ' + an(want.join(' ')) + '.');
  const plans = fits.map((R) => plan(c, R)).sort((a, b) => a.missing.length - b.missing.length);
  const p = plans[0]!;
  if (p.missing.length) return say('To make ' + an(p.R.makes) + ' you still need ' + list(p.missing) + '.');
  const need = p.R.skill ?? 0;
  const lvl = skillLevel(c.registry, c.player, 'craft');
  if (need > lvl) {
    const r = check(c.world.S, c.player.id, 'craft:' + p.R.id, c.player.turn, lvl, need + 4);
    practise(c.registry, c.player, 'craft');
    if (!r.ok) return say('You try, but it comes apart in your hands. You keep the parts.');
  }
  for (const o of p.inputs) if (!c.transfer(o.id, c.invKey, 'used')) return say('Something you meant to use is gone.');
  const n = (c.player.tally?.made ?? 0) + 1;
  (c.player.tally ??= {}).made = n;
  const id = 'made:' + c.player.id + ':' + n;
  c.record({ op: 'spawn', id, kind: p.R.makes, at: c.key(), v: c.version, source: 'craft' });
  const K = c.world.kindDef(p.R.makes);
  if (K.portable) c.transfer(id, c.key(), c.invKey);
  c.player.last = id;
  const out: Line[] = [{ t: 'text', s: p.R.text }];
  // version 35: how well it came out (engine/quality.ts), from skill before this practice
  if (c.version >= QUALITY_V) {
    const q = qualityOf(c.world.S, id, skillLevel(c.registry, c.player, 'craft'));
    c.record({ op: 'set', id, prop: 'quality', value: q });
    if (q !== 1) out.push({ t: q === 3 ? 'event' : 'dim', s: q === 3 ? 'It is a masterwork: the best thing you have ever made.' : q === 2 ? 'It came out fine work.' : 'It came out rough, but it will do.' });
    // (version 51, #304: a made thing of the best quality is a fine piece of craft, not the named masterwork of artistry,
    // which comes only from a work composed in a square; round 28 reached it with a bandage)
    if (q === 3) out.push(...journalAdd(c, c.version >= CRAFT_MW_V ? 'craft' : 'masterwork', 'Made a masterwork ' + p.R.makes.replace(/-/g, ' ') + '.'));
  }
  const rose = practise(c.registry, c.player, 'craft');
  if (!known(c, p.R)) {
    (c.player.recipes ??= []).push(p.R.id);
    out.push({ t: 'dim', s: 'You will remember how to make ' + an(p.R.makes) + '.' });
    // version 5: a recipe found by trying goes in the journal with what it takes
    if (c.version >= 5) out.push(...journalAdd(c, 'recipe', 'Found how to make ' + an(p.R.makes) + ' from ' + list(p.inputs.map((o) => an(o.name))) + '.'));
  }
  if (rose) out.push({ t: 'dim', s: 'Your hands are getting surer.' });
  out.push(...journalAdd(c, 'craft', 'Made ' + an(p.R.makes) + '.'));
  return out;
}

function vow(c: GameContext, i: Intent): Line[] {
  if (!v3(c)) return say('You make a quiet promise to yourself.');
  ensureLife(c);
  const all = c.registry.all<VowDef>('vows');
  const w = i.text.toLowerCase().replace(/\b(a|an|the|of|vow|oath)\b/g, ' ').trim();
  if (!w) return [{ t: 'text', s: 'You could swear ' + list(all.map((v) => an(v.word) + '\'s vow')) + '. A vow lasts for this life.' }, ...all.map((v) => ({ t: 'dim' as const, s: v.word + ': ' + v.text }))];
  const V = all.find((v) => v.id === w || v.word === w || v.word.startsWith(w));
  if (!V) return say('There is no such vow. Type vow to hear the vows you could take.');
  const mine = (c.player.vows ??= []);
  if (mine.includes(V.id)) return say('You have already sworn that vow.');
  // a vow can't contradict what you've already done today: a pacifist who is mid-fight can't swear
  if (V.forbids.includes('attack') && c.creatures.creaturesAt(...c.pos(), c.clock.now()).some((k) => c.store.prop(k.id, 'angry') === c.player.id)) return say('Not while you are fighting.');
  mine.push(V.id);
  const out: Line[] = [{ t: 'text', s: 'You swear the ' + V.word + '\'s vow. ' + V.text }];
  out.push(...journalAdd(c, 'vow', 'Swore the ' + V.word + '\'s vow.'));
  return out;
}

export const craftSystem: System = {
  id: 'craft',
  description: 'Recipes over tags, making things, and vows (stage 3).',
  actions: { make, recipes: (c) => recipes(c), vow },
};

export { vowed };

/** Version 51 (#304): a crafted thing of the best quality is journalled as craft, never as artistry's masterwork. */
export const CRAFT_MW_V = 51;
