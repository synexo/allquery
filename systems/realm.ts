/**
 * Toward a 10 out of 10 over 5,000 turns, item 1: stakes that rise (generator v51).
 *
 * After the first thousand turns nothing grew harder or bigger: every destiny was reached by turn 3,133, the purse sat at
 * 600 coin with nothing worth buying, and the late game was small chores. Two things change that.
 *
 * **The realm's troubles.** Every TROUBLE_DAYS world days a realm may meet a trouble (famine, flood, bandits on the roads,
 * a sickness, a feud between towns), drawn from the seed on the `trouble` stream for that realm and span, the same for
 * everyone. A player who holds a rank there (or rules it) is called on: they `aid` its towns, one town a day each, until
 * the trouble's need is met. The need grows with the rank held and with each trouble weathered, so the stakes rise over a
 * run. Met in time, it is a deed of service (`steward`, a form of `finish-need`, which the courts count); left unmet when
 * the span ends, it is a deed of neglect that is talked of where it happened (`neglect`, not spread, as a job let down).
 * Nothing here changes the realm, its rulers or anyone in it: the trouble is a pure function of the seed and the day, and
 * only the player's own deeds and record change.
 *
 * **Great works.** In a town of the home country, coin can raise something that stays: a well, a school, a granary, a
 * bridge, a hall, a paved road (`raise <work>`), each once a town, for everyone (a prop on `works:<town>`). It is ready
 * RAISE_DAYS world days later, is shown in the square from then, pleases the town's people of the cast, is told as a deed
 * (`endow`), and helps against the trouble it answers: aid given in a town whose work answers the trouble counts twice.
 * It offers itself among the other ways on to a player with its price twice over.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { poolHooks, readyHooks, towardHooks, type Offer } from '../engine/next.js';
import { worldDay } from '../engine/calendar.js';
import { draw } from '../engine/streams.js';
import { compass, fill } from '../engine/text.js';
import { localCurrency, money, pay, playerAccount, worthIn } from '../engine/economy.js';
import { like } from '../engine/opinion.js';
import { recordDeed } from '../engine/rumours.js';
import { journalAdd } from '../engine/life.js';
import { circuitDrawn } from './circuit.js';
import { castTown } from './cast.js';

export const REALM_TROUBLE_V = 51, WORKS_V = 51;
/** A trouble's span in world days, the chance a span brings one, and the need: its base, a rank's worth, each one weathered. */
export const TROUBLE_DAYS = 6, TROUBLE_CHANCE = 0.55, NEED_BASE = 2, NEED_RANK = 1, NEED_GROW = 1, NEED_MAX = 9;
/** Turns an aid takes, the fatigue it costs, and the coin a famine's aid costs a rank held. */
export const AID_TURNS = 3, AID_TIRE = 6, FAMINE_COIN = 6, AID_LIKE = 3;
/** World days a great work takes to raise, and how much the town's people think better of the one who raised it. */
export const RAISE_DAYS = 2, RAISE_LIKE = 6;

export type TroubleKind = 'famine' | 'flood' | 'bandits' | 'sickness' | 'feud';
const KINDS: TroubleKind[] = ['famine', 'flood', 'bandits', 'sickness', 'feud'];
/** The great works, cheapest first, and the trouble each answers. */
export const WORKS: { id: string; cost: number; answers: TroubleKind }[] = [
  { id: 'well', cost: 60, answers: 'sickness' },
  { id: 'school', cost: 110, answers: 'feud' },
  { id: 'granary', cost: 150, answers: 'famine' },
  { id: 'bridge', cost: 200, answers: 'flood' },
  { id: 'hall', cost: 260, answers: 'feud' },
  { id: 'road', cost: 340, answers: 'bandits' },
];

interface Realmish { id: string; name: string; v: number }
interface TroubleRec { end?: number; need: number; done: number; met?: boolean; told?: boolean; failed?: boolean; aided: string[]; kind: TroubleKind; realm: string; name: string }
interface RealmState { troubles?: Record<string, TroubleRec>; weathered?: number }
const st = (c: GameContext): RealmState => ((c.player as { realmState?: RealmState }).realmState ??= {});
// (round 41's scorer: "1 more days of help would see it through", six times a run; the system is new at 51, so no gate)
const phrase = (c: GameContext, id: string, f: Record<string, string>) => fill(c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? '', f)
  .replace(/\b1 more days\b/g, 'one more day').replace(/\b1 days left\b/g, 'a day left');
const today = (c: GameContext) => Math.floor(worldDay(c.clock.now()));
const spanOf = (day: number) => Math.floor(day / TROUBLE_DAYS);

