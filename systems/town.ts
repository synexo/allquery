/**
 * Shops, teachers and what people think of you (stage 3).
 *
 * Shops are people (packs/shops): a smith keeps a forge, an innkeeper an inn.
 * What they stock is drawn each world week from their own stream, by the tags
 * the shop sells; what they buy back sits in their shop (a place,
 * 'shop:<actor>') for anyone to buy. Each shop has a till (an account) that a
 * weekly float tops up from the 'float' faucet, so a shop can run out of money
 * and turn you away. A shop always buys below the price it sells at, so no
 * loop of buying and selling makes money from nothing.
 *
 * Teachers are people whose job can teach a role (packs/roles `teachers`).
 * Wide growth, capped height: a second role's abilities can be learned, but
 * stats never rise past their cap.
 */
import type { System, Line } from '../engine/systems.js';
import { EXACT_V, type GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import { phaseOf, realMsFor, worldHour } from '../engine/clock.js';
import type { BundleDef, GenreDef, KindDef, ShopDef, SkillDef } from '../engine/types.js';
import type { Actor, Thing } from '../engine/world.js';
import { ensureLife, journalAdd, phraseOf, vowed } from '../engine/life.js';
import { practise, skillLevel, SKILL_CAP } from '../engine/body.js';
import { worldDay } from '../engine/calendar.js';
import { QUALITY_PRICE, QUALITY_V } from '../engine/quality.js';
import { whereabouts } from '../engine/schedule.js';
import { actorAccount, COIN_V, EXCHANGE, localCurrency, money, pay, playerAccount, prices, scarcity, worth, worthIn } from '../engine/economy.js';
export { EXCHANGE };
import { like, opinion, opinionWord } from '../engine/opinion.js';
import { fameOp } from './identity.js';
import { int, pick, stream } from '../engine/streams.js';
import { cap, compass, fill, list, step } from '../engine/text.js';
import { buyHouse, finesOwed, merchantBuy, merchantWares, MERCHANT_V, reveal, settleWay, tariff } from './society.js';
import { v3, savingFor, SAVE_V, SAVE_MIN } from './survival.js';
export { savingFor, SAVE_V, SAVE_MIN };
import { call, carriesLight, nextHooks, NEXT_V, readyHooks, spare, TRAVEL_V } from '../engine/next.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const NEVER_SOLD = new Set(['quest', 'grave', 'remains', 'currency', 'container', 'fixture']);
const STOCK_KINDS = 6;
/** Version 16: in towns drawn at v16 or later, a genre's outfitters always sell a light and something warm. */
export const OUTFIT_V = 16;
export interface OutfitDef { id: string; kinds: string[]; shops: string[]; [k: string]: unknown }
/** What this shop always has for sale in a region drawn at version `v` (nothing before v16, or if it isn't an outfitter). */
export function outfitOf(c: GameContext, genre: string | undefined, shop: string, v: number): string[] {
  if (v < OUTFIT_V || !genre) return [];
  const O = c.registry.get<OutfitDef>('outfits', genre);
  return O && O.shops.includes(shop) ? O.kinds.filter((k) => c.registry.at<KindDef>('kinds', v).some((K) => K.id === k && K.portable)) : [];
}
/** Version 20: in towns drawn at v20 or later, every shop a genre's townsfolk keep sells something to eat and to drink. */
export const PROVISION_V = 20;
export interface ProvisionDef { id: string; kinds: string[]; shops: string[]; everywhere?: boolean; [k: string]: unknown }
/** The food and drink this shop always has for sale in a region drawn at version `v` (nothing before v20). */
export function provisionsOf(c: GameContext, genre: string | undefined, shop: string, v: number): string[] {
  if (v < PROVISION_V || !genre) return [];
  const P = c.registry.get<ProvisionDef>('provisions', genre);
  if (!P || !P.shops.includes(shop)) return [];
  // version 38: entries kept everywhere provisions are (a flask to carry water in), from regions drawn at their version
  const all = [...P.kinds, ...c.registry.at<ProvisionDef>('provisions', v).filter((E) => E.everywhere).flatMap((E) => E.kinds)];
  return all.filter((k, i) => all.indexOf(k) === i && c.registry.at<KindDef>('kinds', v).some((K) => K.id === k && K.portable));
}
export const TRAIN_FEE = 12;
export const SKILL_FEE = 5;
/** Generator v35: one lesson a day from each teacher. */
export const LESSON_V = 35;
/** Version 47 (round 21, #175): a lesson goes about a third of the way to the next level, and says how far it is. */
export const LESSON2_V = 47;

export function shopOf(c: GameContext, a: Actor | null): ShopDef | null {
  if (!a?.person || !v3(c)) return null;
  const [x, y] = a.id.slice(6).split(',').map(Number) as [number, number];
  if (c.world.regionOf(x, y).v < 3) return null;
  return c.registry.all<ShopDef>('shops').find((s) => s.jobs.includes(a.person!)) ?? null;
}

const weekOf = (c: GameContext) => Math.floor(worldDay(c.clock.now()) / 7);

/** The till gets its weekly float the first time anyone deals with the shop that week. */
function till(c: GameContext, a: Actor, S: ShopDef, cur: string): number {
  const acct = actorAccount(a.id), why = 'float week ' + weekOf(c);
  if (!c.store.paidOnce('faucet:float', acct, why)) pay(c, 'faucet:float', acct, S.float, cur, why, 'world');
  return c.store.balance(acct, cur);
}

interface Offer { kind: string; K: KindDef; tags: string[]; price: number; take: () => string | null; name: string }

/** What the shop has for sale this week: its own stock, then what people sold it. */
export function stock(c: GameContext, a: Actor, S: ShopDef): Offer[] {
  const [x, y] = a.id.slice(6).split(',').map(Number) as [number, number];
  const v = c.world.regionOf(x, y).v, week = weekOf(c), op = opinion(c, a.id) + fameOp(c);
  // a shop keeps what belongs in its world: no gadgets in a fantasy town, no spells in the wasteland
  const shuns = a.genre === 'high-fantasy' ? ['tech'] : a.genre === 'post-apocalypse' ? ['magic'] : c.registry.get<GenreDef>('genres', a.genre ?? '')?.shuns ?? [];
  const sells = (K: KindDef) => K.portable && (K.tags ?? []).some((t) => S.sells.includes(t)) && !(K.tags ?? []).some((t) => NEVER_SOLD.has(t) || shuns.includes(t));
  const pool = c.registry.at<KindDef>('kinds', v).filter(sells).map((K) => K.id).sort();
  const made = (S.made ?? []).filter((k) => pool.includes(k));
  const r = stream(c.world.S, 'shop', a.id, 'stock:' + week);
  const kinds: string[] = [];
  for (const k of [...outfitOf(c, a.genre, S.id, v), ...provisionsOf(c, a.genre, S.id, v), ...made]) if (!kinds.includes(k)) kinds.push(k);
  for (let i = 0; i < 12 && kinds.length < STOCK_KINDS && kinds.length < pool.length; i++) { const k = pick(r, pool); if (!kinds.includes(k)) kinds.push(k); }
  const out: Offer[] = [];
  // provisions are kept in plenty, so they sell at the price of things made here
  const prov = provisionsOf(c, a.genre, S.id, v), plenty = [...(S.made ?? []), ...prov];
  const priceOf = (K: KindDef, tags: string[]) => prices(worth(c.registry, K, tags), scarcity(c, a.id, K, plenty), op).sell;
  for (const kind of kinds) {
    const K = c.world.kindDef(kind);
    // provisions (version 20) are kept for every traveller: each player finds their own few each week
    const kept = prov.includes(kind);
    const n = kept ? int(stream(c.world.S, 'shop', a.id, 'provisions:' + week + ':' + kind), 4, 6) : int(stream(c.world.S, 'shop', a.id, 'count:' + week + ':' + kind), 1, 3);
    const personal = kept || K.stock === 'personal';
    const idOf = (k: number) => 'buy:' + a.id + ':' + week + ':' + kind + ':' + k + (personal ? ':' + c.player.id : '');
    let k = 0;
    while (k < n && c.store.spawn(idOf(k))) k++;
    if (k >= n) continue;
    out.push({ kind, K, tags: K.tags ?? [], name: kind, price: priceOf(K, K.tags ?? []), take: () => {
      const id = idOf(k);
      if (c.store.spawn(id)) return null;
      c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'shop:' + S.id });
      return c.transfer(id, c.key(), c.invKey) ? id : null;
    } });
  }
  for (const o of c.store.movedInto('shop:' + a.id).map((id) => c.thing(id)).filter((t): t is Thing => !!t)) {
    const K = c.world.kindDef(o.kind);
    out.push({ kind: o.kind, K, tags: o.tags, name: o.name, price: priceOf(K, o.tags), take: () => (c.transfer(o.id, 'shop:' + a.id, c.invKey) ? o.id : null) });
  }
  return out;
}

