/**
 * Powers (stage 5): spells from power sources, books that teach them, hacking,
 * portals, wishes, the gods, blessings and curses, and conversions.
 *
 * Every rule here reads packs: a spell is an entry in packs/spells naming its
 * source, cost and effect; a hack is a rule over tags (packs/hacks); a wish is a
 * query checked against kinds, tags and states, priced by how far it strays
 * from what the place would make and by what it is worth; a god is drawn from
 * packs/domains and packs/temperaments. Things a power makes come from named
 * faucets (`faucet:wish`, `faucet:hack`), and coin is never one of them.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { KindDef, GenreDef } from '../engine/types.js';
import type { Thing } from '../engine/world.js';
import type { ConversionDef, CurseDef, Deity, DomainDef, HackDef, PortalDef, SourceDef, SpellDef, TemperamentDef } from '../engine/powers.js';
import { POWERS_V, powerHooks } from '../engine/powers.js';
import { loreHooks } from '../engine/lore.js';
import { available, spend, gain, regen, afflict, liftable, liftCurse, blocked, poolMax, holders, v5 } from '../engine/powerplay.js';
import { check, practise, skillLevel } from '../engine/body.js';
import { ensureLife, heal, stats, journalAdd } from '../engine/life.js';
import { recordDeed } from '../engine/rumours.js';
import { breakLaw, reveal } from './society.js';
import { creaturesHere, findCreature, strike, engage } from './combat.js';
import { applyRule } from './actions.js';
import { isLocked } from './gear.js';
import { draw } from '../engine/streams.js';
import { realMsFor } from '../engine/clock.js';
import { cap, list, an } from '../engine/text.js';
import { pay, playerAccount, money, worth, localCurrency } from '../engine/economy.js';
/** Version 29: a coin from the purse can be offered at a shrine. */
export const COIN_OFFER_V = 29;
import { kindTags } from '../engine/world.js';
import { nextHooks, NEXT_V, HELP_TAP_V, MIDDLE_TURNS, call } from '../engine/next.js';
import { phraseOf } from '../engine/life.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const NOT_YET = 'Nothing happens.';

// ---------- spells ----------
/** Spells a character knows: their role's, and any they studied or were taught. */
export function spellsOf(c: GameContext): SpellDef[] {
  const reg = c.registry, ids = new Set<string>();
  const R = c.player.role ? reg.get<{ spells?: string[] } & import('../engine/packs.js').Entry>('roles', c.player.role) : undefined;
  for (const s of R?.spells ?? []) ids.add(s);
  for (const s of c.player.unlocked?.spells ?? []) ids.add(s);
  return [...ids].map((id) => reg.get<SpellDef>('spells', id)).filter((s): s is NonNullable<typeof s> => !!s);
}
/** Why a source won't answer here (the place, or a curse), or null. */
function sourceBlocked(c: GameContext, src: string): string | null {
  const [x, y] = c.pos();
  const f = c.world.powers.sourceFails(src, x, y);
  if (f) return f;
  const C = blocked(c, src);
  return C ? 'The curse of ' + C.word + ' stops you.' : null;
}

/** A thing in reach by words (room or carried). */
function thingIn(c: GameContext, words: string[]): Thing | null {
  if (!words.length) return null;
  const r = c.resolve(words, c.scope());
  return 'err' in r ? null : r.list[0]!.o;
}

function cast(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say(NOT_YET);
  const got = castSpell(c, i);
  if (got) return got;
  const mine = spellsOf(c), text = i.text.toLowerCase().trim();
  if (!mine.length) return say('You know no spells. Find a teacher, or study a book of power.');
  return say(text ? 'You don\'t know a spell called ' + text + '. You know ' + list(mine.map((s) => s.word)) + '.' : 'Cast what? You know ' + list(mine.map((s) => s.word)) + '.');
}

