/**
 * Freight (generator v13): a player can be a link in the production chains (engine/production.ts).
 *
 * In a town whose own producer makes a good and is working today, `load <good>` buys a crate of it (packs/freight
 * prices it, a little under its worth where it is made; the coin goes to `sink:freight`). The crate is a thing in
 * the pack (`freight:<pid>:<n>`, spawned from `faucet:freight`). On foot a player carries one crate; riding, the
 * transport's hold (packs/holds) says how many.
 *
 * In a town that needs the good and doesn't make it, `unload <good>` sells the crate to the town (`faucet:freight`
 * pays, by the good's scarcity there before the crate came: none at all pays most) and the crate is used up. The
 * delivery is a `got:<good>:<day>` count on `freight:<settlement>`, and through `supplyHooks` it counts as a working
 * source of the good there for the stores' buffer: prices fall and idle makers start again. A town takes at most
 * TAKES crates of a good a day, so hauling between two towns can't mint coin without end.
 *
 * Verbs: freight, load, unload. Kill switch: ALLQUERY_DISABLE=freight,load,unload.
 * Secret facts: none (what a town makes and lacks is plain to see).
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Entry } from '../engine/packs.js';
import type { Thing } from '../engine/world.js';
import { BUFFER_DAYS, goodsScarcity, production, supplyHooks, type GoodDef } from '../engine/production.js';
import { localCurrency, money, pay, playerAccount } from '../engine/economy.js';
import { worldDay } from '../engine/calendar.js';
import { journalAdd } from '../engine/life.js';
import { recordDeed } from '../engine/rumours.js';
import { list } from '../engine/text.js';
import { riding } from './transport.js';
import { townHere } from './production.js';
import { sellHooks } from './town.js';
import { merchantBuy, MERCHANT_V } from './society.js';
import { earnHooks, poolHooks, walkable, type Offer } from '../engine/next.js';
import { worthIn } from '../engine/economy.js';

export const FREIGHT_V = 13;
/** Crates of one good a town takes in a day. */
export const TAKES = 2;
/** Crates a player carries on foot. */
export const ON_FOOT = 1;
/** What a crate costs where it is made, as a share of its price. */
export const AT_SOURCE = 0.9;

export interface FreightDef extends Entry { crate: string; price: number }
export interface HoldDef extends Entry { crates: number }

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const on = (c: GameContext) => c.version >= FREIGHT_V;
const today = (c: GameContext) => worldDay(c.clock.now());
const freightDefs = (c: GameContext) => c.registry.all<FreightDef>('freight');
const goodWord = (c: GameContext, g: string) => c.registry.get<GoodDef>('goods', g)?.word ?? g;
const ledger = (set: string) => 'freight:' + set;

/** Crates the player carries, with the freight entry each is a crate of. */
function crates(c: GameContext): { o: Thing; F: FreightDef }[] {
  const by = new Map(freightDefs(c).map((F) => [F.crate, F]));
  return c.inventory().flatMap((o) => { const F = by.get(o.kind); return F ? [{ o, F }] : []; });
}
/** How many crates the player can carry now. */
export function holdOf(c: GameContext): number {
  const r = riding(c);
  const H = r ? c.registry.get<HoldDef>('holds', r.o.kind) : undefined;
  return Math.max(ON_FOOT, H?.crates ?? ON_FOOT);
}

/** Crates of a good a settlement took on a day. */
const taken = (c: GameContext, set: string, good: string, day: number) => (c.store.prop(ledger(set), 'got:' + good + ':' + day) as number | undefined) ?? 0;

/** The good a player's words name, among those listed. */
function named(c: GameContext, words: string, among: FreightDef[]): FreightDef | null {
  const w = words.toLowerCase().replace(/\b(a|an|the|crate|crates|of|some|my)\b/g, ' ').trim();
  if (!w) return null;
  return among.find((F) => F.id === w || goodWord(c, F.id) === w || F.crate === w) ?? among.find((F) => goodWord(c, F.id).includes(w) || w.includes(goodWord(c, F.id)) || w.includes(F.id)) ?? null;
}