/** Version 31: nobody here keeps a shop; in a town, say who does and which way. */
function shopWay(c: GameContext): Line[] {
  const [x, y, z] = c.pos(), st = c.world.room(x, y, z).settlement ? c.world.places.settlementAt(x, y)?.s : undefined;
  const nobody = 'There is nobody here to trade with.';
  if (!st || z !== 0) return say(nobody);
  let best: { a: Actor; S: ShopDef; d: number; cx: number; cy: number } | null = null;
  for (const cell of st.cells) {
    const [cx, cy] = cell.split(',').map(Number) as [number, number];
    const a = c.world.room(cx, cy, 0).actor, S = shopOf(c, a);
    if (!a || !S) continue;
    const d = Math.abs(cx - x) + Math.abs(cy - y);
    if (!best || d < best.d) best = { a, S, d, cx, cy };
  }
  if (!best) return say(nobody + ' Nobody keeps a shop in ' + st.name + '.');
  const way = compass(best.cx - x, best.cy - y);
  return [{ t: 'text', s: nobody + ' ' + best.a.name + ' keeps the ' + best.S.word + ' ' + (best.d === 1 ? 'next door' : 'in ' + st.name) + ', to the ' + way + '.' },
    // version 32: a "go" that works (north, south, east or west), not "go northeast"
    ...(c.version >= 32 ? [{ t: 'suggest' as const, s: 'You could try: go ' + step(best.cx - x, best.cy - y) + '.', opts: ['go ' + step(best.cx - x, best.cy - y)] }]
      : [{ t: 'suggest' as const, s: 'You could try: go ' + way.split(/\s|-/)[0] + '.', opts: ['go ' + way.split(/\s|-/)[0]] }])];
}