/** Cast a spell named at the start of the text. Null if the text names no spell they know. */
export function castSpell(c: GameContext, i: Intent): Line[] | null {
  if (!v5(c)) return null;
  const b = ensureLife(c);
  const text = i.text.toLowerCase().trim().replace(/^(a |the )/, '');
  const mine = spellsOf(c);
  let Sp: SpellDef | undefined, rest = '', best = 0;
  for (const s of mine) for (const w of [s.word, ...s.words]) if ((text === w || text.startsWith(w + ' ')) && w.length > best) { Sp = s; best = w.length; rest = text.slice(w.length).trim(); }
  if (!Sp) return null;
  const ready = c.player.cool?.['spell:' + Sp.id] ?? 0;
  if (ready > c.player.turn) return say('You need a moment before you can cast ' + Sp.word + ' again.');
  const why = sourceBlocked(c, Sp.power);
  if (why) return say(why);
  const words = rest.split(/\s+/).filter((w) => w && !c.parser.filler.has(w) && w !== 'on' && w !== 'at');
  const e = Sp.effect;
  // the target: a creature for harm or calm, a thing for rules and locks
  const k = e.damage || e.calm ? findCreature(c, words) : null;
  const o = !k && (e.rule || e.unlock) ? thingIn(c, words) : null;
  if ((e.damage || e.calm) && !k && !(e.rule && o) && !e.area) return say('There is nothing here to cast ' + Sp.word + ' on.');
  if (!e.damage && !e.calm && (e.rule || e.unlock) && !o) return say('Cast ' + Sp.word + ' on what?');
  if (e.only && k && !e.only.some((t) => (k.def.tags ?? []).includes(t))) return say(cap(Sp.word) + ' has no hold on the ' + k.def.word + '.');
  // strangeness bends the rules a little: a spell here can cost more than it should
  const [x, y] = c.pos();
  const strange = (c.world.genres.axes(x, y) as unknown as Record<string, number>).strangeness ?? 0;
  const bend = strange > 1 && draw(c.world.S, 'bend', c.player.id, 'turn:' + c.player.turn) < (strange - 1) / 2;
  const cost = Sp.cost + (bend ? 1 : 0);
  if (!spend(c, Sp.power, cost)) return say('You haven\'t the ' + (c.registry.get<SourceDef>('sources', Sp.power)?.word ?? Sp.power) + ' for that just now (it needs ' + cost + ').');
  (c.player.cool ??= {})['spell:' + Sp.id] = c.player.turn + Sp.cooldown;
  const S = c.registry.require<SourceDef>('sources', Sp.power);
  const out: Line[] = [{ t: 'text', s: Sp.text }];
  if (bend) out.push({ t: 'dim', s: 'The strangeness here tugs at the spell, and it takes more out of you than it should.' });
  if (Sp.deed) { recordDeed(c, Sp.deed, Sp.word); out.push(...breakLaw(c, Sp.deed, 'the law against spells')); }
  reveal(c);
  const skill = S.skill ?? 'power';
  if (e.heal) { const n = heal(c, e.heal + Math.floor((stats(c)[Sp.stat] ?? 2) / 2)); out.push({ t: 'text', s: n ? 'You feel better.' : 'You were not hurt.' }); }
  if (e.grants) (c.player.buffs ??= {})[e.grants] = c.player.turn + (e.turns ?? 10);
  if (e.reveal) out.push(...scan(c));
  if (e.unlock && o) {
    if (isLocked(c, o)) { c.record({ op: 'set', id: o.id, prop: 'locked', value: false }); out.push({ t: 'text', s: 'The ' + o.name + ' clicks open.' }); }
    else out.push({ t: 'dim', s: 'The ' + o.name + ' was not locked.' });
  }
  if (e.rule && o) {
    const sc = c.scope().find((s2) => s2.o.id === o.id);
    if (sc) out.push(...applyRule(c, e.rule, sc, Sp.word));
  }
  if (e.calm && k) {
    c.record({ op: 'set', id: k.id, prop: 'angry', value: null });
    c.record({ op: 'set', id: k.id, prop: 'calm', value: c.clock.now() + realMsFor(60) });
    out.push({ t: 'text', s: 'The ' + k.def.word + ' settles and loses interest in you.' });
  }
  if (e.damage) {
    const targets = e.area ? creaturesHere(c).slice(0, 3) : k ? [k] : [];
    for (const t of targets) {
      if (e.only && !e.only.some((tag) => (t.def.tags ?? []).includes(tag))) continue;
      out.push(...strike(c, t, e.damage, e.type ?? 'arcane', Sp.stat, skill, 'spell:' + Sp.id, 1));
      if (c.player.ended) break;
    }
  } else practise(c.registry, c.player, skill);
  void b;
  return out;
}

/** A sweep of the room and the country round about: creatures here, and the places near enough to name. */
function scan(c: GameContext): Line[] {
  const [x, y] = c.pos();
  const ks = creaturesHere(c);
  const near = c.world.places.near(x, y, 1).filter((e) => e.d > 0 && e.d < 40).slice(0, 3);
  c.learn(near.map((e) => e.id));
  const out: Line[] = [{ t: 'text', s: ks.length ? 'It picks out ' + list(ks.map((k) => an(k.def.word))) + ' here.' : 'Nothing living moves here but you.' }];
  if (near.length) out.push({ t: 'dim', s: 'Further out: ' + list(near.map((e) => e.name)) + '.' });
  return out;
}

function spells(c: GameContext): Line[] {
  if (!v5(c)) return say('You know no spells.');
  ensureLife(c);
  const mine = spellsOf(c), out: Line[] = [];
  out.push({ t: 'title', s: 'Your powers' });
  for (const S of c.registry.all<SourceDef>('sources')) {
    const have = available(c, S.id), why = sourceBlocked(c, S.id);
    const max = S.pool ? poolMax(c, S.id) : holders(c, S.id).reduce((n, h) => n + (c.world.kindDef(h.o.kind).power?.[S.id] ?? 0), 0);
    if (!max && !mine.some((s) => s.power === S.id)) continue;
    out.push({ t: 'dim', s: cap(S.word) + ': ' + have + ' of ' + max + '. ' + (why ?? S.works) });
  }
  if (!mine.length) out.push({ t: 'text', s: 'You know no spells yet. A teacher of the right trade, or a book of power, can show you one.' });
  else for (const s of mine) out.push({ t: 'text', s: cap(s.word) + ' (' + s.cost + ' ' + (c.registry.get<SourceDef>('sources', s.power)?.word ?? s.power) + ').' });
  for (const [id, until] of Object.entries(c.player.afflictions ?? {})) {
    const C = c.registry.get<CurseDef>('curses', id);
    if (C && until > c.clock.now()) out.push({ t: 'dim', s: (C.kind === 'blessing' ? 'Blessed with ' : 'Cursed with ') + C.word + '.' });
  }
  return out;
}

