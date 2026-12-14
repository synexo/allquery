/**
 * Production chains (stage 6): what a town makes and needs, wrecking a link,
 * and mending it. The rules are in engine/production.ts; this system holds the
 * verbs and the price hook.
 *
 * Verbs: goods (what this town makes, and how each producer stands), sabotage
 * <producer>, and repair <producer> (through the building system's repair hook).
 * Kill switch: ALLQUERY_DISABLE=goods,sabotage.
 * Secret facts: none.
 */
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Line, System } from '../engine/systems.js';
import type { KindDef } from '../engine/types.js';
import { BREAKS, goodsScarcity, production, PRODUCTION_V, REPAIR_DAYS, type GoodDef, type Producer } from '../engine/production.js';
import { priceHooks } from '../engine/economy.js';
import { worldDay } from '../engine/calendar.js';
import { recordDeed } from '../engine/rumours.js';
import { repairHooks } from './building.js';
import { list } from '../engine/text.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const v6 = (c: GameContext) => c.version >= PRODUCTION_V;
const today = (c: GameContext) => worldDay(c.clock.now());
const days = (n: number) => (n === 1 ? 'a day' : n + ' days');

/** The settlement the player stands in, with its producers, if it is a version 6 settlement. */
export function townHere(c: GameContext): { rx: number; ry: number; name: string; producers: Producer[] } | null {
  const [x, y, z] = c.pos();
  if (z !== 0) return null;
  const rm = c.world.room(x, y, z);
  if (!rm.settlement) return null;
  const [rx, ry] = c.world.regionCoords(x, y);
  const ps = production(c).producersOf(rx, ry);
  return ps.length ? { rx, ry, name: rm.settlement.name, producers: ps } : null;
}

/** How one producer stands today, in words. */
export function standing(c: GameContext, p: Producer): string {
  const P = production(c), d = today(c);
  const b = P.broken(p, d);
  if (b) return 'The ' + p.name + ' lies wrecked; ' + (b.until - d <= 1 ? 'it should be mended by tomorrow.' : 'the locals reckon ' + days(b.until - d) + ' to mend it.');
  if (!P.working(p, d)) {
    const short = p.def.needs.filter((g) => P.supply(p.rx, p.ry, g, d - 1) === 0).map((g) => c.registry.get<GoodDef>('goods', g)?.word ?? g);
    return 'The ' + p.name + ' stands idle: ' + (short.length ? 'there has been no ' + list(short) + ' for days.' : 'its stores have run dry.');
  }
  const G = c.registry.get<GoodDef>('goods', p.def.makes);
  return 'The ' + p.name + ' is at work' + (G ? ', making ' + G.word : '') + '.';
}

function goods(c: GameContext): Line[] {
  if (!v6(c)) return say('You see what any town has: a little of everything.');
  const t = townHere(c);
  if (!t) return say('There is no town here to trade with. Ask what a place makes when you are in it.');
  const P = production(c), d = today(c);
  const out: Line[] = [{ t: 'title', s: 'What ' + t.name + ' makes' }];
  for (const p of t.producers) out.push({ t: 'text', s: standing(c, p) });
  const needs = [...new Set(t.producers.flatMap((p) => p.def.needs))];
  const short = needs.filter((g) => P.supply(t.rx, t.ry, g, d) <= 1).map((g) => c.registry.get<GoodDef>('goods', g)?.word ?? g);
  const from = needs.filter((g) => !t.producers.some((p) => p.def.makes === g)).map((g) => c.registry.get<GoodDef>('goods', g)?.word ?? g);
  if (from.length) out.push({ t: 'dim', s: cap(list(from)) + (from.length > 1 ? ' come' : ' comes') + ' in from towns nearby.' });
  if (short.length) out.push({ t: 'dim', s: 'Short just now: ' + list(short) + '. It costs more here.' });
  return out;
}