/** Version 44: a shopkeeper who is here but not at work (home for the night) is said to be here, not trading. */
export const OPEN_V = 44;
/** A shop kept by this person, open now (from version 44; before it, any shop they keep). */
export function shopOpen(c: GameContext, a: Actor | null): ShopDef | null {
  const S = shopOf(c, a);
  if (!S || !a || c.version < OPEN_V) return S;
  return whereabouts(c.registry, a.person, c.phase()) === 'work' ? S : null;
}
/** Version 46 (round 17, #99): taps to see wares only where trade can happen (a keeper at work who will deal with you
 * and no fine owed), and a keeper who won't deal says why. */
export const TRADE_V = 46;
/** Whether the person here keeps a shop and would trade with the player now. Reads only. */
export function canTrade(c: GameContext, a: Actor | null): boolean {
  if (!a || !shopOf(c, a) || whereabouts(c.registry, a.person, c.phase()) !== 'work' || opinion(c, a.id) <= -40) return false;
  if (c.version < 4) return true;
  const [x, y] = c.pos(), R = c.world.society.realmOf(...c.world.regionCoords(x, y));
  return !(c.world.regionOf(x, y).v >= 4 && finesOwed(c, R.faction) > 0);
}
/** Version 51 (#412): a keeper whose shop shuts within SHUT_SOON_MIN world minutes (the next phase of the day sends them
 * home) isn't offered as a tap to trade with, since the tap would come after it shuts. Reads only. */
export const SHUT_SOON_V = 51, SHUT_SOON_MIN = 20;
export function closingSoon(c: GameContext, a: Actor | null): boolean {
  if (c.version < SHUT_SOON_V || !a?.person) return false;
  return whereabouts(c.registry, a.person, phaseOf(worldHour(c.clock.now() + realMsFor(SHUT_SOON_MIN)))) !== 'work';
}
/** Whether to offer trade with this keeper as a tap: they would trade now, and aren't about to shut. Reads only. */
export const tradeOffered = (c: GameContext, a: Actor | null) => canTrade(c, a) && !closingSoon(c, a);
/** Version 46: why someone won't deal with the player: their own feeling, or word of the player's deeds. */
function wontDeal(c: GameContext, a: Actor): string {
  if (c.version < TRADE_V) return a.name + ' won\'t deal with you.';
  const own = (c.store.prop(a.id, 'opinion:' + c.player.id) as number | undefined) ?? 0;
  return fill(phraseOf(c, own <= -20 ? 'trade.refused.own' : 'trade.refused.word') ?? '{name} won\'t deal with you.', { name: a.name });
}

function atShop(c: GameContext): { a: Actor; S: ShopDef; cur: string } | Line[] {
  if (!v3(c)) return say('There is nobody here to trade with.');
  const a = c.actorHere();
  const S = shopOf(c, a);
  if (!a || !S) return c.version >= MERCHANT_V ? shopWay(c) : say('There is nobody here to trade with.');
  if (whereabouts(c.registry, a.person, c.phase()) !== 'work') {
    // version 44: they are here, just not trading now
    const shut = c.version >= OPEN_V ? c.registry.get<{ id: string; options: string[] }>('phrases', 'shop.shut')?.options[0] : undefined;
    return say((shut ?? S.lines.closed).replace('{name}', a.name));
  }
  if (opinion(c, a.id) <= -40) return say(wontDeal(c, a));
  if (c.version >= 4) {
    const [x, y] = c.pos(), R = c.world.society.realmOf(...c.world.regionCoords(x, y));
    if (c.world.regionOf(x, y).v >= 4 && finesOwed(c, R.faction) > 0) { const on = settleWay(c, R.faction); return [{ t: 'text', s: a.name + ' won\'t deal with you until you have paid your fine.' + (on.length ? '' : ' Type pay fine.') }, ...on]; }
  }
  ensureLife(c);
  reveal(c);
  return { a, S, cur: localCurrency(c, a.genre) };
}

/** Version 51 (#413): what a job of the player's wants, sold here: a hook names whose job a ware would do for (quests). */
export const NEEDED_V = 51;
export const neededHooks: ((c: GameContext, o: { kind: string; tags: string[] }) => string | null)[] = [];
/** Check 51f: a keeper's wares looked at within WARES_REST turns aren't offered again (round check-story-ab: talk, wares,
 * buy bread, then talk and wares again at the same keeper three times in ten turns). */