function study(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say(NOT_YET);
  ensureLife(c);
  const r = c.resolve(i.object, c.scope());
  if ('err' in r) return say(r.err);
  const o = r.list[0]!.o, K = c.world.kindDef(o.kind);
  const other = powerHooks.study?.(c, o);
  if (other) return other;
  if (!K.teaches) return say('There is nothing to learn from the ' + o.name + '.');
  if (c.store.prop(o.id, 'studied:' + c.player.id)) return say('You have learned all you can from the ' + o.name + '.');
  const known = new Set(spellsOf(c).map((s) => s.id));
  const can = c.registry.at<SpellDef>('spells', POWERS_V).filter((s) => s.power === K.teaches && !known.has(s.id));
  if (!can.length) return say('You already know every spell in the ' + o.name + '.');
  // the easiest spell you don't know; mind and lore against its cost
  const Sp = [...can].sort((a, b) => a.cost - b.cost || (a.id < b.id ? -1 : 1))[0]!;
  const st = stats(c);
  const roll = check(c.world.S, c.player.id, 'study:' + o.id, c.player.turn, (st.mind ?? 2) + skillLevel(c.registry, c.player, 'lore'), 4 + Sp.cost);
  if (c.version >= BOOK_V) pored(c)[o.kind] = c.player.turn;
  c.player.turn += 3;
  practise(c.registry, c.player, 'lore');
  if (!roll.ok) return say('You pore over the ' + o.name + ' for hours, but ' + Sp.word + ' won\'t come clear. Perhaps another day.');
  const u = (c.player.unlocked ??= {});
  u.spells = [...new Set([...(u.spells ?? []), Sp.id])];
  c.record({ op: 'set', id: o.id, prop: 'studied:' + c.player.id, value: true });
  return [{ t: 'text', s: 'You study the ' + o.name + ' until the words make sense. You can cast ' + Sp.word + ' now.' }, ...journalAdd(c, 'learn', 'Learned the spell ' + Sp.word + ' from ' + an(o.noun) + '.')];
}

// ---------- hacking ----------
/** Hacking skill, counting other skills that convert into it (packs/conversions). */
export function hackingLevel(c: GameContext): number {
  let best = skillLevel(c.registry, c.player, 'hacking');
  for (const C of c.registry.all<ConversionDef>('conversions')) {
    if (C.to !== 'skill:hacking' || !C.from.startsWith('skill:')) continue;
    best = Math.max(best, Math.floor(skillLevel(c.registry, c.player, C.from.slice(6)) * C.rate));
  }
  return best;
}

function hack(c: GameContext, i: Intent): Line[] { return hackIt(c, i, false) ?? []; }
/** Hack a machine or a networked thing. Quiet: null when there is nothing here to hack (for `hack` as a word of `cut`). */
function hackIt(c: GameContext, i: Intent, quiet: boolean): Line[] | null {
  if (!v5(c)) return quiet ? null : say(NOT_YET);
  ensureLife(c);
  const day = Math.floor(c.clock.now() / (2 * 60 * 60 * 1000));
  const hacks = c.registry.all<HackDef>('hacks');
  // a machine creature, or a thing
  const k = findCreature(c, i.object);
  const kOk = k && (k.def.tags ?? []).includes('machine') && i.object.length ? k : null;
  const o = kOk ? null : thingIn(c, i.object);
  if (!kOk && !o) return quiet ? null : say(i.object.length ? 'There is nothing like that here to hack.' : 'Hack what?');
  const tags = kOk ? kOk.def.tags ?? [] : o!.tags;
  const H = hacks.find((h) => h.needs.every((t) => tags.includes(t)) && (!h.locked || (o && isLocked(c, o))));
  const name = kOk ? kOk.def.word : o!.name;
  if (!H) return quiet ? null : say('The ' + name + ' has nothing you can get into.');
  const id = kOk ? kOk.id : o!.id;
  if (c.store.prop(id, 'lockout:' + c.player.id) === day) return say('The ' + name + ' has locked you out. Try again tomorrow.');
  reveal(c);
  const roll = check(c.world.S, c.player.id, 'hack:' + id, c.player.turn, hackingLevel(c) + (stats(c).mind ?? 2), H.difficulty);
  practise(c.registry, c.player, 'hacking');
  recordDeed(c, 'hack', name);
  const law = breakLaw(c, 'hack', 'the law on machines');
  if (!roll.ok) {
    c.record({ op: 'set', id, prop: 'lockout:' + c.player.id, value: day });
    if (kOk) engage(c, kOk);
    return say(H.fail.replace('{name}', name)).concat(law);
  }
  const out: Line[] = [{ t: 'text', s: H.text.replace('{name}', name) }];
  if (H.effect === 'unlock' && o) c.record({ op: 'set', id: o.id, prop: 'locked', value: false });
  if (H.effect === 'reveal') out.push(...scan(c));
  if (H.effect === 'dispense' && o) {
    const K = c.world.kindDef(o.kind), kinds = K.container?.holds ?? [];
    const sid = 'hack:' + o.id + ':' + day;
    if (!kinds.length || c.store.spawn(sid)) out.push({ t: 'dim', s: 'It has nothing left to give today.' });
    else {
      const kind = kinds[Math.floor(draw(c.world.S, 'hack', o.id, 'day:' + day) * kinds.length)]!;
      c.record({ op: 'spawn', id: sid, kind, at: c.key(), v: c.version, source: 'faucet:hack' });
      out.push({ t: 'dim', s: cap(an(kind)) + ' lies in the tray.' });
    }
  }
  if (H.effect === 'shutdown' && kOk) {
    c.record({ op: 'set', id: kOk.id, prop: 'angry', value: null });
    c.record({ op: 'set', id: kOk.id, prop: 'held', value: { at: c.key(), until: c.clock.now() + realMsFor(6 * 60) } });
    c.record({ op: 'set', id: kOk.id, prop: 'off', value: c.clock.now() + realMsFor(6 * 60) });
  }
  out.push(...(powerHooks.hacked?.(c, H.effect, o?.id ?? null) ?? []));
  return out.concat(law);
}

