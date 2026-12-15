/**
 * Action rules: verbs written as rules over tags (packs/actions).
 *
 * This system claims every verb that has a rule, so a pack adds a verb with no
 * code: words in packs/grammar, rules in packs/actions. The first rule whose
 * tags match the target applies. Results are ordinary deltas: a `set` for a new
 * state, a move to a sink plus a `spawn` (faucet 'action:<rule>') for a thing
 * that becomes something else, so conservation holds and nothing duplicates.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext, ScopeItem } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { ActionDef, BiomeDef } from '../engine/types.js';
import type { Thing } from '../engine/world.js';
import { fill } from '../engine/text.js';
import { powerHooks } from '../engine/powers.js';

const say = (s: string): Line[] => [{ t: 'text', s }];
const placeOf = (c: GameContext, s: ScopeItem) => (s.where === 'in' ? s.parent!.id : s.where === 'inv' ? c.invKey : c.key());

/** Tags of the room itself: its biome, its site's water, and every thing in it. */
function roomTags(c: GameContext): Set<string> {
  const [x, y, z] = c.pos(), rm = c.world.room(x, y, z);
  const tags = new Set<string>(c.world.biomeDef(rm.biome).tags ?? []);
  if (c.world.biomeDef(rm.biome).water || (rm.site && rm.site.water && z === 0)) tags.add('water-source');
  for (const o of c.roomThings(c.key())) for (const t of o.tags) tags.add(t);
  return tags;
}

/** Something within reach (carried or here) with one of these tags, other than the target. */
function toolFor(c: GameContext, tags: string[], target: Thing): Thing | null {
  for (const s of c.scope()) if (s.o.id !== target.id && tags.some((t) => s.o.tags.includes(t))) return s.o;
  return null;
}

export const matches = (r: ActionDef, o: Thing) => r.needs.every((t) => o.tags.includes(t)) && !(r.not ?? []).some((t) => o.tags.includes(t));

/** Apply the rule for a verb to a thing in scope. Exported for tests and the sim. */
/** `given` names a tool that is not a thing (a spell): it stands in for the tool the rule needs. */
export function applyRule(c: GameContext, verb: string, s: ScopeItem, given?: string): Line[] {
  const o = s.o;
  c.player.last = o.id;
  // rules came with things as tags (version 2); a later pack's rules change play only in games at its version
  const rules = c.registry.all<ActionDef>('actions').filter((r) => r.verb === verb && (r.since <= 2 || r.since <= c.version));
  const rule = rules.find((r) => matches(r, o));
  if (!rule) return say('You can\'t ' + verb + ' the ' + o.name + '.');
  let tool: Thing | null = null;
  if (rule.tool && !given) {
    tool = toolFor(c, rule.tool, o);
    if (!tool) return say(rule.noTool ?? 'You have nothing to ' + verb + ' it with.');
  }
  if (rule.place && !rule.place.some((t) => roomTags(c).has(t))) {
    // version 32: a rule that needs water here says how to find some
    if (c.version >= 32 && rule.place.includes('water')) return [{ t: 'text', s: rule.noPlace ?? 'You can\'t do that here.' }, { t: 'suggest', s: c.world.phrases('way.water')[0]!, opts: ['where is water'] }];
    return say(rule.noPlace ?? 'You can\'t do that here.');
  }
  c.q('rule(' + rule.id + ' on ' + o.id + ')');
  const where = placeOf(c, s);
  const made: string[] = [];
  const spawnHere = (kind: string, n: number) => {
    const id = 'act:' + o.id + ':' + rule.id + ':' + n;
    if (c.store.spawn(id)) return;
    c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'action:' + rule.id });
    made.push(id);
    return id;
  };
  if (rule.effect.becomes) {
    if (!c.transfer(o.id, where, 'gone:' + rule.id)) return say('The ' + o.name + ' is gone.');
    const id = spawnHere(rule.effect.becomes, 0);
    if (id && where === c.invKey) c.transfer(id, c.key(), c.invKey);
  } else if (rule.effect.state) {
    c.record({ op: 'set', id: o.id, prop: 'state', value: rule.effect.state });
  }
  (rule.effect.yields ?? []).forEach((k, i) => spawnHere(k, i + 1));
  c.q('delta.write(' + rule.id + ': ' + o.id + (made.length ? ' → ' + made.join(', ') : '') + ')');
  return say(fill(rule.text, { name: o.name, tool: tool?.name ?? given ?? '' }));
}

function handle(c: GameContext, i: Intent): Line[] {
  // version 5: `hack` is a word of `cut`; a machine or a networked thing is hacked, not cut
  if (c.version >= 5 && /^hack/i.test(i.raw)) { const h = powerHooks.hack?.(c, i); if (h) return h; }
  if (!i.object.length) return say(i.raw.split(' ')[0]!.replace(/^./, (m) => m.toUpperCase()) + ' what?');
  const r = c.resolve(i.object, c.scope());
  if ('err' in r) return say(r.err);
  return applyRule(c, i.verb, r.list[0]!);
}

export const actionsSystem: System = {
  id: 'actions',
  description: 'Verbs as rules over tags: burn, cut, break, light, douse, fill, empty, and any verb a pack adds a rule for.',
  claims: (verb, reg) => reg.all<ActionDef>('actions').some((r) => r.verb === verb),
  rules: handle,
};

export type { BiomeDef };