/** What the town here makes (working today) and what it needs from elsewhere, as freight. */
function trade(c: GameContext) {
  const t = townHere(c);
  if (!t) return null;
  const P = production(c), d = today(c);
  const defs = freightDefs(c);
  const makes = defs.filter((F) => t.producers.some((p) => p.def.makes === F.id && P.working(p, d)));
  const own = new Set(t.producers.map((p) => p.def.makes));
  const needs = defs.filter((F) => !own.has(F.id) && t.producers.some((p) => p.def.needs.includes(F.id)));
  const set = t.producers[0]!.set;
  const cur = localCurrency(c, c.world.room(...c.pos()).genre);
  /** What the town pays for a crate now: by how short the good is before it arrives. */
  const offer = (F: FreightDef) => Math.max(1, Math.round(F.price * goodsScarcity(false, P.supply(t.rx, t.ry, F.id, d))));
  const cost = (F: FreightDef) => Math.max(1, Math.round(F.price * AT_SOURCE));
  return { t, makes, needs, set, cur, offer, cost, d };
}

/**
 * Version 51 (#432, from #316): wealth as trade. Loading says where the crate would sell and for how much more than it
 * cost; unloading says what it made; a run (a good made here that a known town nearby would pay more for) is one of the
 * other ways on, a crate carried offers the way to the town that pays most for it, and in a town that would take it,
 * unloading is a way to earn. Only towns the player has seen or been told of, within a walk, are named.
 */
export const RUNS_V = 51;
/** The least a run must clear to be offered (in the coin of the town it is loaded in). */
export const RUN_MIN = 3;
const phr = (c: GameContext, id: string, vars: Record<string, string>) => Object.entries(vars).reduce((t, [k, v]) => t.split('{' + k + '}').join(v), c.registry.get<{ id: string; options: string[] } & Entry>('phrases', id)?.options[0] ?? '');
/** Known towns within a walk (not this one) that would pay for a crate of this good today, the best offer first. */
export function buyersOf(c: GameContext, F: FreightDef): { name: string; x: number; y: number; d: number; offer: number; cur: string; id: string }[] {
  const [x, y, z] = c.pos();
  if (z !== 0) return [];
  const here = townHere(c)?.producers[0]?.set, d = today(c), P = production(c), seen = c.player.seen;
  const out: { name: string; x: number; y: number; d: number; offer: number; cur: string; id: string }[] = [];
  for (const e of c.world.places.near(x, y, 1)) {
    if (e.type !== 'settlement' || e.d === 0 || e.d > 40) continue;
    const st = c.world.places.settlementAt(e.x, e.y)?.s;
    if (!st || !(c.player.known?.[e.id] || st.cells.some((k) => seen[k + ',0']))) continue;
    const [rx, ry] = c.world.regionCoords(e.x, e.y), ps = P.producersOf(rx, ry);
    if (!ps.length || ps[0]!.set === here || ps.some((p) => p.def.makes === F.id) || !ps.some((p) => p.def.needs.includes(F.id))) continue;
    if (taken(c, ps[0]!.set, F.id, d) >= TAKES) continue;
    out.push({ name: st.name, x: e.x, y: e.y, d: e.d, id: e.id, offer: Math.max(1, Math.round(F.price * goodsScarcity(false, P.supply(rx, ry, F.id, d)))), cur: localCurrency(c, undefined, e.x, e.y) });
  }
  return out.sort((a, b) => b.offer - a.offer || a.d - b.d);
}
/** The words for where a crate would sell, and how much more than it cost. */
function sellsFor(c: GameContext, F: FreightDef, cost: number, cur: string): string | null {
  const b = buyersOf(c, F)[0];
  if (!b) return null;
  if (b.cur !== cur) return phr(c, 'run.sells', { town: b.name, good: goodWord(c, F.id), offer: money(b.offer, b.cur) });
  return phr(c, b.offer > cost ? 'run.profit' : b.offer === cost ? 'run.even' : 'run.loss', { town: b.name, good: goodWord(c, F.id), offer: money(b.offer, b.cur), more: money(Math.abs(b.offer - cost), cur) });
}