// ---------- portals ----------
/** Where a portal leads; found the first time anyone steps through, then written down for good. */
export function portalFar(c: GameContext, o: Thing): [number, number, number] | null {
  const back = c.store.prop(o.id, 'leadsTo');
  if (Array.isArray(back)) return back as [number, number, number];
  const P = c.registry.all<PortalDef>('portals').find((p) => p.kind === o.kind);
  if (!P) return null;
  const [x, y] = o.id.split('#')[0]!.split(',').map(Number) as [number, number];
  const [fx, fy] = c.world.powers.farEnd('portal@' + x + ',' + y, P);
  const to: [number, number, number] = [fx, fy, 0];
  c.record({ op: 'set', id: o.id, prop: 'leadsTo', value: to });
  // the far end gets a way home: a twin of the portal, from the portal faucet
  const twin = 'portal-back:' + o.id;
  if (!c.store.spawn(twin)) {
    c.record({ op: 'spawn', id: twin, kind: o.kind, at: fx + ',' + fy + ',0', v: c.version, source: 'faucet:portal' });
    c.record({ op: 'set', id: twin, prop: 'leadsTo', value: o.id.split('#')[0]!.split(',').map(Number) });
  }
  return to;
}

function traverse(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say(NOT_YET);
  const here = c.roomThings(c.key()).filter((o) => o.tags.includes('portal'));
  const o = i.object.length ? thingIn(c, i.object) : here[0] ?? null;
  if (!o || !o.tags.includes('portal')) return say(o ? 'The ' + o.name + ' leads nowhere.' : 'There is no way through anything here.');
  const P = c.registry.all<PortalDef>('portals').find((p) => p.kind === o.kind);
  if (!P) return say('The ' + o.name + ' leads nowhere.');
  // the twin at the far end is the way home, and it stays open for whoever came through
  if (P.cost && !o.id.startsWith('portal-back:')) {
    const why = sourceBlocked(c, P.cost.source);
    if (why) return say('The ' + o.name + ' stays shut. ' + why);
    if (!spend(c, P.cost.source, P.cost.amount)) return say('The ' + o.name + ' needs ' + P.cost.amount + ' ' + (c.registry.get<SourceDef>('sources', P.cost.source)?.word ?? P.cost.source) + ' to open, and you haven\'t got it.');
  }
  const to = portalFar(c, o);
  if (!to) return say('The ' + o.name + ' leads nowhere.');
  recordDeed(c, 'traverse', 'the ' + o.noun);
  c.player.pos = [...to];
  c.player.seen[c.key()] = 1;
  c.q('portal(' + o.id + ' → ' + c.key() + ')');
  // the first breath of the far place is its genre's own, so you know at once where the portal set you down
  const far = c.world.room(to[0], to[1], 0);
  const G = far.genre ? c.registry.get<GenreDef>('genres', far.genre) : null;
  const first = G && G.air.length && !far.air ? G.air[Math.floor(draw(c.world.S, 'portal', o.id, 'first-air') * G.air.length)]! : null;
  const out: Line[] = [{ t: 'text', s: P.arrive + (first ? ' ' + first : '') }, ...journalAdd(c, 'portal', 'Stepped through ' + an(o.noun) + ' to ' + c.world.regionOf(to[0], to[1]).name + '.')];
  return out.concat(c.describe(true));
}

// ---------- wishes ----------
/** How far a kind strays from what this place would make: tags that need an axis the place lacks. */
const AXIS_OF: Record<string, string> = { tech: 'tech', machine: 'tech', magic: 'magic', holy: 'divinity', strange: 'strangeness' };
export function wishCost(c: GameContext, K: KindDef, x: number, y: number): number {
  const a = c.world.genres.axes(x, y) as unknown as Record<string, number>;
  const { tags } = kindTags(c.registry, K);
  let stray = 0;
  for (const t of tags) { const ax = AXIS_OF[t]; if (ax) stray += Math.max(0, Math.ceil(1 - (a[ax] ?? 0))); }
  return 1 + stray + Math.floor(worth(c.registry, K, tags) / 15);
}
const FORBIDDEN = ['currency', 'coin', 'unique', 'artifact'];

/**
 * A wish is a query: "for <kind>", "<thing> open|unlocked", or "to be at <place>".
 * It is checked against kinds, tags and places, priced, and granted literally,
 * or refused with the rule that stopped it. The same wish in the same place
 * with the same granter always gets the same answer.
 */