/** The realm a place lies in. */
function realmAt(c: GameContext, x: number, y: number): Realmish {
  const R = c.world.society.regionSociety(...c.world.regionCoords(x, y)).realm as unknown as Realmish;
  return R;
}
/** The rank the player holds in a realm (a ruler counts as four). */
function rankHeld(c: GameContext, realm: string): number {
  if (c.player.rules === realm) return 4;
  return (c.player as { honours?: Record<string, number> }).honours?.[realm] ?? 0;
}
/** The trouble a realm meets in a span, if any: a pure function of the seed, the realm and the span. */
export function troubleOf(c: GameContext, realm: string, span: number): TroubleKind | null {
  // (toward a 10, second plan, item 2: a realm the player rules meets a trouble most of its shorter spans, its own draw)
  const key = ruling(c, realm) ? 'ruled:' + realm + ':' + span : realm + ':' + span;
  if (draw(c.world.S, 'trouble', key, 'comes') >= (ruling(c, realm) ? RULED_CHANCE : TROUBLE_CHANCE)) return null;
  return KINDS[Math.floor(draw(c.world.S, 'trouble', key, 'kind') * KINDS.length)]!;
}
/** Toward a 10, second plan, item 2: ruling is the late game. A ruled realm's troubles come every RULED_DAYS days, most
 * spans; and a great work raised in a town of the realm you rule is paid half from the treasury. */
export const RULED_V = 51, RULED_DAYS = 2, RULED_CHANCE = 0.8;
const ruling = (c: GameContext, realm: string) => c.version >= RULED_V && c.player.rules === realm;
/** The span a realm's troubles are counted in, for this player (shorter where they rule). */
const spanFor = (c: GameContext, realm: string, day: number) => Math.floor(day / (ruling(c, realm) ? RULED_DAYS : TROUBLE_DAYS));
/** The realms the player holds a rank in. */
const ranked = (c: GameContext) => Object.keys((c.player as { honours?: Record<string, number> }).honours ?? {}).concat(c.player.rules ? [c.player.rules] : []).filter((r, i, a) => a.indexOf(r) === i && rankHeld(c, r) > 0);

/** The trouble the player is called on for now in a realm, made a record when first seen (the need fixed then). */
function troubleNow(c: GameContext, realm: string): TroubleRec | null {
  if (c.version < REALM_TROUBLE_V || rankHeld(c, realm) <= 0) return null;
  const span = spanFor(c, realm, today(c)), kind = troubleOf(c, realm, span);
  if (!kind) return null;
  const s = st(c), key = (ruling(c, realm) ? 'ruled:' : '') + realm + ':' + span, T = (s.troubles ??= {});
  if (!T[key]) {
    const need = Math.min(NEED_MAX, NEED_BASE + NEED_RANK * rankHeld(c, realm) + NEED_GROW * (s.weathered ?? 0));
    const len = ruling(c, realm) ? RULED_DAYS : TROUBLE_DAYS;
    T[key] = { need: ruling(c, realm) ? Math.min(need, NEED_BASE + 2 + (s.weathered ?? 0)) : need, done: 0, aided: [], kind, realm, name: realmName(c, realm), end: (span + 1) * len };
  }
  return T[key]!;
}
function realmName(c: GameContext, realm: string): string {
  const [bx, by] = realm.split(',').map(Number) as [number, number];
  return (c.world.society.realmAt(bx, by) as unknown as Realmish).name;
}
/** A great work raised in a town, and whether it stands yet. */
function workIn(c: GameContext, town: string, work: string): { by: string; day: number } | undefined {
  return c.store.prop('works:' + town, work) as { by: string; day: number } | undefined;
}
const standing = (c: GameContext, town: string, work: string) => { const w = workIn(c, town, work); return !!w && today(c) >= w.day + RAISE_DAYS; };

/** In the tick: a trouble that opened, was met or went unmet is told, once each. */
function tick(c: GameContext): Line[] {
  if (c.version < REALM_TROUBLE_V) return [];
  const out: Line[] = [], s = st(c), span = spanOf(today(c));
  for (const realm of ranked(c)) {
    const T = troubleNow(c, realm);
    if (T && !T.told) { T.told = true; out.push({ t: 'event', s: phrase(c, 'trouble.open.' + T.kind, { realm: T.name, need: String(T.need) }) }); }
  }
  for (const [key, T] of Object.entries(s.troubles ?? {})) {
    const sp = Number(key.split(':').pop()), over = T.end !== undefined ? today(c) >= T.end : sp < span;
    if (over && !T.met && !T.failed) {
      T.failed = true;
      recordDeed(c, 'neglect', 'the ' + T.kind + ' in ' + T.name);
      out.push({ t: 'event', s: phrase(c, 'trouble.failed', { realm: T.name, what: phrase(c, 'trouble.word.' + T.kind, {}), done: String(T.done), need: String(T.need) }) });
    }
    if (T.end !== undefined ? today(c) >= T.end + 3 * TROUBLE_DAYS : sp < span - 3) delete s.troubles![key];
  }
  return out;
}