export const WARES_REST_V = 51, WARES_REST = 30;
export function waresLately(c: GameContext, id: string): boolean {
  if (c.version < WARES_REST_V) return false;
  const t = (c.player as { waresAt?: Record<string, number> }).waresAt?.[id];
  return t !== undefined && (c.player.turn ?? 0) - t < WARES_REST;
}
function wares(c: GameContext): Line[] {
  if (c.version >= WARES_REST_V) {
    const a = c.actorHere();
    if (a) {
      const m = ((c.player as { waresAt?: Record<string, number> }).waresAt ??= {});
      m[a.id] = c.player.turn ?? 0;
      for (const k of Object.keys(m)) if ((c.player.turn ?? 0) - m[k]! >= WARES_REST) delete m[k];
    }
  }
  const extra = c.version >= 5 ? buyHooks.flatMap((h) => h.wares?.(c) ?? []) : [];
  const at = atShop(c);
  // version 31: no shop, but a merchant selling here, or a stable: say so, without an "also" that follows nothing
  if (Array.isArray(at) && c.version >= MERCHANT_V) {
    const m = merchantWares(c);
    // version 46: a keeper here who won't trade says so (and why) before what a merchant passing through sells
    const keeper = c.version >= TRADE_V && !!shopOf(c, c.actorHere());
    return m.length || extra.length ? [...(keeper ? at : []), ...m, ...extra.map((l) => ({ ...l, s: l.s.replace(/ could also /, ' could ') }))] : at;
  }
  if (Array.isArray(at)) return extra.length ? extra : at;
  const { a, S, cur } = at;
  const offers = stock(c, a, S);
  const out: Line[] = [{ t: 'npc', s: S.lines.open.replace('{name}', a.name) }];
  // version 47 (#225): a keeper who has heard of you asks less, and says why
  if (fameOp(c)) { const f = c.registry.get<{ id: string; options: string[] }>('phrases', 'fame.price')?.options[0]; if (f) out.push({ t: 'dim', s: f.replace('{name}', a.name) }); }
  if (!offers.length) out.push({ t: 'text', s: 'The shelves are bare this week.' });
  for (const o of offers) out.push({ t: 'text', s: cap(o.name) + ': ' + money(o.price, cur) + '.' });
  out.push({ t: 'dim', s: a.name + ' buys ' + list(S.buys) + ' things. Type buy or sell and the name.' });
  // version 31: the cheapest few as taps
  // version 51 (#412): about to shut, the wares are said but not offered as taps, and the keeper says so
  const shutting = closingSoon(c, a);
  if (shutting) out.push({ t: 'dim', s: fill(phraseOf(c, 'shop.closing') ?? '{name} is starting to put things away.', { name: a.name.split(/[ ,]/)[0]! }) });
  if (c.version >= MERCHANT_V && offers.length && !shutting) {
    // version 34: with no light of your own, a light you can pay for comes first
    const light = c.version >= TRAVEL_V && !carriesLight(c) ? lightFor(c, offers, cur) : undefined;
    // version 34: and only what the player can pay for, and not another of a lasting thing they already carry
    const have = new Set(c.inventory().map((o) => o.kind));
    // version 47 (#212): coin a player is saving (a house to come) is kept: taps only for food, drink or what leaves it
    const keep = keepCoin(c), purse = keep ? worthIn(c, playerAccount(c.player.id), cur) : 0;
    const kept = (o: Offer) => !keep || o.tags.includes('food') || o.tags.includes('drink') || purse - o.price >= keep;
    const fit = (o: Offer) => c.version < TRAVEL_V || (!!tenderFor(c, o.price, cur) && !(have.has(o.kind) && !o.tags.includes('food') && !o.tags.includes('drink')) && kept(o));
    // version 51 (#413): something sold here that would meet a job of the player's comes first, and says whose
    const needed = c.version >= NEEDED_V ? [...offers].filter((o) => fit(o)).map((o) => ({ o, who: neededHooks.map((h) => h(c, o)).find(Boolean) })).find((x) => !!x.who) : undefined;
    if (needed) out.push({ t: 'dim', s: fill(phraseOf(c, 'job.sold.here') ?? 'The {it} would do for {who}.', { it: needed.o.name.replace(/^(?:an?|some) /, ''), who: needed.who! }) });
    const first = needed?.o ?? light;
    const opts = [...(first ? [first] : []), ...[...offers].filter((o) => o !== first && fit(o)).sort((x, y) => x.price - y.price)].slice(0, 3).map((o) => 'buy ' + o.name.replace(/^(?:an?|some) /, ''));
    // version 46 (#101): the cheapest lasting thing here not yet in reach is something to save for
    const goal = c.version >= SAVE_V ? [...offers].filter((o) => o.price >= SAVE_MIN && !tenderFor(c, o.price, cur) && !have.has(o.kind) && !o.tags.includes('food') && !o.tags.includes('drink')).sort((x, y) => x.price - y.price)[0] : undefined;
    if (goal) {
      const name = goal.name.replace(/^(?:an?|some) /, '');
      c.player.saving = { name, price: goal.price, cur, at: c.key(), who: a.name };
      out.push({ t: 'dim', s: fill(phraseOf(c, 'save.for') ?? 'The {name} would take {left} more.', { name, price: money(goal.price, cur), left: money(Math.max(1, goal.price - worthIn(c, playerAccount(c.player.id), cur)), cur) }) });
    }
    if (opts.length) out.push({ t: 'suggest', s: 'You could try: ' + list(opts).replace(/ and ([^,]*)$/, ' or $1') + '.', opts });
  }
  return out.concat(extra);
}

/** Foreign money is taken at a loss: a quarter more of it than the local price. */
export function tenderFor(c: GameContext, price: number, cur: string): { amount: number; cur: string } | null {
  const purse = c.store.purse(playerAccount(c.player.id));
  if ((purse[cur] ?? 0) >= price) return { amount: price, cur };
  // version 35: coin is coin; pay() changes the rest
  if (c.version >= COIN_V) return worthIn(c, playerAccount(c.player.id), cur) >= price ? { amount: price, cur } : null;
  for (const [k, n] of Object.entries(purse).sort()) { const need = Math.ceil(price * EXCHANGE); if (k !== cur && n >= need) return { amount: need, cur: k }; }
  return null;
}