export function wish(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('You wish. Nothing happens.');
  const g = c.scope().map((s) => s.o).find((o) => o.tags.includes('wish-granting'));
  if (!g) return say('You wish, but there is nothing here to hear it.');
  const left = (c.store.prop(g.id, 'power') as number | undefined) ?? c.world.kindDef(g.kind).wishes ?? 0;
  if (left <= 0) return say('The ' + g.name + ' is spent. Nothing happens.');
  const text = i.text.toLowerCase().trim().replace(/^(i wish |wish )/, '');
  const [x, y] = c.pos();
  const grant = (cost: number, lines: Line[]) => {
    c.record({ op: 'set', id: g.id, prop: 'power', value: left - cost });
    c.q('wish(' + g.id + ', cost ' + cost + ', left ' + (left - cost) + ')');
    recordDeed(c, 'wish', 'the ' + g.noun);
    return lines.concat(left - cost <= 0 ? [{ t: 'dim', s: 'The ' + g.name + ' goes dull. It has nothing left.' }] : []);
  };
  const beyond = (cost: number) => say('The ' + g.name + ' strains, but that wish is beyond what it has left (it would take ' + cost + ', and it has ' + left + ').');
  // travel: to be at a place they know
  const tm = /^(?:to be |to go |i was )?(?:at|in|to|back at|home)\s*(.*)$/.exec(text);
  if (tm && /^(to be|to go|i was)/.test(text)) {
    const words = tm[1]!.split(/\s+/).filter((w) => w && !c.parser.filler.has(w));
    const known = c.world.places.near(x, y, 4).filter((e) => (c.player.known?.[e.id] || c.player.seen[e.x + ',' + e.y + ',0']) && e.d > 0);
    const e = words.length ? known.find((k) => words.every((w) => k.words.includes(w) || k.name.toLowerCase().includes(w))) : undefined;
    if (!e) return say('The ' + g.name + ' can only take you somewhere you know of, near enough to name.');
    const cost = 1 + Math.floor(e.d / 32);
    if (cost > left) return beyond(cost);
    c.player.pos = [e.x, e.y, 0];
    c.player.seen[c.key()] = 1;
    return grant(cost, [{ t: 'text', s: 'The world folds, and you are at ' + e.name + '.' }, ...c.describe(true)]);
  }
  // alter: a thing here open or in a state
  const am = /^(?:the )?(.+?) (?:to be |were |was |be )?(open|unlocked|[a-z]+)$/.exec(text);
  if (am && !/^for /.test(text)) {
    const o = thingIn(c, am[1]!.split(/\s+/).filter((w) => !c.parser.filler.has(w)));
    if (o) {
      const want = am[2]!;
      if (want === 'open' || want === 'unlocked') {
        if (!isLocked(c, o)) return say('The ' + o.name + ' is not locked. The ' + g.name + ' waits.');
        if (1 > left) return beyond(1);
        c.record({ op: 'set', id: o.id, prop: 'locked', value: false });
        return grant(1, say('The ' + o.name + ' unlocks.'));
      }
      const St = c.registry.all<{ word?: string; adds?: string[] } & import('../engine/packs.js').Entry>('states').find((s) => s.id === want || s.word === want);
      if (!St) return say('The ' + g.name + ' does not know how to make a thing ' + want + '.');
      const cost = 2;
      if (cost > left) return beyond(cost);
      c.record({ op: 'set', id: o.id, prop: 'state', value: St.id });
      return grant(cost, say('The ' + o.name + ' is ' + (St.word ?? St.id) + ' now.'));
    }
  }
  // create: one thing of a kind, made exactly as the world would make it
  const what = text.replace(/^for /, '').replace(/^(a |an |some |the )/, '').trim();
  if (!what) return say('Wish for what? For a thing, for a thing to be open, or to be somewhere you know.');
  if (/\b(gold|money|coins?|cash|credits?|wealth|riches)\b/.test(what)) return say('The ' + g.name + ' will not make money. Coin comes only from work and trade.');
  if (/\b(more wishes|wishes)\b/.test(what)) return say('The ' + g.name + ' will not grant more wishes. Nothing can.');
  const kinds = c.registry.at<KindDef>('kinds', c.version);
  const K = kinds.find((k) => k.id === what) ?? kinds.find((k) => what.endsWith(k.id)) ?? kinds.find((k) => k.id.split(' ').includes(what));
  if (!K) return say('The ' + g.name + ' does not know of any ' + what + '.');
  if ((K.tags ?? []).some((t) => FORBIDDEN.includes(t))) return say('The ' + g.name + ' will not make ' + an(K.id) + '. Some things can only be found.');
  if (!K.portable) return say('The ' + g.name + ' can only make things you could carry.');
  const cost = wishCost(c, K, x, y);
  if (cost > left) return beyond(cost);
  const n = ((c.store.prop(g.id, 'granted') as number | undefined) ?? 0);
  const id = 'wish:' + g.id + ':' + n;
  c.record({ op: 'set', id: g.id, prop: 'granted', value: n + 1 });
  c.record({ op: 'spawn', id, kind: K.id, at: c.key(), v: c.version, source: 'faucet:wish' });
  c.transfer(id, c.key(), c.invKey);
  return grant(cost, say('There is ' + an(K.id) + ' in your hands that was not there before.'));
}

// ---------- the gods ----------
const dayOf = (c: GameContext) => Math.floor(c.clock.now() / (2 * 60 * 60 * 1000));
/** A god's favour toward the player: what was given and taken directly, plus deeds weighed by the god's domains. */
export function favourOf(c: GameContext, g: Deity): number {
  const base = (c.store.prop(g.id, 'favour:' + c.player.id) as number | undefined) ?? 0;
  const weights: Record<string, number> = {};
  for (const d of g.domains) for (const [k, v] of Object.entries(c.registry.require<DomainDef>('domains', d).values)) weights[k] = (weights[k] ?? 0) + v;
  let deeds = 0;
  for (const d of c.store.log) {
    if (d.op !== 'deed' || (d as { who?: string }).who !== c.player.id) continue;
    const D = c.registry.get<{ values: Record<string, number> } & import('../engine/packs.js').Entry>('deeds', (d as { act: string }).act);
    for (const [k, v] of Object.entries(D?.values ?? {})) deeds += (weights[k] ?? 0) * v;
  }
  return Math.round((base + deeds / 4) * 10) / 10;
}