/** The trouble the player could aid here and now, if any. */
function aidHere(c: GameContext): { T: TroubleRec; town: string; twice: boolean } | null {
  const [x, y, z] = c.pos(), rm = c.world.room(x, y, z);
  if (z !== 0 || !rm.settlement) return null;
  const T = troubleNow(c, realmAt(c, x, y).id);
  if (!T || T.met || T.failed) return null;
  const key = rm.settlement.id + ':' + today(c);
  if (T.aided.includes(key)) return null;
  const twice = WORKS.some((w) => w.answers === T.kind && standing(c, rm.settlement!.id, w.id));
  return { T, town: rm.settlement.name, twice };
}
/** Round 33 (generator v51): a famine's aid is offered only when the grain can be paid for. */
export const AID_PAY_V = 51;
function aid(c: GameContext): Line[] {
  if (c.version < REALM_TROUBLE_V) return [{ t: 'text', s: 'Nobody here needs that kind of help.' }];
  const h = aidHere(c);
  if (!h) return [{ t: 'text', s: phrase(c, 'trouble.none', {}) }];
  const { T, town, twice } = h, cur = localCurrency(c);
  if (T.kind === 'famine') {
    const price = FAMINE_COIN * Math.max(1, rankHeld(c, T.realm));
    if (worthIn(c, playerAccount(c.player.id), cur) < price || !pay(c, playerAccount(c.player.id), 'sink:largesse', price, cur, 'famine ' + town + ' ' + today(c))) return [{ t: 'text', s: phrase(c, 'trouble.short', { price: money(price, cur) }) }];
  }
  const rm = c.world.room(...c.pos());
  T.aided.push(rm.settlement!.id + ':' + today(c));
  T.done += twice ? 2 : 1;
  c.player.turn += AID_TURNS;
  const b = c.player.body as unknown as { fatigue?: number } | undefined;
  if (b) b.fatigue = Math.min(100, (b.fatigue ?? 0) + AID_TIRE);
  const a = c.actorHere();
  if (a?.person) like(c, a.id, AID_LIKE);
  const out: Line[] = [{ t: 'event', s: phrase(c, 'trouble.aid.' + T.kind, { town }) + (twice ? ' ' + phrase(c, 'trouble.twice', { town }) : '') }];
  if (T.done >= T.need) {
    T.met = true;
    const s = st(c);
    s.weathered = (s.weathered ?? 0) + 1;
    recordDeed(c, 'finish-need', 'the ' + T.kind + ' in ' + T.name, undefined, 'steward');
    out.push({ t: 'event', s: phrase(c, 'trouble.met.' + T.kind, { realm: T.name }) }, ...journalAdd(c, 'trouble', 'Saw ' + T.name + ' through ' + phrase(c, 'trouble.word.' + T.kind, {}) + '.'));
  } else out.push({ t: 'dim', s: phrase(c, 'trouble.left', { left: String(T.need - T.done), days: String(T.end !== undefined ? Math.max(1, T.end - today(c)) : TROUBLE_DAYS - (today(c) % TROUBLE_DAYS)) }) });
  return out;
}

// in a town of a realm in trouble that the player holds a rank in, and not aided today: aid it (spends turns, and for a
// famine coin, and says so)
readyHooks.push((c): Offer | null => {
  const h = aidHere(c);
  if (!h) return null;
  // (round 33: grain for a famine is offered only when it can be paid for; a run was offered it 47 times it couldn't)
  if (c.version >= AID_PAY_V && h.T.kind === 'famine' && worthIn(c, playerAccount(c.player.id), localCurrency(c)) < FAMINE_COIN * Math.max(1, rankHeld(c, h.T.realm))) return null;
  return { cmd: 'aid', keep: true, say: phrase(c, 'trouble.offer.' + h.T.kind, { town: h.town, left: String(h.T.need - h.T.done) }) + ' You could try: aid.' };
});
// with a trouble open and this town done for the day, the next town of that realm the player knows in the home country
towardHooks.push((c): Offer | null => {
  if (c.version < REALM_TROUBLE_V || c.pos()[2] !== 0) return null;
  const C = circuitDrawn(c);
  if (!C) return null;
  const [x, y] = c.pos(), d = today(c);
  for (const realm of ranked(c)) {
    const T = troubleNow(c, realm);
    if (!T || T.met || T.failed) continue;
    const t = C.towns.filter((w) => realmAt(c, w.x, w.y).id === realm && !T.aided.includes(w.id + ':' + d))
      .sort((a, b) => Math.abs(a.x - x) + Math.abs(a.y - y) - (Math.abs(b.x - x) + Math.abs(b.y - y)))[0];
    if (!t || (t.x === x && t.y === y)) continue;
    const cmd = 'travel to ' + t.name.toLowerCase();
    return { cmd, about: 'set:' + t.id, to: t.name, say: phrase(c, 'trouble.way', { town: t.name, dir: compass(t.x - x, t.y - y), what: phrase(c, 'trouble.word.' + T.kind, {}) }) + ' You could try: ' + cmd + '.' };
  }
  return null;
});