// a run worth making from here is one of the other ways on; a crate carried, the way to the town that pays most for it
poolHooks.push((c): (Offer | null)[] => {
  if (c.version < RUNS_V || c.lightHere() === 'dark') return [];
  const mine = crates(c), out: Offer[] = [];
  const T = trade(c);
  if (T && mine.length < holdOf(c)) {
    const purse = worthIn(c, playerAccount(c.player.id), T.cur);
    const runs = T.makes.map((F) => ({ F, cost: T.cost(F), b: buyersOf(c, F)[0] })).filter((r) => r.b && r.b.cur === T.cur && r.b.offer - r.cost >= RUN_MIN && purse >= r.cost).sort((a, b) => (b.b!.offer - b.cost) - (a.b!.offer - a.cost));
    const r = runs[0];
    if (r) out.push({ cmd: 'load ' + goodWord(c, r.F.id), say: phr(c, 'run.load', { good: goodWord(c, r.F.id), cost: money(r.cost, T.cur), town: r.b!.name, offer: money(r.b!.offer, r.b!.cur) }) + ' You could try: load ' + goodWord(c, r.F.id) + '.' });
  }
  for (const m of mine) {
    if (T && T.needs.some((F) => F.id === m.F.id)) continue;
    const b = buyersOf(c, m.F)[0];
    if (!b || !walkable(c, b)) continue;
    const cmd = 'travel to ' + b.name.toLowerCase();
    out.push({ cmd, about: 'freight', to: b.name, say: phr(c, 'run.go', { town: b.name, good: goodWord(c, m.F.id), offer: money(b.offer, b.cur) }) + ' You could try: ' + cmd + '.' });
    break;
  }
  return out;
});
// in a town that would take a crate carried, unloading it is a way to earn here and now
earnHooks.push((c): Offer | null => {
  if (c.version < RUNS_V) return null;
  const T = trade(c);
  if (!T) return null;
  for (const m of crates(c)) {
    if (!T.needs.some((F) => F.id === m.F.id) || taken(c, T.set, m.F.id, T.d) >= TAKES) continue;
    const cmd = 'unload ' + goodWord(c, m.F.id);
    return { cmd, say: phr(c, 'run.unload', { town: T.t.name, good: goodWord(c, m.F.id), offer: money(T.offer(m.F), T.cur) }) + ' You could try: ' + cmd + '.' };
  }
  return null;
});

function freight(c: GameContext): Line[] {
  if (!on(c)) return say('There is no cargo to be had here.');
  const T = trade(c);
  const mine = crates(c);
  const carrying = mine.length ? 'You carry ' + list(mine.map((m) => 'a crate of ' + goodWord(c, m.F.id))) + ' (room for ' + holdOf(c) + ').' : 'You carry no freight; you have room for ' + holdOf(c) + (holdOf(c) === 1 ? ' crate' : ' crates') + '.';
  if (!T) return [{ t: 'text', s: 'Freight is loaded and unloaded in towns.' }, { t: 'dim', s: carrying }];
  const out: Line[] = [{ t: 'title', s: 'Freight in ' + T.t.name }];
  out.push({ t: 'text', s: T.makes.length ? 'To load here: ' + list(T.makes.map((F) => goodWord(c, F.id) + ' at ' + money(T.cost(F), T.cur) + ' a crate')) + '.' : 'Nothing is made here to load just now.' });
  const open = T.needs.filter((F) => taken(c, T.set, F.id, T.d) < TAKES);
  out.push({ t: 'text', s: open.length ? 'The town would pay for ' + list(open.map((F) => goodWord(c, F.id) + ' (' + money(T.offer(F), T.cur) + ')')) + '.' : T.needs.length ? 'The town has had all the freight it wants today.' : 'The town needs nothing it doesn\'t make.' });
  out.push({ t: 'dim', s: carrying });
  // version 31: with room in the hold, the loads as taps (the cheapest first)
  if (c.version >= 31 && T.makes.length && mine.length < holdOf(c)) {
    const opts = [...T.makes].sort((a, b) => T.cost(a) - T.cost(b)).slice(0, 3).map((G) => 'load ' + goodWord(c, G.id));
    out.push({ t: 'suggest', s: 'You could try: ' + list(opts).replace(/ and ([^,]*)$/, ' or $1') + '.', opts });
  }
  return out;
}