/** Change a god's favour; a blessing comes at 5 and above, a curse at the god's wrath. */
function shift(c: GameContext, g: Deity, by: number): Line[] {
  const T = c.registry.require<TemperamentDef>('temperaments', g.temperament);
  const amt = by >= 0 ? by * T.gain : by * T.loss;
  const before = favourOf(c, g);
  const base = (c.store.prop(g.id, 'favour:' + c.player.id) as number | undefined) ?? 0;
  c.record({ op: 'set', id: g.id, prop: 'favour:' + c.player.id, value: Math.round((base + amt) * 10) / 10 });
  const after = favourOf(c, g);
  const D = c.registry.require<DomainDef>('domains', g.domains[0]!);
  const out: Line[] = [];
  // rivals notice: devotion to one is a slight to the other
  if (by > 0) for (const r of g.rivals) {
    const R = c.world.powers.deity(r);
    if (R && R.temperament === 'jealous') { const rb = (c.store.prop(r, 'favour:' + c.player.id) as number | undefined) ?? 0; c.record({ op: 'set', id: r, prop: 'favour:' + c.player.id, value: rb - 0.5 }); }
  }
  const last = c.store.prop(g.id, 'gift:' + c.player.id) as number | undefined;
  if (after >= 5 && before < 5 || after >= 5 && (last === undefined || dayOf(c) - last >= 10) && by > 0) {
    if (last === undefined || dayOf(c) - last >= 10) {
      c.record({ op: 'set', id: g.id, prop: 'gift:' + c.player.id, value: dayOf(c) });
      out.push({ t: 'event', s: g.name + ' is pleased with you.' }, ...afflict(c, D.blessing));
    }
  }
  if (after <= T.wrath && before > T.wrath) out.push({ t: 'event', s: g.name + ' turns against you.' }, ...afflict(c, D.curse));
  return out;
}

/** The god a prayer is for: one named, the shrine's here, or the region's patron. */
function godFor(c: GameContext, words: string[]): Deity | null {
  const P = c.world.powers;
  if (words.length) {
    const g = P.pantheon().find((d) => words.some((w) => d.name.toLowerCase() === w || d.name.toLowerCase().startsWith(w) && w.length > 2)
      || d.domains.some((x) => words.includes(x)));
    if (g) return g;
  }
  const shrine = c.roomThings(c.key()).find((o) => o.tags.includes('shrine'));
  const sg = shrine ? P.shrineGod(shrine.id) : null;
  if (sg) return sg;
  const [x, y] = c.pos();
  const [rx, ry] = c.world.regionCoords(x, y);
  return P.patronAt(rx, ry);
}

/** Version 48 (round 27, #259): a book of power carried, with a spell in it not yet learned, is offered to study. */
export const BOOK_V = 48, BOOK_AGAIN = 1000;
const pored = (c: GameContext): Record<string, number> => ((c.player as { pored?: Record<string, number> }).pored ??= {});
/** A spell this book could still teach the player, or undefined (a book already learned from teaches no more). */
export function unlearned(c: GameContext, o: Thing): SpellDef | undefined {
  const K = c.world.kindDef(o.kind);
  if (!K.teaches || c.store.prop(o.id, 'studied:' + c.player.id)) return undefined;
  const known = new Set(spellsOf(c).map((s) => s.id));
  return c.registry.at<SpellDef>('spells', POWERS_V).find((s) => s.power === K.teaches && !known.has(s.id));
}
nextHooks.push((c) => {
  // in the middle game, somewhere settled enough to sit for hours over a book (a town, by light), and a kind of book
  // pored over in vain isn't pressed again for a long while
  if (c.version < BOOK_V || c.player.turn < MIDDLE_TURNS || c.lightHere() === 'dark') return null;
  const [x, y, z] = c.pos();
  if (z !== 0 || !c.world.room(x, y, 0).settlement) return null;
  const o = c.inventory().find((t) => !!unlearned(c, t) && c.player.turn - (pored(c)[t.kind] ?? -Infinity) >= BOOK_AGAIN);
  if (!o) return null;
  const cmd = 'learn from ' + call(c, o);
  return { cmd, say: (phraseOf(c, 'book.study') ?? '').replace('{book}', an(o.name)) + ' You could try: ' + cmd + '.' };
});

// version 33: at a shrine, praying is a natural next move (engine/next.ts)
nextHooks.push((c) => {
  if (c.version < NEXT_V || c.lightHere() === 'dark' || !c.roomThings(c.key()).some((o) => o.tags.includes('shrine'))) return null;
  // once a day for each god: a prayer already heard today is not offered again
  const g = godFor(c, []);
  if (!g || c.store.prop(g.id, 'prayed:' + c.player.id) === dayOf(c)) return null;
  // version 44 (issue #119): not where the gods are too far away to hear
  if (c.version >= HELP_TAP_V && c.world.powers.sourceFails('faith', ...c.pos().slice(0, 2) as [number, number])) return null;
  return { cmd: 'pray' };
});