/** Version 5: buying what no shop keeps on a shelf (a horse at the stables, a part at a clinic). Null when not its business. */
/** Version 6: later systems that stop a shop buying something (outlawed goods) answer here, or return null. */
export const sellHooks: ((c: GameContext, o: Thing) => Line[] | null)[] = [];
export const buyHooks: { buy: (c: GameContext, words: string[]) => Line[] | null; wares?: (c: GameContext) => Line[] }[] = [];

function buy(c: GameContext, i: Intent): Line[] {
  if (c.version >= 4) {
    const words = i.text.toLowerCase().split(/\s+/).filter((w) => w && !c.parser.filler.has(w) && w !== 'a' && w !== 'an' && w !== 'some' && w !== 'the');
    // version 31: a merchant standing here selling just what was named comes first ("buy crate of charms" is not freight)
    if (c.version >= MERCHANT_V && words.length) { const m = merchantBuy(c, words); if (m) return m; }
    if (c.version >= 5 && words.length) for (const h of buyHooks) { const r = h.buy(c, words); if (r) return r; }
    if (words.length && words.every((w) => ['house', 'home', 'empty'].includes(w))) { const h = buyHouse(c); if (h) return h; }
    if (words.length) { const m = merchantBuy(c, words); if (m) return m; }
  }
  const at = atShop(c);
  if (Array.isArray(at)) { const m = merchantWares(c); return m.length ? m : at; }
  const v = vowed(c, 'buy');
  if (v) return say('You swore a ' + v.word + '\'s vow: ' + v.text);
  const { a, S, cur } = at;
  const words = i.text.toLowerCase().split(/\s+/).filter((w) => w && !c.parser.filler.has(w) && w !== 'a' && w !== 'an' && w !== 'some');
  if (!words.length) return wares(c);
  const offers = stock(c, a, S);
  const o = offers.find((x) => x.name === words.join(' ')) ?? offers.find((x) => words.every((w) => x.name.split(/[\s-]+/).some((p) => p.startsWith(w))));
  if (!o) return say(a.name + ' shakes their head. "None of that here."');
  till(c, a, S, cur);
  const tender = tenderFor(c, o.price, cur);
  if (!tender) return say('That is ' + money(o.price, cur) + ', and you haven\'t got it.');
  if (!pay(c, playerAccount(c.player.id), actorAccount(a.id), tender.amount, tender.cur, 'buy ' + o.kind)) return say('You can\'t pay for that.');
  const id = o.take();
  if (!id) { pay(c, actorAccount(a.id), playerAccount(c.player.id), tender.amount, tender.cur, 'refund ' + o.kind); return say('Someone else got there first.'); }
  c.player.last = id;
  // version 46: the thing saved for, bought, is no longer saved for
  if (c.player.saving && o.name.replace(/^(?:an?|some) /, '') === c.player.saving.name) delete c.player.saving;
  practise(c.registry, c.player, 'trade');
  if (opinion(c, a.id) < 20) like(c, a.id, 1);
  const tax = c.version >= 4 ? tariff(c, o.price, tender.cur) : 0;
  return say('You buy the ' + o.name + ' for ' + money(tender.amount, tender.cur) + '.' + (tender.cur !== cur ? ' ' + a.name + ' takes your ' + tender.cur + ' at a poor rate.' : '') + (tax ? ' The tariff takes another ' + money(tax, tender.cur) + '.' : ''));
}

function sell(c: GameContext, i: Intent): Line[] {
  const at = atShop(c);
  if (Array.isArray(at)) return at;
  const v = vowed(c, 'sell');
  if (v) return say('You swore a ' + v.word + '\'s vow: ' + v.text);
  const { a, S, cur } = at;
  const words = i.text.toLowerCase().split(/\s+/).filter((w) => w && !c.parser.filler.has(w));
  const r = c.resolve(words, c.inventory().map((o) => ({ o, where: 'inv' as const })));
  if ('err' in r) return say(words.length ? 'You aren\'t carrying that.' : 'Sell what?');
  const o = r.list[0]!.o, K = c.world.kindDef(o.kind);
  if (c.version >= 6) for (const h of sellHooks) { const no = h(c, o); if (no) return no; }
  if (c.version >= 9) for (const h of cashHooks) { const r = h(c, a, o); if (r) return r; }
  // version 9: a shop that lists remains (a bone-house, a salvager) buys them; nobody buys a grave
  const never = (t: string) => NEVER_SOLD.has(t) && !(t === 'remains' && c.version >= 9 && S.buys.includes('remains'));
  let margin = 1;
  if (!o.tags.some((t) => S.buys.includes(t)) || o.tags.some(never)) {
    let m: number | null = null;
    if (c.version >= 9 && !o.tags.some(never)) for (const h of wantHooks) if ((m = h(c, a, o)) !== null) break;
    if (m === null) return say(a.name + ' has no use for the ' + o.name + '.');
    margin = m;
  }
  const bonus = skillLevel(c.registry, c.player, 'trade');
  const { buy: full } = prices(worth(c.registry, K, o.tags), scarcity(c, a.id, K, S.made ?? []), opinion(c, a.id) + bonus * 2 + fameOp(c));
  // version 35: better made things fetch more (engine/quality.ts)
  const q = c.version >= QUALITY_V ? c.store.prop(o.id, 'quality') as number | undefined : undefined;
  const factor = c.version >= SELL_FACTOR_V ? sellFactorHooks.reduce((m, h) => m * h(c, a), 1) : 1;
  const price = Math.floor(full * margin * factor * (q !== undefined ? QUALITY_PRICE[q]! : 1));
  if (price <= 0) return say(a.name + ' turns the ' + o.name + ' over. "Not worth anything to me."');
  if (till(c, a, S, cur) < price) return say(a.name + ' would buy it, but hasn\'t the money this week.');
  if (!c.transfer(o.id, c.invKey, 'shop:' + a.id)) return say('It is gone.');
  if (!pay(c, actorAccount(a.id), playerAccount(c.player.id), price, cur, 'sell ' + o.kind)) { c.transfer(o.id, 'shop:' + a.id, c.invKey); return say(a.name + ' can\'t pay.'); }
  const e = c.player.equipped;
  if (e?.wield === o.id) delete e.wield;
  if (e?.worn) e.worn = e.worn.filter((x) => x !== o.id);
  practise(c.registry, c.player, 'trade');
  return say('You sell the ' + o.name + ' for ' + money(price, cur) + '.');
}