function load(c: GameContext, i: Intent): Line[] {
  // version 31: "buy crate of charms" from a merchant standing here is buying, not loading freight
  if (c.version >= MERCHANT_V && /^buy\b/i.test(i.raw)) {
    const m = merchantBuy(c, i.raw.toLowerCase().split(/\s+/).slice(1).filter((w) => w && !['a', 'an', 'some', 'the'].includes(w)));
    if (m) return m;
  }
  if (!on(c)) return say('There is no cargo to load here.');
  const T = trade(c);
  if (!T) return say('Freight is loaded in towns, where it is made.');
  if (!T.makes.length) return say('Nothing is made in ' + T.t.name + ' to load just now.');
  const F = named(c, i.text, T.makes) ?? (T.makes.length === 1 && !i.text.trim() ? T.makes[0]! : null);
  if (!F) {
    const other = named(c, i.text, freightDefs(c));
    const out = say((other ? T.t.name + ' doesn\'t make ' + goodWord(c, other.id) + '. ' : 'Load what? ') + 'Here you can load ' + list(T.makes.map((G) => goodWord(c, G.id))) + '.');
    // version 31: the choices as taps
    if (c.version >= 31) out.push({ t: 'suggest', s: 'You could try: ' + list(T.makes.map((G) => 'load ' + goodWord(c, G.id))).replace(/ and ([^,]*)$/, ' or $1') + '.', opts: T.makes.map((G) => 'load ' + goodWord(c, G.id)) });
    return out;
  }
  if (crates(c).length >= holdOf(c)) return say(riding(c) ? 'Your ' + riding(c)!.o.name + ' is loaded as full as it goes.' : 'You can carry one crate on foot. A mount or a vehicle carries more.');
  const cost = T.cost(F), acct = playerAccount(c.player.id);
  const n = ((c.store.prop(ledger(c.player.id), 'n') as number | undefined) ?? 0) + 1;
  const id = 'freight:' + c.player.id + ':' + n;
  if (!pay(c, acct, 'sink:freight', cost, T.cur, 'load ' + id)) return say('A crate of ' + goodWord(c, F.id) + ' costs ' + money(cost, T.cur) + ', and you haven\'t got it.');
  c.record({ op: 'set', id: ledger(c.player.id), prop: 'n', value: n });
  c.record({ op: 'spawn', id, kind: F.crate, at: c.key(), v: c.version, source: 'faucet:freight' });
  c.transfer(id, c.key(), c.invKey);
  // version 51 (#432): what it cost is kept on the crate, and where it would sell is said
  const where = c.version >= RUNS_V ? sellsFor(c, F, cost, T.cur) : null;
  if (c.version >= RUNS_V) c.record({ op: 'set', id, prop: 'paid', value: { coin: cost, cur: T.cur, town: T.t.name } });
  return [{ t: 'event', s: 'You pay ' + money(cost, T.cur) + ' and load a crate of ' + goodWord(c, F.id) + '.' },
    { t: 'dim', s: where ?? 'A town that needs ' + goodWord(c, F.id) + ' and doesn\'t make it will pay for it; most where it has none. Ask a town\'s goods to see what it lacks.' }];
}