function pray(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('You pray. The silence answers.');
  ensureLife(c);
  const words = i.text.toLowerCase().replace(/^to /, '').split(/\s+/).filter((w) => w && !c.parser.filler.has(w));
  const g = godFor(c, words);
  if (!g) return say('You pray, but no god holds sway here to hear it.');
  const why = c.world.powers.sourceFails('faith', ...c.pos().slice(0, 2) as [number, number]);
  const out: Line[] = [{ t: 'text', s: 'You pray to ' + g.name + ', ' + c.world.powers.titleOf(g, c.world.room(...c.pos()).genre) + '.' }];
  recordDeed(c, 'pray', g.name);
  if (why) return out.concat(say(why, 'dim'));
  // faith comes back with prayer, once a day for each god
  const key = 'prayed:' + c.player.id;
  if (c.store.prop(g.id, key) !== dayOf(c)) {
    c.record({ op: 'set', id: g.id, prop: key, value: dayOf(c) });
    const got = gain(c, 'faith', 3);
    if (got) out.push({ t: 'dim', s: 'Your faith rises by ' + got + '.' });
    // on the god's feast day, prayer counts double
    const feast = loreHooks.feast?.(c, g) ?? false;
    if (feast) out.push({ t: 'dim', s: 'It is ' + g.name + "'s feast day, and your prayer is heard twice over." });
    out.push(...shift(c, g, feast ? 2 : 1));
    out.push(...(powerHooks.prayed?.(c, g, favourOf(c, g)) ?? []));
  } else out.push({ t: 'dim', s: g.name + ' has heard you today already. Another prayer counts from tomorrow.' });
  for (const C of liftable(c, 'pray', [], favourOf(c, g))) out.push(...liftCurse(c, C));
  c.player.turn += 1;
  return out;
}

function offer(c: GameContext, i: Intent): Line[] { return offerIt(c, i, false) ?? []; }
/** Leave a thing for a god. Quiet: null unless there is a shrine here (for `offer` as a word of `give`). */
function offerIt(c: GameContext, i: Intent, quiet: boolean): Line[] | null {
  if (!v5(c)) return quiet ? null : say('There is nobody to offer it to.');
  const shrine = c.roomThings(c.key()).some((t) => t.tags.includes('shrine'));
  if (quiet && !shrine) return null;
  const words = i.object.length ? i.object : i.text.toLowerCase().split(/\s+to\s+/)[0]!.split(/\s+/).filter((w) => w && !c.parser.filler.has(w));
  // version 29: "offer coin" gives a coin from the purse, as a player would expect at a shrine
  if (c.version >= COIN_OFFER_V && shrine && words.length && words.every((w) => /^(?:a|one|some|coins?|money|silver|gold)$/.test(w)) && words.some((w) => /^(?:coins?|money|silver|gold)$/.test(w))) {
    const g0 = godFor(c, []);
    if (!g0) return say('There is no god here to take it.');
    const cur = localCurrency(c);
    if (!pay(c, playerAccount(c.player.id), 'sink:offering', 1, cur, 'offering ' + g0.id)) return say('Your purse is empty.');
    recordDeed(c, 'offer', g0.name);
    return [{ t: 'text', s: 'You leave ' + money(1, cur) + ' at the shrine for ' + g0.name + '.' }, ...shift(c, g0, 0.5)];
  }
  const r = c.resolve(words, c.inventory().map((o) => ({ o, where: 'inv' as const })));
  if ('err' in r) return say(r.err);
  const o = r.list[0]!.o;
  const g = godFor(c, []);
  if (!g) return say('There is no god here to take it.');
  if (!shrine && !liftable(c, 'offer', o.tags).length) return say('You need a shrine to make an offering.');
  if (!c.transfer(o.id, c.invKey, 'offered:' + g.id)) return say('The ' + o.name + ' is gone.');
  const likes = g.domains.flatMap((d) => c.registry.require<DomainDef>('domains', d).likes);
  const liked = o.tags.some((t) => likes.includes(t));
  const K = c.world.kindDef(o.kind);
  const w = worth(c.registry, K, o.tags);
  const out: Line[] = [{ t: 'text', s: 'You leave the ' + o.name + ' for ' + g.name + '.' + (liked ? ' It is the kind of gift ' + g.name + ' likes.' : '') }];
  recordDeed(c, 'offer', g.name);
  out.push(...shift(c, g, (liked ? 2 : 0.5) + Math.min(2, w / 20)));
  for (const C of liftable(c, 'offer', o.tags)) out.push(...liftCurse(c, C));
  return out;
}

function insult(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say('You curse the sky. Nothing happens.');
  const words = i.text.toLowerCase().split(/\s+/).filter((w) => w && !c.parser.filler.has(w) && w !== 'gods' && w !== 'god');
  // a name nobody in this world worships is no god to curse: say so rather than curse the patron by mistake
  if (words.length && !c.world.powers.pantheon().some((d) => words.some((w) => d.name.toLowerCase() === w || d.name.toLowerCase().startsWith(w) && w.length > 2) || d.domains.some((x) => words.includes(x)))) {
    return say('Nobody in this world worships a god called ' + cap(words.join(' ')) + '. "gods" lists the ones they do.');
  }
  const g = godFor(c, words);
  if (!g) return say('You curse, but no god is listening here.');
  recordDeed(c, 'blaspheme', g.name);
  return [{ t: 'text', s: 'You speak ill of ' + g.name + '.' }, ...shift(c, g, -3), ...breakLaw(c, 'blaspheme', 'the law on the gods')];
}