/**
 * Version 9: a shopkeeper who buys more than their shop's list (packs/dealers) says what share of a fair
 * price they pay for this thing, or null when it isn't theirs to buy.
 */
export const wantHooks: ((c: GameContext, a: Actor, o: Thing) => number | null)[] = [];
/** Version 9: a thing a shopkeeper takes some other way than buying it (found coin, changed into money). */
export const cashHooks: ((c: GameContext, a: Actor, o: Thing) => Line[] | null)[] = [];

/** Roles this person can teach. */
export const teaches = (c: GameContext, a: Actor) => c.registry.all<BundleDef>('roles').filter((R) => a.person && (R.teachers ?? []).includes(a.person));

function train(c: GameContext, i: Intent): Line[] {
  if (!v3(c)) return say('There is nobody here to learn from.');
  const p = c.player;
  ensureLife(c);
  const a = c.actorHere();
  const roles = a ? teaches(c, a) : [];
  if (!a || !roles.length) return say('There is nobody here who can teach you.');
  if (opinion(c, a.id) < -5) return say(a.name + ' won\'t teach you. "Earn some trust first."');
  const cur = localCurrency(c, a.genre);
  const w = i.text.toLowerCase().trim();
  const skills = [...new Set(roles.flatMap((R) => Object.keys(R.skills ?? {})))];
  if (!w) {
    const op = opinion(c, a.id);
    return [{ t: 'npc', s: (op <= -5 || op >= 5 ? a.name + ' ' + opinionWord(op) + '. ' : '') + a.name + ' says, "I can teach the ways of a ' + list(roles.map((R) => R.word)) + (skills.length ? ', or practice at ' + list(skills.map((s) => c.registry.require<SkillDef>('skills', s).word)) : '') + '."' },
      { t: 'dim', s: 'A way costs ' + money(TRAIN_FEE, cur) + ', a lesson ' + money(SKILL_FEE, cur) + '. Type train and the name.' }];
  }
  const R = roles.find((x) => x.id === w || x.word === w || x.word.startsWith(w));
  if (R) {
    const rs = (R as { spells?: string[] }).spells ?? [];
    if (p.role === R.id || [...(R.abilities ?? []), ...rs].length > 0 && (R.abilities ?? []).every((x) => (p.unlocked?.abilities ?? []).includes(x)) && rs.every((x) => (p.unlocked?.spells ?? []).includes(x))) return say('You already know the ways of a ' + R.word + '.');
    const fee = tenderFor(c, TRAIN_FEE, cur);
    if (!fee || !pay(c, playerAccount(p.id), actorAccount(a.id), fee.amount, fee.cur, 'train ' + R.id)) return say('That costs ' + money(TRAIN_FEE, cur) + ', and you haven\'t got it.');
    const out: Line[] = [];
    if (!p.role || p.role === 'drifter') {
      p.role = R.id;
      out.push({ t: 'text', s: a.name + ' spends the afternoon with you. You are a ' + R.word + ' now.' });
    } else {
      // wide growth: a second way's abilities, never its stats
      const u = (p.unlocked ??= {});
      u.abilities = [...new Set([...(u.abilities ?? []), ...(R.abilities ?? [])])];
      // version 5: a way can teach spells as well as abilities
      const sp = (R as { spells?: string[] }).spells ?? [];
      if (sp.length) u.spells = [...new Set([...(u.spells ?? []), ...sp])];
      const learnt = [...(R.abilities ?? []).map((x) => c.registry.get<{ word: string } & import('../engine/packs.js').Entry>('abilities', x)?.word ?? x),
        ...sp.map((x) => c.registry.get<{ word: string } & import('../engine/packs.js').Entry>('spells', x)?.word ?? x)];
      out.push({ t: 'text', s: a.name + ' shows you what a ' + R.word + ' knows. You learn ' + list(learnt) + '.' });
    }
    c.player.turn += 4;
    like(c, a.id, 3);
    out.push(...journalAdd(c, 'train', 'Learned the ways of a ' + R.word + ' from ' + a.name + '.'));
    return out;
  }
  const sk = skills.find((s) => s === w || c.registry.require<SkillDef>('skills', s).word.startsWith(w));
  if (!sk) return say(a.name + ' can\'t teach you that.');
  // version 35: a lesson takes the afternoon, so one a day from each teacher
  const day = Math.floor(worldDay(c.clock.now()));
  if (c.version >= LESSON_V && (p.lessons ?? {})[a.id] === day) return say(a.name + ' has given you a lesson today. "Practise what I showed you, and come back tomorrow."', 'npc');
  const fee = tenderFor(c, SKILL_FEE, cur);
  if (!fee || !pay(c, playerAccount(p.id), actorAccount(a.id), fee.amount, fee.cur, 'lesson ' + sk)) return say('A lesson costs ' + money(SKILL_FEE, cur) + ', and you haven\'t got it.');
  // version 47 (round 21, #175): a lesson goes about a third of the way to the next level, however high, and says how far
  const k = Math.floor(Math.sqrt(((p.skills ?? {})[sk] ?? 0) / 4)), step = c.version >= LESSON2_V ? Math.max(4, Math.ceil(4 * (2 * k + 1) / 3)) : 4;
  const rose = practise(c.registry, p, sk, step);
  if (c.version >= LESSON_V) (p.lessons ??= {})[a.id] = day;
  c.player.turn += 2;
  const word = c.registry.require<SkillDef>('skills', sk).word;
  if (c.version >= LESSON2_V) {
    const lvl = skillLevel(c.registry, p, sk), pts = (p.skills ?? {})[sk] ?? 0, kk = Math.floor(Math.sqrt(pts / 4)), left = Math.ceil((4 * (kk + 1) * (kk + 1) - pts) / step);
    return say('You practise ' + word + ' with ' + a.name + '.' + (rose ? ' Your ' + word + ' rises to ' + lvl + '.' : ' Your ' + word + ' is ' + lvl + (lvl < SKILL_CAP ? '; about ' + left + ' more lesson' + (left === 1 ? '' : 's') + ' like this to ' + (lvl + 1) : '') + '.'));
  }
  return say('You practise ' + word + ' with ' + a.name + '.' + (rose ? ' You feel the difference.' : ''));
}