/** The town of the home country here, if any. */
function homeTown(c: GameContext): { id: string; name: string } | null {
  const C = circuitDrawn(c), [x, y, z] = c.pos(), rm = c.world.room(x, y, z);
  if (!C || z !== 0 || !rm.settlement || !C.towns.some((t) => t.id === rm.settlement!.id)) return null;
  return { id: rm.settlement.id, name: rm.settlement.name };
}
/** The next great work this town lacks, cheapest first. */
const nextWork = (c: GameContext, town: string) => WORKS.find((w) => !workIn(c, town, w.id));
function raise(c: GameContext, text: string): Line[] {
  if (c.version < WORKS_V) return [{ t: 'text', s: 'There is nothing here to raise.' }];
  const town = homeTown(c);
  if (!town) return [{ t: 'text', s: phrase(c, 'works.where', {}) }];
  const w = text ? WORKS.find((x) => text.toLowerCase().includes(x.id)) : nextWork(c, town.id);
  if (!w) return [{ t: 'text', s: phrase(c, text ? 'works.unknown' : 'works.all', { town: town.name }) }];
  if (workIn(c, town.id, w.id)) return [{ t: 'text', s: phrase(c, 'works.have', { town: town.name, work: phrase(c, 'works.word.' + w.id, {}) }) }];
  const cur = localCurrency(c), [tx, ty] = c.pos(), cost = ruling(c, realmAt(c, tx, ty).id) ? Math.ceil(w.cost / 2) : w.cost;
  if (worthIn(c, playerAccount(c.player.id), cur) < cost || !pay(c, playerAccount(c.player.id), 'sink:largesse', cost, cur, 'raise ' + w.id + ' ' + town.id)) return [{ t: 'text', s: phrase(c, 'works.short', { work: phrase(c, 'works.word.' + w.id, {}), price: money(cost, cur) }) }];
  c.record({ op: 'set', id: 'works:' + town.id, prop: w.id, value: { by: c.player.id, day: today(c) } });
  const C = circuitDrawn(c)!;
  for (const id of C.cast) if (castTown(c, C, id)?.id === town.id) like(c, id, RAISE_LIKE);
  recordDeed(c, 'endow', phrase(c, 'works.word.' + w.id, {}) + ' for ' + town.name);
  c.player.turn += 1;
  return [{ t: 'event', s: phrase(c, 'works.begun.' + w.id, { town: town.name, price: money(cost, cur), days: String(RAISE_DAYS) }) + (cost < w.cost ? ' ' + phrase(c, 'works.treasury', {}) : '') }, ...journalAdd(c, 'endow', 'Raised ' + phrase(c, 'works.word.' + w.id, {}) + ' for ' + town.name + '.')];
}
// the next great work this town lacks, among the other ways on, to a player with its price twice over
poolHooks.push((c): (Offer | null)[] => {
  if (c.version < WORKS_V) return [];
  const town = homeTown(c);
  if (!town) return [];
  const w = nextWork(c, town.id), cur = localCurrency(c);
  if (!w || worthIn(c, playerAccount(c.player.id), cur) < w.cost * 2) return [];
  return [{ cmd: 'raise ' + w.id, say: phrase(c, 'works.offer', { town: town.name, work: phrase(c, 'works.word.' + w.id, {}), price: money(w.cost, cur) }) }];
});

export const realmSystem: System = {
  id: 'realm',
  description: 'Stakes that rise (version 51): the realm\'s troubles for those of rank, and great works raised with coin.',
  actions: { aid: (c) => aid(c), raise: (c, i) => raise(c, i.text ?? '') },
  tick: (c) => tick(c),
  // a town's great works stand to be seen in its square
  present: (c) => {
    if (c.version < WORKS_V) return [];
    const [x, y, z] = c.pos(), rm = c.world.room(x, y, z);
    if (z !== 0 || !rm.settlement?.square) return [];
    const up = WORKS.filter((w) => standing(c, rm.settlement!.id, w.id));
    if (!up.length) return [];
    const mine = up.filter((w) => workIn(c, rm.settlement!.id, w.id)!.by === c.player.id);
    return [{ t: 'dim', s: phrase(c, 'works.stand', { town: rm.settlement.name, works: up.map((w) => phrase(c, 'works.word.' + w.id, {})).join(', ').replace(/, ([^,]*)$/, ' and $1'), mine: mine.length ? phrase(c, 'works.mine', {}) : '' }).replace(/ +\./, '.') }];
  },
};