function gods(c: GameContext): Line[] {
  if (!v5(c)) return say('Nobody here talks of gods.');
  const P = c.world.powers, [x, y] = c.pos(), [rx, ry] = c.world.regionCoords(x, y);
  const genre = c.world.room(x, y, 0).genre;
  const here = P.deitiesAt(rx, ry), patron = here[0];
  const out: Line[] = [{ t: 'title', s: 'The gods' }];
  if (patron) out.push({ t: 'text', s: patron.name + ', ' + P.titleOf(patron, genre) + ', holds sway here.' });
  else out.push({ t: 'text', s: 'No god holds sway here.' });
  for (const g of P.pantheon()) {
    const T = c.registry.require<TemperamentDef>('temperaments', g.temperament);
    const doms = g.domains.map((d) => c.registry.require<DomainDef>('domains', d).word);
    const f = favourOf(c, g);
    out.push({ t: 'dim', s: g.name + ': ' + list(doms) + '; ' + T.line + (g.rivals.length ? '; rival of ' + list(g.rivals.map((r) => P.deity(r)?.name ?? r)) : '') + (f ? '. Your favour: ' + f : '') + '.' });
  }
  return out;
}

// ---------- conversion ----------
/** Change money at a money changer's (a settlement square), or one power into another at a fixture that does it. */
function convert(c: GameContext, i: Intent): Line[] {
  if (!v5(c)) return say(NOT_YET);
  const m = /^(\d+)\s+(.+?)\s+(?:to|into|for)\s+(.+)$/.exec(i.text.toLowerCase().trim());
  if (!m) {
    // version 32: the example names this place's own money, not one from another world
    if (c.version >= 32) {
      const here = localCurrency(c), other = [...new Set(c.registry.all<GenreDef>('genres').map((g) => g.costumes.currency).filter(Boolean))].find((x) => x !== here);
      if (here && other) return say('Convert how much of what into what? For example: convert 10 ' + other + 's to ' + here + 's.');
    }
    return say('Convert how much of what into what? For example: convert 10 marks to shells.');
  }
  const n = Number(m[1]), from = m[2]!.trim(), to = m[3]!.trim();
  const srcs = c.registry.all<SourceDef>('sources');
  const Sf = srcs.find((s) => s.word === from || s.id === from), St = srcs.find((s) => s.word === to || s.id === to);
  if (Sf || St) {
    if (!Sf || !St) return say('You can only turn one power into another.');
    const here = c.roomThings(c.key()).map((o) => o.kind);
    const C = c.registry.all<ConversionDef>('conversions').find((x) => x.from === Sf.id && x.to === St.id && (x.at ?? []).some((k) => here.includes(k)));
    if (!C) return say('Nothing here can turn ' + Sf.word + ' into ' + St.word + '.');
    if (!spend(c, Sf.id, n)) return say('You haven\'t ' + n + ' ' + Sf.word + '.');
    const got = gain(c, St.id, Math.floor(n * C.rate));
    return say('Through ' + C.word + ', ' + n + ' ' + Sf.word + ' becomes ' + got + ' ' + St.word + '.');
  }
  const rm = c.world.room(...c.pos());
  if (!rm.settlement?.square) return say('You need a money changer: try the square of a town.');
  const curs = new Set(c.registry.all<GenreDef>('genres').map((g) => g.costumes.currency).filter(Boolean));
  const norm = (w: string) => [...curs].find((x) => x === w || x + 's' === w || x === w.replace(/s$/, ''));
  const cf = norm(from), ct = norm(to);
  if (!cf || !ct) return say('The changer doesn\'t know that money.');
  if (cf === ct) return say('That is the same money.');
  const C = c.registry.get<ConversionDef>('conversions', 'money');
  const back = Math.floor(n * (C?.rate ?? 0.8));
  if (back <= 0) return say('That is too little to change.');
  // old coin leaves to a sink, new coin enters from a faucet: the ledger stays balanced
  if (!pay(c, playerAccount(c.player.id), 'sink:exchange', n, cf, 'exchange')) return say('You haven\'t ' + money(n, cf) + '.');
  pay(c, 'faucet:exchange', playerAccount(c.player.id), back, ct, 'exchange');
  return say('The changer takes ' + money(n, cf) + ' and counts out ' + money(back, ct) + '.');
}

/** What powers add to a room's description: whether magic, faith and the rest work here, for those who use them. */
function present(c: GameContext): Line[] {
  if (!v5(c)) return [];
  const out: Line[] = [];
  const mine = new Set(spellsOf(c).map((s) => s.power));
  for (const src of mine) { const why = sourceBlocked(c, src); if (why) out.push({ t: 'dim', s: why }); }
  for (const o of c.roomThings(c.key())) {
    if (o.tags.includes('portal')) { const P = c.registry.all<PortalDef>('portals').find((p) => p.kind === o.kind); if (P) out.push({ t: 'dim', s: P.line }); }
    if (o.tags.includes('shrine')) {
      const g = c.world.powers.shrineGod(o.id);
      if (g) out.push({ t: 'dim', s: 'The shrine is to ' + g.name + ', ' + c.world.powers.titleOf(g, c.world.room(...c.pos()).genre) + '.' });
    }
  }
  return out;
}

powerHooks.cast = castSpell;
powerHooks.hack = (c, i) => hackIt(c, i, true);
powerHooks.offer = (c, i) => offerIt(c, i, true);

export const powersSystem: System = {
  id: 'powers',
  description: 'Spells from power sources, books of power, hacking, portals, wishes, the gods, blessings and curses (stage 5).',
  actions: { cast, spells: (c) => spells(c), study, hack, traverse, wish, pray, offer, insult, gods: (c) => gods(c), convert },
  tick: (c) => regen(c),
  present,
};
void draw; void reveal;