export const townSystem: System = {
  id: 'town',
  description: 'Shops as people with tills and weekly stock, teachers, and opinions (stage 3).',
  actions: { wares: (c) => wares(c), buy, sell, train },
};

/** Version 34: a light among a shop's offers that the player can pay for. Reads only. */
function lightFor(c: GameContext, offers: Offer[], cur: string): Offer | undefined {
  // version 50 (#350): carrying a torch with nothing to light it, something to light it with is the light to buy
  if (c.version >= TORCH_FIRE_V) {
    const inv = c.inventory();
    if (inv.some((o) => o.tags.includes('torch')) && !inv.some((o) => o.tags.includes('fire-starter') || o.tags.includes('fire'))) {
      const f = offers.find((o) => o.tags.includes('fire-starter') && !!tenderFor(c, o.price, cur));
      if (f) return f;
    }
  }
  return offers.find((o) => o.tags.includes('light-source') && !!tenderFor(c, o.price, cur));
}
/** Version 50 (#350): a torch with nothing to light it makes a tinderbox the light to buy. */
export const TORCH_FIRE_V = 50;

// version 34: after dark with no light of your own, a shop here that sells one you can pay for: buy it
nextHooks.push((c) => {
  if (c.version < TRAVEL_V || c.pos()[2] !== 0 || !['dusk', 'night'].includes(c.phase()) || carriesLight(c)) return null;
  const a = c.actorHere(), S = a && shopOf(c, a);
  if (!a || !S || whereabouts(c.registry, a.person, c.phase()) !== 'work' || opinion(c, a.id) <= -40) return null;
  const cur = localCurrency(c, a.genre), o = lightFor(c, stock(c, a, S), cur);
  if (!o) return null;
  // (the price is said, as on a list of wares, so the tap is the player's own choice to spend)
  const cmd = 'buy ' + o.name.replace(/^(?:an?|some) /, '');
  return { cmd, keep: true, say: a.name.split(/[ ,]/)[0] + ' sells ' + o.name + ' for ' + money(o.price, cur) + ', and you have no light of your own after dark. You could try: ' + cmd + '.' };
});

/** Version 46 (round 17, #101): beside a keeper who would buy something carried that the player has no use for (loot:
 * a hide, a servo, a watch), selling it is offered, the best price first (round 17 sold nothing in 5,000 turns). */
