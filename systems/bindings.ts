/**
 * Summons and constructs (stage 6, version 6 games).
 *
 * A binding (packs/bindings) is a creature made by a rule and bound to the
 * player who made it, travelling as a companion of kind `bound`: it never eats
 * and never loses heart, and it fights beside you like any companion.
 *
 * - `summon <binding>` calls a summoned one with power from a source (mana,
 *   faith, psi), which must work where you stand. It lasts `days` world days and
 *   then fades.
 * - `animate <binding>` makes a construct from materials you carry, which go into
 *   it (`construct:<id>`). It runs `days` world days, and `recharge` winds it up
 *   again where a machine network has power (systems/machines.ts). When it runs
 *   down, or you dismiss it, it falls apart where it stands and its materials are
 *   left there, so nothing is made from nothing and nothing is lost.
 *
 * Bound ones count against your companions (MAX_COMPANIONS). They are drawn into
 * the picture as a `bound` mark. Nothing about them touches any other creature,
 * and they remember nothing of anyone (the actor rules in CLAUDE.md).
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Companion } from '../engine/body.js';
import type { Entry } from '../engine/packs.js';
import type { Thing } from '../engine/world.js';
import type { Art4 } from '../engine/art/scene.js';
import { realMsFor } from '../engine/clock.js';
import { recordDeed } from '../engine/rumours.js';
import { journalAdd } from '../engine/life.js';
import { list } from '../engine/text.js';
import { available, spend } from '../engine/powerplay.js';
import { MAX_COMPANIONS, partHooks } from './bonds.js';
import { poweredHere } from './machines.js';

export const BINDINGS_V = 6;

export interface BindingDef extends Entry {
  word: string;
  how: 'summon' | 'animate';
  /** For a summoning: the power source and how much of it. */
  power?: string; cost?: number;
  /** For a construct: the materials (a tag or material, and how many). */
  needs?: { tag: string; n: number }[];
  attack: number;
  /** World days it lasts (a summoning) or runs before it needs winding up (a construct). */
  days: number;
  line: string;
  fade: string;
}

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const on = (c: GameContext) => c.version >= BINDINGS_V;
const DAY = () => realMsFor(24 * 60);
const defs = (c: GameContext, how: BindingDef['how']) => c.registry.all<BindingDef>('bindings').filter((B) => B.how === how && (B.since ?? 0) <= c.version);
const fits = (o: Thing, tag: string) => o.material === tag || o.tags.includes(tag);

function choose(c: GameContext, i: Intent, how: BindingDef['how']): BindingDef | null {
  const words = i.object.filter((w) => !['a', 'an', 'the', 'up'].includes(w));
  const all = defs(c, how);
  if (!words.length) return all.length === 1 ? all[0]! : null;
  return all.find((B) => words.every((w) => B.word.split(/[\s-]+/).some((p) => p.startsWith(w)) || B.id.startsWith(w))) ?? null;
}

function bind(c: GameContext, B: BindingDef): Companion {
  const p = c.player, n = (p.bound ?? 0) + 1, id = 'bound:' + p.id + ':' + n, now = c.clock.now();
  p.bound = n;
  c.record({ op: 'set', id, prop: 'bound', value: p.id });
  const m: Companion = { id, kind: 'bound', def: B.id, name: B.word, since: now, fed: now, loyalty: 10, attack: B.attack, line: B.line, until: now + B.days * DAY() };
  (p.companions ??= []).push(m);
  p.turn += 1;
  return m;
}

function summon(c: GameContext, i: Intent): Line[] {
  if (!on(c)) return say('Nothing answers.');
  const B = choose(c, i, 'summon');
  if (!B) return say('Summon what? You could call ' + list(defs(c, 'summon').map((d) => 'a ' + d.word)) + '.');
  if ((c.player.companions?.length ?? 0) >= MAX_COMPANIONS) return say('You have as many companions as you can hold to you.');
  const [x, y] = c.pos();
  const fail = c.world.powers.sourceFails(B.power!, x, y);
  if (fail) return say(fail);
  if (available(c, B.power!) < (B.cost ?? 0)) return say('You haven\'t the ' + B.power + ' to call ' + 'a ' + B.word + '. It takes ' + B.cost + '.');
  spend(c, B.power!, B.cost ?? 0);
  bind(c, B);
  recordDeed(c, 'summon', 'a ' + B.word);
  return [{ t: 'event', s: B.line }, { t: 'dim', s: 'It will stay about ' + B.days + ' day' + (B.days > 1 ? 's' : '') + ', then fade.' }, ...journalAdd(c, 'bond', 'Summoned a ' + B.word + '.')];
}