function findProducer(c: GameContext, words: string[], t: NonNullable<ReturnType<typeof townHere>>): Producer | null {
  const ws = words.filter((w) => !['the', 'a', 'an', 'town', 'towns', "town's"].includes(w));
  if (!ws.length) return null;
  return t.producers.find((p) => ws.every((w) => p.name.includes(w) || p.def.id.includes(w))) ?? t.producers.find((p) => ws.some((w) => p.name.split(' ').includes(w) || p.def.id === w)) ?? null;
}

function sabotage(c: GameContext, i: Intent): Line[] {
  if (!v6(c)) return say('There is nothing here worth wrecking.');
  const t = townHere(c);
  if (!t) return say('There is nothing here to wreck. Producers stand in towns.');
  const p = findProducer(c, i.object, t);
  if (!p) return say(i.object.length ? 'There is no ' + i.object.join(' ') + ' here. ' + cap(t.name) + ' has ' + list(t.producers.map((q) => 'the ' + q.name)) + '.' : 'Wreck what? ' + cap(t.name) + ' has ' + list(t.producers.map((q) => 'the ' + q.name)) + '.');
  const P = production(c), d = today(c);
  if (P.broken(p, d)) return say('The ' + p.name + ' is already wrecked.');
  const n = c.store.propsOf(p.id).filter(([k]) => k.startsWith('broke:')).length;
  c.record({ op: 'set', id: p.id, prop: 'broke:' + n, value: d });
  c.record({ op: 'set', id: BREAKS, prop: p.id + ':' + n, value: d });
  recordDeed(c, 'sabotage', 'the ' + p.name + ' of ' + t.name);
  return [{ t: 'event', s: 'You wreck the ' + p.name + '. Work stops there, and somebody shouts.' },
    { t: 'dim', s: 'The locals will have it mended in ' + days(REPAIR_DAYS) + ' unless someone repairs it sooner. Whoever relied on it will look elsewhere.' }];
}

/** repair the smithy: mend a wrecked producer with a tool. */
function repairProducer(c: GameContext, i: Intent): Line[] | null {
  if (!v6(c)) return null;
  const t = townHere(c);
  if (!t) return null;
  const p = findProducer(c, i.object, t);
  if (!p) return null;
  const P = production(c), d = today(c);
  const b = P.broken(p, d);
  if (!b) return say('The ' + p.name + ' is in working order.');
  if (!c.inventory().some((o) => o.tags.includes('tool'))) return say('You would need a tool to mend the ' + p.name + '.');
  const n = c.store.propsOf(p.id).filter(([k]) => k.startsWith('broke:')).length - 1;
  c.record({ op: 'set', id: p.id, prop: 'mended:' + n, value: d });
  recordDeed(c, 'mend', 'the ' + p.name + ' of ' + t.name);
  return [{ t: 'event', s: 'You set the ' + p.name + ' working again. The people of ' + t.name + ' are glad of it.' }];
}

/** Prices: a good that is short here costs more; one made here costs less. */
function priceHook(c: GameContext, K: KindDef): number {
  const t = townHere(c);
  if (!t) return 1;
  const P = production(c), d = today(c);
  let m = 1;
  for (const G of c.registry.all<GoodDef>('goods')) {
    if (!(K.tags ?? []).some((x) => G.tags.includes(x))) continue;
    const made = t.producers.some((p) => p.def.makes === G.id && P.working(p, d));
    const needed = made || t.producers.some((p) => p.def.needs.includes(G.id));
    if (!needed) continue;
    m = Math.max(m === 1 ? 0 : m, goodsScarcity(made, P.supply(t.rx, t.ry, G.id, d)));
  }
  return m || 1;
}

priceHooks.push(priceHook);
repairHooks.push(repairProducer);

export const productionSystem: System = {
  id: 'production',
  description: 'Production chains: what towns make and need, wrecking a link and mending it (stage 6).',
  actions: { goods: (c) => goods(c), sabotage },
};