export const SELL_V = 46, SELL_MIN = 3;
/** Version 49 (#296): the sell offer leaves alone what a job waits for (engine/next.ts `spare`). */
export const SPARE_V = 49;
/** Version 47 (round 26): something bought is never offered for sale. */
export const BOUGHT_V = 47;
/** What the keeper here would pay for a thing now, or null if they wouldn't buy it. Reads only. */
/** Version 51: what keepers pay for what a player sells, scaled (the rival's undercut, systems/scenes.ts). Must only read. */
export const SELL_FACTOR_V = 51;
export const sellFactorHooks: ((c: GameContext, a: Actor) => number)[] = [];
export function sellPrice(c: GameContext, a: Actor, S: ShopDef, o: Thing): number | null {
  if (c.version >= 6 && sellHooks.some((h) => h(c, o))) return null;
  if (o.tags.includes('currency')) return null;
  const never = (t: string) => NEVER_SOLD.has(t) && !(t === 'remains' && c.version >= 9 && S.buys.includes('remains'));
  if (o.tags.some(never)) return null;
  let margin = 1;
  if (!o.tags.some((t) => S.buys.includes(t))) {
    let m: number | null = null;
    if (c.version >= 9) for (const h of wantHooks) if ((m = h(c, a, o)) !== null) break;
    if (m === null) return null;
    margin = m;
  }
  const K = c.world.kindDef(o.kind), bonus = skillLevel(c.registry, c.player, 'trade');
  const { buy: full } = prices(worth(c.registry, K, o.tags), scarcity(c, a.id, K, S.made ?? []), opinion(c, a.id) + bonus * 2 + fameOp(c));
  const q = c.version >= QUALITY_V ? c.store.prop(o.id, 'quality') as number | undefined : undefined;
  const factor = c.version >= SELL_FACTOR_V ? sellFactorHooks.reduce((m, h) => m * h(c, a), 1) : 1;
  const price = Math.floor(full * margin * factor * (q !== undefined ? QUALITY_PRICE[q]! : 1));
  const cur = localCurrency(c, a.genre), acct = actorAccount(a.id);
  const till = c.store.balance(acct, cur) + (c.store.paidOnce('faucet:float', acct, 'float week ' + weekOf(c)) ? 0 : S.float);
  return price > 0 && price <= till ? price : null;
}
/** Loot: carried, not worn or wielded, and nothing a player keeps for use (food, drink, a light, a cure, a tool, a weapon
 * or armour, something with writing, a key, freight). */
function loot(c: GameContext, o: Thing): boolean {
  const K = c.world.kindDef(o.kind), e = c.player.equipped;
  if (e?.wield === o.id || e?.worn?.includes(o.id)) return false;
  if (K.nourish || K.weapon || K.armour || K.lock || K.writing) return false;
  // version 47 (round 26): never what was bought (a sack of grain bought for 7 was offered for sale at 3 the next turn)
  if (c.version >= BOUGHT_V && o.id.startsWith('buy:')) return false;
  return !o.tags.some((t) => ['food', 'drink', 'light-source', 'torch', 'cure', 'medicine', 'tool', 'key', 'freight', 'vessel', 'container', 'quest', 'mount'].includes(t));
}
nextHooks.push((c) => {
  if (c.version < SELL_V) return null;
  const a = c.actorHere(), S = a && shopOf(c, a);
  if (!a || !S || !canTrade(c, a)) return null;
  let best: { o: Thing; p: number } | null = null;
  // (a name the words of another verb take, "sell crate", is not offered as a sale)
  const asSale = (cmd: string) => { const p = c.parser.parse(cmd)[0]; return !!p && !('error' in p) && p.verb === 'sell'; };
  for (const o of c.inventory()) {
    // (version 49, #296: nothing a job waits for: selling a smuggled parcel ended the job)
    if (!loot(c, o) || !asSale('sell ' + call(c, o)) || (c.version >= SPARE_V && !spare(c, o))) continue;
    // (version 50, #347: only a name the sale will find: "sell rune blade" with three rune blades carried was refused)
    if (c.version >= EXACT_V) { const r = c.resolve(call(c, o).split(' '), c.inventory().map((t) => ({ o: t, where: 'inv' as const }))); if ('err' in r || r.list[0]!.o.id !== o.id) continue; }
    const p = sellPrice(c, a, S, o);
    if (p !== null && p >= SELL_MIN && (!best || p > best.p)) best = { o, p };
  }
  if (!best) return null;
  return { cmd: 'sell ' + call(c, best.o), note: 'for ' + money(best.p, localCurrency(c, a.genre)) };
});

// version 33: someone who keeps a shop: seeing the wares is a natural next move (engine/next.ts)
nextHooks.push((c) => {
  if (c.version < NEXT_V) return null;
  const a = c.actorHere();
  // version 46: only where the keeper would trade now
  return a && shopOf(c, a) && (c.version < TRADE_V || tradeOffered(c, a)) && !waresLately(c, a.id) ? { cmd: 'wares' } : null;
});

// version 46 (#101): back at the shop with enough saved, the thing saved for is the next step
/** Version 47 (round 26, #212): coin a player is keeping for something larger (a destiny's house), which buy taps and
 * the thing saved for leave alone. Each hook gives an amount to keep; the largest counts. Hooks only read. */
export const KEEP_COIN_V = 47;
export const keepCoinHooks: ((c: GameContext) => number)[] = [];
export const keepCoin = (c: GameContext) => (c.version >= KEEP_COIN_V ? Math.max(0, ...keepCoinHooks.map((h) => h(c))) : 0);
readyHooks.push((c) => {
  const s = savingFor(c);
  if (!s || s.have < s.price || s.at !== c.key()) return null;
  if (keepCoin(c) && s.have - s.price < keepCoin(c)) return null;
  const a = c.actorHere();
  return a && a.name === s.who && tradeOffered(c, a) ? { cmd: 'buy ' + s.name, note: phraseOf(c, 'save.ready') ?? 'you have saved enough' } : null;
});