function animate(c: GameContext, i: Intent): Line[] {
  if (!on(c)) return say('Nothing here will move.');
  const B = choose(c, i, 'animate');
  if (!B) return say('Animate what? You could make ' + list(defs(c, 'animate').map((d) => 'a ' + d.word)) + '.');
  if ((c.player.companions?.length ?? 0) >= MAX_COMPANIONS) return say('You have as many companions as you can keep.');
  const inv = c.inventory(), used = new Set<string>(), parts: Thing[] = [];
  for (const need of B.needs ?? []) {
    const got = inv.filter((o) => !used.has(o.id) && fits(o, need.tag)).slice(0, need.n);
    if (got.length < need.n) return say('A ' + B.word + ' takes ' + list((B.needs ?? []).map((n) => n.n + (n.n > 1 ? ' pieces' : ' piece') + ' of ' + n.tag)) + '. You haven\'t enough ' + need.tag + '.');
    for (const o of got) { used.add(o.id); parts.push(o); }
  }
  const m = bind(c, B);
  for (const o of parts) c.transfer(o.id, c.invKey, 'construct:' + m.id);
  recordDeed(c, 'animate', 'a ' + B.word);
  return [{ t: 'event', s: B.line }, { t: 'dim', s: 'It will run about ' + B.days + ' days. Recharge it where machines have power.' }, ...journalAdd(c, 'bond', 'Made a ' + B.word + ' from ' + list(parts.map((o) => o.name)) + '.')];
}

function recharge(c: GameContext, i: Intent): Line[] {
  if (!on(c)) return say('There is nothing to recharge.');
  const mine = (c.player.companions ?? []).filter((m) => m.kind === 'bound' && c.registry.get<BindingDef>('bindings', m.def)?.how === 'animate');
  if (!mine.length) return say('You have no construct to recharge.');
  const words = i.object.filter((w) => !['my', 'the', 'up'].includes(w));
  const m = words.length ? mine.find((x) => words.some((w) => x.name.split(/\s+/).some((p) => p.startsWith(w)))) : mine[0];
  if (!m) return say('You have no construct by that name.');
  if (!poweredHere(c)) return say('There is no power here. Bring your ' + m.name + ' where a machine network is running.');
  const B = c.registry.require<BindingDef>('bindings', m.def);
  m.until = c.clock.now() + B.days * DAY();
  c.player.turn += 1;
  return say('You set your ' + m.name + ' against the humming machines. It drinks the power, and stands straighter.');
}

/** A construct parts: it falls apart where you stand, and what it was made of is left there. */
partHooks.push((c, m) => {
  if (m.kind !== 'bound') return;
  for (const id of c.store.movedInto('construct:' + m.id)) c.transfer(id, 'construct:' + m.id, c.key());
});

/** Each turn: summonings fade, constructs run down. */
function tick(c: GameContext): Line[] {
  if (!on(c) || !c.player.companions?.length) return [];
  const now = c.clock.now(), out: Line[] = [];
  for (const m of [...c.player.companions]) {
    if (m.kind !== 'bound' || !m.until || now < m.until) continue;
    const B = c.registry.get<BindingDef>('bindings', m.def);
    c.player.companions = c.player.companions.filter((x) => x !== m);
    c.record({ op: 'set', id: m.id, prop: 'bound', value: null });
    for (const h of partHooks) h(c, m, 'left');
    out.push({ t: 'event', s: B?.fade ?? 'Your ' + m.name + ' is gone.' });
  }
  return out;
}

function picture(c: GameContext, art: Art4): void {
  if (on(c) && (c.player.companions ?? []).some((m) => m.kind === 'bound') && !art.marks.includes('bound')) art.marks.push('bound');
}

export const bindingsSystem: System = {
  id: 'bindings',
  description: 'Summons and constructs: creatures made by a rule and bound to you (stage 6).',
  actions: { summon, animate, recharge },
  tick,
  picture,
};