function unload(c: GameContext, i: Intent): Line[] {
  if (!on(c)) return say('You have no cargo.');
  const mine = crates(c);
  if (!mine.length) return say('You carry no freight.');
  const T = trade(c);
  if (!T) return say('Freight is unloaded in towns that need it.');
  const pick = named(c, i.text, mine.map((m) => m.F)) ?? (!i.text.trim() ? (mine.find((m) => T.needs.some((F) => F.id === m.F.id))?.F ?? mine[0]!.F) : null);
  if (!pick) return say('You carry ' + list(mine.map((m) => 'a crate of ' + goodWord(c, m.F.id))) + '.');
  const crate = mine.find((m) => m.F.id === pick.id)!;
  if (T.t.producers.some((p) => p.def.makes === pick.id)) return say(T.t.name + ' makes its own ' + goodWord(c, pick.id) + '. Take it where it is needed.');
  if (!T.needs.some((F) => F.id === pick.id)) return say('Nobody in ' + T.t.name + ' needs ' + goodWord(c, pick.id) + '.');
  const got = taken(c, T.set, pick.id, T.d);
  if (got >= TAKES) return say(T.t.name + ' has taken all the ' + goodWord(c, pick.id) + ' it wants today. Come back tomorrow, or try another town.');
  const short = production(c).supply(T.t.rx, T.t.ry, pick.id, T.d) === 0;
  const offer = T.offer(pick);
  if (!c.transfer(crate.o.id, c.invKey, 'delivered')) return say('The crate is gone.');
  c.record({ op: 'set', id: ledger(T.set), prop: 'got:' + pick.id + ':' + T.d, value: got + 1 });
  pay(c, 'faucet:freight', playerAccount(c.player.id), offer, T.cur, 'deliver ' + crate.o.id, 'world');
  const first = !(c.player.journal ?? []).some((j) => j.kind === 'haul');
  if (short) recordDeed(c, 'haul', goodWord(c, pick.id) + ' to ' + T.t.name);
  // version 51 (#432): what the run made, against what the crate cost
  const paid = c.version >= RUNS_V ? c.store.prop(crate.o.id, 'paid') as { coin: number; cur: string; town: string } | undefined : undefined;
  const made: Line[] = paid && paid.cur === T.cur ? [{ t: 'dim', s: phr(c, offer >= paid.coin ? 'run.made' : 'run.lost', { town: paid.town, n: money(Math.abs(offer - paid.coin), T.cur), paid: money(paid.coin, T.cur) }) }] : [];
  return [{ t: 'event', s: 'You unload the crate of ' + goodWord(c, pick.id) + ' in ' + T.t.name + ' and are paid ' + money(offer, T.cur) + '.' }, ...made,
    ...(short ? [{ t: 'text' as const, s: 'They had none. The makers who wanted it can work again.' }] : []),
    ...(first ? journalAdd(c, 'haul', 'Hauled ' + goodWord(c, pick.id) + ' to ' + T.t.name + '.') : [])];
}

// a delivery counts as a working source of its good in that town for the stores' buffer
supplyHooks.push((c, rx, ry, good, day) => {
  if (!on(c)) return 0;
  const set = production(c).producersOf(rx, ry)[0]?.set;
  if (!set || !c.store.changed(ledger(set))) return 0;
  for (let t = day - BUFFER_DAYS; t <= day; t++) if (taken(c, set, good, t) > 0) return 1;
  return 0;
});

// shops don't buy crates: a crate is bought by a town that needs its good (unload)
sellHooks.push((c, o) => o.tags.includes('freight') ? say('"I don\'t buy crates. A town that needs what\'s inside will take it off your hands: unload it there."', 'npc') : null);

export const freightSystem: System = {
  id: 'freight',
  description: 'Freight: crates loaded where a good is made and unloaded where it is needed (generator v13).',
  actions: { freight: (c) => freight(c), load, unload },
};
