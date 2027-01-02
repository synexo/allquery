/**
 * Society (stage 4): realms and their laws, news and reputation, jobs,
 * property, stealth and theft, traps, disease, travellers on the roads and the
 * character's own forgotten past.
 *
 * Content lives in packs (cultures, governments, laws, deeds, rumours,
 * factions, travellers, diseases, traps, jobs, backstories); the engine
 * modules (society, chronicle, rumours, travellers) compute the world from the
 * seed and the clock. This system holds only the rules that let a player read
 * and touch it. Everything here runs only in version 4 games, and most of it
 * only in version 4 regions.
 *
 * Secret facts (SECURITY.md): where traps lie and who the character was before
 * they woke are drawn from the server's key. Without the key (an offline game)
 * there are no traps and the past stays dark.
 */
import { markUsed, USE_V } from '../engine/landmarks.js';
import { lawlessHere } from '../engine/regionals.js';
import { byOrder, historyText, ruleSentence, rulerNow, rulesHere } from './throne.js';
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { warnings } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Actor } from '../engine/world.js';
import { tierHooks } from '../engine/tiers.js';
import type { Resolved } from '../engine/packs.js';
import type { DiseaseDef } from '../engine/chronicle.js';
import type { LawDef } from '../engine/society.js';
import type { TravellerDef, Traveller, Whereabouts, Journey } from '../engine/travellers.js';
import { budget } from '../engine/travellers.js';
import { ensureLife, hurt, journalAdd, stats, REVIVE_V } from '../engine/life.js';
import { check, practise, selfTags, skillLevel, NEED_MAX } from '../engine/body.js';
import { worldDay, SEASON_DAYS } from '../engine/calendar.js';
import { phaseOf, realMsFor, worldHour } from '../engine/clock.js';
import { draw, pick, stream } from '../engine/streams.js';
import { cap, compass, distWord, fill, list, step, theWord } from '../engine/text.js';
import { wayOn, WAY_ON_V } from '../engine/guide.js';
import { money, pay, playerAccount, actorAccount, worth, worthIn } from '../engine/economy.js';
import { like, opinion } from '../engine/opinion.js';
import { whereabouts } from '../engine/schedule.js';
import { recordDeed, rumoursAt, standings, standingWord, reputationIn } from '../engine/rumours.js';
import { rarityOf, rarityLine } from '../engine/rarity.js';
import { bodyOf, type Art4 } from '../engine/art/scene.js';
import { needOf } from './quests.js';
import { call, dangerHooks, DIRE_V, earnHooks, EARN_V, holsterHooks, nextHooks, TRAVEL_V, walkable } from '../engine/next.js';
import { h32 } from '../engine/hash.js';
import { localCurrency } from '../engine/economy.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const an = (w: string) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;
export const v4 = (c: GameContext) => c.version >= 4;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];

/** Where the player is, with region coordinates and whether the region is version 4. */
function here(c: GameContext) {
  const [x, y, z] = c.pos();
  const [rx, ry] = c.world.regionCoords(x, y);
  const R = c.world.regionOf(x, y);
  return { x, y, z, rx, ry, R, on: v4(c) && R.v >= 4, rm: c.world.room(x, y, z) };
}
const today = (c: GameContext) => worldDay(c.clock.now());
export const weekOf = (c: GameContext) => Math.floor(today(c) / 7);

// ---------------------------------------------------------------- laws

/** The laws in force where the player stands (settlement laws only inside a settlement). */
/** "The marsh fever drags at you." / "The dread dreams drag at you." (a word may already start with "the"). */
/** Version 31: what happens (a trap you stop short of, coming home) is told as an event, never as a tip. */
export const TOLD_V = 31;
export const symptomLine = (word: string): string => { const w = word.replace(/^the /, ''); return 'The ' + w + (/[^s]s$/.test(w) ? ' drag' : ' drags') + ' at you.'; };

export function lawsHere(c: GameContext): Resolved<LawDef>[] {
  const h = here(c);
  if (!h.on) return [];
  const rs = c.world.society.regionSociety(h.rx, h.ry);
  return rs.laws.filter((l) => l.where === 'realm' || !!h.rm.settlement);
}

const fineProp = (pid: string) => 'fine:' + pid;
/** Fines a player owes a realm. */
export function finesOwed(c: GameContext, realmFaction: string, pid = c.player.id): number {
  return (c.store.prop(realmFaction, fineProp(pid)) as number | undefined) ?? 0;
}

/**
 * The player did something a law here may forbid. Witnessed (in a settlement,
 * or with someone in the room), it is a crime: a fine owed to the realm and a
 * deed that travels as news. Returns the lines to show.
 */
export function breakLaw(c: GameContext, act: string, what = 'the law'): Line[] {
  if (!v4(c)) return [];
  const L = lawsHere(c).find((l) => l.act === act);
  if (!L) return [];
  // version 5: nobody keeps the law in uproar, and a ruler is above their own
  if (c.version >= 5 && (lawlessHere(c) || rulesHere(c))) return [];
  const h = here(c);
  const seen = !!h.rm.settlement || !!c.actorHere();
  if (!seen) return [];
  const R = c.world.society.realmOf(h.rx, h.ry);
  const fine = fineFor(c, L.fine);
  c.record({ op: 'set', id: R.faction, prop: fineProp(c.player.id), value: finesOwed(c, R.faction) + fine });
  recordDeed(c, 'break-law', what);
  const cur = localCurrency(c);
  const on = settleWay(c, R.faction);
  return [{ t: 'npc', s: 'A voice calls out: "That is against the law in ' + R.name + '!"' }, { t: 'dim', s: L.line + ' You owe a fine of ' + money(fine, cur) + (on.length ? '.' : '. Type pay fine to settle it.') }, ...on];
}

/** Version 44 (round 17: "Type pay fine." with no tap, and fines that piled up unpaid): a fine, or a trader who won't
 * deal over one, comes with the way to settle it: `pay fine` in town when the purse holds it all, else who hires here. */
export const FINE_V = 44, CURFEW_GRACE = 6;
/** Version 48 (#149): the weapon is slung each time you come into town, not only the first time that day. */
export const SLING_V = 48;
/** Fun across 5,000 turns, change 5: slinging a weapon at a town's edge is said once a day in each town, and so is taking
 * it in hand again (said 116 times each in a 5,000-turn run); the weapon is still slung each time. */
export const SLING_SAID_V = 51;
const phraseOf = (c: GameContext, id: string) => c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0];
export function settleWay(c: GameContext, faction: string): Line[] {
  if (c.version < FINE_V) return [];
  const owed = finesOwed(c, faction);
  const [x, y, z] = c.pos();
  if (!owed || z !== 0 || !c.world.room(x, y, z).settlement) return [];
  const cur = localCurrency(c);
  if (worthIn(c, playerAccount(c.player.id), cur) >= owed) return [{ t: 'suggest', s: 'You owe ' + money(owed, cur) + ' in all. You could try: pay fine.', opts: ['pay fine'] }];
  const on = hireWay(c, c.actorHere());
  return on ? [{ t: 'dim', s: 'You owe ' + money(owed, cur) + ' in all, more than you have. A day\'s work would go toward it.' }, on] : [];
}

/** Version 5: a fine for a law that isn't in the realm's code but in force for a while (quarantine). Seen only in town or by someone. */
export function levyFine(c: GameContext, amount: number, deed: string, what: string, line: string): Line[] {
  if (c.version >= 5 && (lawlessHere(c) || rulesHere(c))) return [];
  const h = here(c);
  if (!h.on || (!h.rm.settlement && !c.actorHere())) return [];
  const R = c.world.society.realmOf(h.rx, h.ry);
  const fine = fineFor(c, amount);
  c.record({ op: 'set', id: R.faction, prop: fineProp(c.player.id), value: finesOwed(c, R.faction) + fine });
  recordDeed(c, deed, what);
  const on = settleWay(c, R.faction);
  return [{ t: 'npc', s: 'A voice calls out: "That is against the law in ' + R.name + '!"' }, { t: 'dim', s: line + ' You owe a fine of ' + money(fine, localCurrency(c)) + (on.length ? '.' : '. Type pay fine to settle it.') }, ...on];
}
/** Stage 11: systems that lower a fine (a rank halves it in its realm). */
export const fineHooks: ((c: GameContext, fine: number) => number)[] = [];
const fineFor = (c: GameContext, fine: number) => fineHooks.reduce((f, h) => h(c, f), fine);
/** Stage 11: systems that change a wage before it is paid, with lines to show after it. */
export const workHooks: ((c: GameContext, J: JobDef, a: Actor, wage: number) => { wage: number; lines: Line[] })[] = [];
/** Version 5: laws in force for a while (a quarantine), added to the laws a realm keeps. */
export const lawHooks: ((c: GameContext) => Line[])[] = [];

/** A tariff, where one is in force: the tax on a purchase, paid to the realm. Returns the tax charged (0 if none). */
export function tariff(c: GameContext, price: number, cur: string): number {
  const L = lawsHere(c).find((l) => l.rate);
  if (!L || !L.rate) return 0;
  const tax = Math.max(1, Math.ceil(price * L.rate));
  if (pay(c, playerAccount(c.player.id), 'sink:tariff', tax, cur, 'tariff')) return tax;
  recordDeed(c, 'evade-tax', 'the tariff');
  return 0;
}

function laws(c: GameContext): Line[] {
  const h = here(c);
  if (!h.on) return say('Nobody here talks of laws you can make sense of.');
  const rs = c.world.society.regionSociety(h.rx, h.ry), R = rs.realm;
  const out: Line[] = [{ t: 'title', s: cap(R.title) }];
  out.push({ t: 'text', s: ruleSentence(c, R) });
  const ls = rs.laws;
  if (!ls.length) out.push({ t: 'text', s: 'Out here the law is thin; nobody enforces much.' });
  for (const l of ls) out.push({ t: 'text', s: l.line + (l.where === 'settlement' ? ' (in towns)' : '') });
  if (c.version >= 5) for (const hk of lawHooks) out.push(...hk(c));
  const owed = finesOwed(c, R.faction);
  if (owed) out.push({ t: 'dim', s: 'You owe ' + money(owed, localCurrency(c)) + ' in fines here.' });
  const wars = c.chronicle.warsOf(R, today(c));
  if (wars.length) out.push({ t: 'dim', s: R.name + ' is at war with ' + list(wars.map((w) => w.name)) + '.' });
  return out;
}

// ---------------------------------------------------------------- news and standing

function news(c: GameContext): Line[] {
  const h = here(c);
  if (!h.on) return say('Nobody here has news for you.');
  const out: Line[] = [];
  const board = c.roomThings(c.key()).some((o) => o.kind === 'notice board');
  // version 51 (#432): at a stone well, folk who come for water talk as they draw it
  const well = c.version >= USE_V && h.rm.z === 0 && h.rm.site?.id === 'well';
  const someone = !!c.actorHere() || board || well || c.travellers.at(c.key(), c.clock.now()).length > 0;
  if (!someone && !h.rm.settlement) return say('There is nobody out here to tell you news. Try a town, or someone on the road.');
  out.push({ t: 'title', s: 'News in ' + (h.rm.settlement?.name ?? c.world.regionName(h.rx, h.ry)) });
  if (well) { markUsed(c, h.rm.x, h.rm.y, 'news'); const w = c.registry.get<{ id: string; options: string[] } & import('../engine/packs.js').Entry>('phrases', 'use.well.news')?.options[0]; if (w) out.push({ t: 'dim', s: w }); }
  // rumours of deeds, heard here by now; a courier in the room brings their home's news too
  const heard = rumoursAt(c, h.rx, h.ry).slice(0, 4);
  for (const t of c.travellers.at(c.key(), c.clock.now())) if (t.t.def.carries === 'news') {
    for (const r of rumoursAt(c, t.t.home.rx, t.t.home.ry).slice(0, 2)) if (!heard.some((x) => x.deed.did === r.deed.did)) heard.push(r);
  }
  for (const r of heard) out.push({ t: 'text', s: r.text });
  for (const t of travellersHere(c)) if (t.w.phase !== 'robbed') out.push({ t: 'npc', s: travellerLine(c, t, 'talk') });
  // the realm's recent history, and plagues near
  const R = c.world.society.realmOf(h.rx, h.ry);
  for (const e of c.chronicle.events(R, Math.max(0, today(c) - SEASON_DAYS), today(c), c.store).slice(-3)) out.push({ t: 'text', s: historyText(c, e.text) });
  for (const e of c.chronicle.epidemicsAt(h.rx, h.ry, today(c))) out.push({ t: 'text', s: e.outbreak.disease.line });
  const wars = c.chronicle.warsOf(R, today(c));
  if (wars.length) out.push({ t: 'text', s: 'There is war with ' + list(wars.map((w) => w.name)) + '.' });
  if (out.length === 1) out.push({ t: 'text', s: 'Nothing much has happened lately.' });
  return out;
}

function standing(c: GameContext): Line[] {
  const h = here(c);
  if (!h.on) return say('Nobody here knows enough of you to have a view.');
  const out: Line[] = [{ t: 'title', s: 'How you stand' }];
  for (const s of standings(c, h.rx, h.ry)) out.push({ t: 'text', s: 'You ' + standingWord(s.standing) + ' ' + s.name + '.' });
  const rep = reputationIn(c, h.rx, h.ry);
  out.push({ t: 'dim', s: rep > 5 ? 'People here have heard good things of you.' : rep < -5 ? 'People here have heard bad things of you.' : 'Few here have heard of you.' });
  const R = c.world.society.realmOf(h.rx, h.ry);
  const owed = finesOwed(c, R.faction);
  if (owed) out.push({ t: 'dim', s: 'You owe ' + money(owed, localCurrency(c)) + ' in fines to ' + R.title + '.' });
  return out;
}

// ---------------------------------------------------------------- jobs

export interface JobDef { id: string; people: string[]; word: string; line: string; wage: number; fatigue: number; skill: string; [k: string]: unknown }

/**
 * Version 32: in a town, the nearest person who takes on hands by the day, with the way there.
 * Null outside a settlement or where nobody hires.
 */
/** Version 36: the way to an employer is offered only toward someone at work now. */
export const HIRE_V = 36;
/** Version 49 (#299): someone said to take on hands is someone who would take this player on now. */
export const HIRED_V = 49;
/** Would this person give the player a day's work now: a trade by the day, at work, not set against them, and the
 * player not too tired for it. The same test the offer to work here makes. */
export function wouldHire(c: GameContext, a: Actor): boolean {
  const J = a.person ? c.registry.all<JobDef>('jobs').find((j) => j.people.includes(a.person!)) : undefined;
  return !!J && whereabouts(c.registry, a.person!, c.phase()) === 'work' && opinion(c, a.id) > -25 && ensureLife(c).fatigue + J.fatigue <= NEED_MAX;
}

/** Version 51: no employer is pointed to while the one here would hire (`hireWay`). */
export const HERE_HIRES_V = 51;
export function hireWay(c: GameContext, not: Actor | null): Line | null {
  if (c.version < WAY_ON_V || c.player.workedOn === today(c)) return null;
  // (version 51: nobody is pointed to next door while someone here would take the player on: two employers next door to
  // each other sent a player who had passed over working here back and forth between them)
  if (c.version >= HERE_HIRES_V && not && wouldHire(c, not)) return null;
  const [x, y, z] = c.pos(), st = z === 0 && c.world.room(x, y, z).settlement ? c.world.places.settlementAt(x, y)?.s : undefined;
  if (!st) return null;
  const jobs = c.registry.all<JobDef>('jobs');
  let best: { a: Actor; d: number; cx: number; cy: number } | null = null;
  for (const cell of st.cells) {
    const [cx, cy] = cell.split(',').map(Number) as [number, number];
    const a = c.world.room(cx, cy, 0).actor;
    if (!a?.person || a.id === not?.id || !jobs.some((j) => j.people.includes(a.person!))) continue;
    // version 36: only someone at work now (sent to a sleeping baker, the player only walks back and forth)
    if (c.version >= HIRE_V && whereabouts(c.registry, a.person, c.phase()) !== 'work') continue;
    // version 49 (#299): only someone who would take the player on now (as the offer to work here asks), or a tapper is
    // sent from one who won't to the next and back again
    if (c.version >= HIRED_V && !wouldHire(c, a)) continue;
    const d = Math.abs(cx - x) + Math.abs(cy - y);
    if (d > 0 && (!best || d < best.d)) best = { a, d, cx, cy };
  }
  if (!best) return null;
  const go = step(best.cx - x, best.cy - y);
  return { t: 'suggest', s: best.a.name + ', the ' + best.a.role + ', takes on hands by the day, ' + (best.d === 1 ? 'next door' : 'in ' + st.name) + ' to the ' + compass(best.cx - x, best.cy - y) + '. You could try: go ' + go + '.', opts: ['go ' + go] };
}

function work(c: GameContext): Line[] {
  const h = here(c);
  if (!h.on) return say('There is no work going here.');
  const a = c.actorHere();
  if (!a || !a.person) { const on = hireWay(c, null) ?? wayOn(c, 'way.work'); return on ? [{ t: 'text', s: 'There is nobody here to work for.' }, on] : say('There is nobody here to work for.'); }
  const J = c.registry.all<JobDef>('jobs').find((j) => j.people.includes(a.person!));
  if (!J) {
    const on = c.version >= WAY_ON_V ? hireWay(c, a) : null;
    if (on && !(needOf(c, a) && !needOf(c, a)!.met)) return [{ t: 'text', s: a.name + ' has no work by the day for you.' }, on];
    // a person who pays by the job, not the day, says so and points to the job
    const n = needOf(c, a);
    if (n && !n.met && !n.failed && c.clock.now() < n.ends) return say(a.name + ' doesn\'t pay by the day, but has a job for you. Talk to ' + a.name + ' to hear it, then type accept to take it on.');
    return say(a.name + ' has no work by the day for you. Look for someone at a trade: a smith, a farmer, a shopkeeper.');
  }
  if (whereabouts(c.registry, a.person, c.phase()) !== 'work') return say(a.name + ' isn\'t working now. Come back in working hours.');
  if (opinion(c, a.id) <= -25) return say(a.name + ' won\'t have you working here.');
  const b = ensureLife(c);
  if (b.fatigue + J.fatigue > NEED_MAX) return say('You are too tired to work. Rest first.');
  const acct = playerAccount(c.player.id), cur = localCurrency(c);
  const why = 'wage ' + a.id + ' day ' + today(c);
  if (c.store.paidOnce('faucet:wage', acct, why)) return say(a.name + ' shakes their head. "That\'s enough for one day. Come back tomorrow."');
  // one day's work a day, whoever pays it
  if (c.version >= WAY_ON_V && c.player.workedOn === today(c)) return say('You have done a day\'s work already today. That\'s enough for one day: come back tomorrow.');
  b.fatigue = Math.min(NEED_MAX, b.fatigue + J.fatigue);
  b.hunger = Math.min(NEED_MAX, b.hunger + 10);
  practise(c.registry, c.player, J.skill, 2);
  // a good year pays better
  const R = c.world.society.realmOf(h.rx, h.ry);
  let wage = Math.max(1, Math.round(J.wage * c.chronicle.fortune(R, today(c))));
  const extra: Line[] = [];
  for (const h of workHooks) { const r = h(c, J, a, wage); wage = r.wage; extra.push(...r.lines); }
  pay(c, 'faucet:wage', acct, wage, cur, why);
  if (c.version >= WAY_ON_V) c.player.workedOn = today(c);
  like(c, a.id, 3);
  recordDeed(c, 'work', a.name);
  c.player.turn += 6;
  return [{ t: 'text', s: J.line.replace('{name}', a.name) }, { t: 'text', s: a.name + ' pays you ' + money(wage, cur) + '.' }, ...extra];
}

// ---------------------------------------------------------------- stealth and theft

/** How hard the player is to notice right now (higher is harder). */
export function stealthOf(c: GameContext): number {
  if (!c.player.sneaking) return 0;
  const light = c.lightHere();
  return skillLevel(c.registry, c.player, 'stealth') + (stats(c).reflex ?? 2) + (light === 'dark' ? 3 : light === 'dim' ? 1 : 0);
}

/** Does a hostile creature fail to notice a sneaking player this turn? (Called by combat.) */
export function unnoticed(c: GameContext, creatureId: string): boolean {
  if (!v4(c) || !c.player.sneaking) return false;
  const r = check(c.world.S, c.player.id, 'hide:' + creatureId, c.player.turn, stealthOf(c), 9);
  if (r.ok) practise(c.registry, c.player, 'stealth');
  return r.ok;
}

function sneak(c: GameContext): Line[] {
  if (!v4(c)) return say('You move as quietly as you can.');
  ensureLife(c);
  if (c.version >= 5 && !c.player.sneaking && (c.player.buffs?.glowing ?? 0) > c.player.turn) return say('You are glowing too brightly to sneak anywhere.');
  c.player.sneaking = !c.player.sneaking;
  if (!c.player.sneaking) return say('You stop creeping and walk openly.');
  return say('You keep low and move quietly.' + (c.lightHere() === 'bright' ? ' It is hard to hide in this light.' : ''));
}

/** Acting openly (fighting, buying, talking) ends sneaking. */
export function reveal(c: GameContext): void { if (c.player.sneaking) c.player.sneaking = false; }

function steal(c: GameContext, i: Intent): Line[] {
  const h = here(c);
  if (!h.on) return say('You think better of it.');
  const a = c.actorHere();
  const trav = c.travellers.at(c.key(), c.clock.now()).find((t) => t.w.phase !== 'robbed');
  if (!a && !trav) return say('There is nobody here to steal from.');
  ensureLife(c);
  const victim = a ? { id: a.id, name: a.name, acct: actorAccount(a.id) } : { id: trav!.t.id, name: trav!.t.name, acct: actorAccount(trav!.t.id) };
  const cur = localCurrency(c);
  void i;
  // witnesses: the victim, and the town around if it's day in a settlement
  const watch = 5 + (h.rm.settlement && c.phase() === 'day' ? 2 : 0);
  const r = check(c.world.S, c.player.id, 'steal:' + victim.id, c.player.turn, stealthOf(c) + skillLevel(c.registry, c.player, 'stealth'), watch + 4);
  practise(c.registry, c.player, 'stealth');
  if (r.ok) {
    const purse = c.store.purse(victim.acct)[cur] ?? 0;
    // people keep a little coin on them; it comes out of what they've earned (their till), never from nothing
    const take = Math.min(purse, 2 + Math.max(0, r.margin));
    if (take > 0 && pay(c, victim.acct, playerAccount(c.player.id), take, cur, 'stolen', c.player.id)) {
      // nobody saw: the deed is real but secret, so no news of it travels
      return [{ t: 'text', s: 'Your fingers find ' + victim.name + '\'s purse. You come away with ' + money(take, cur) + '. Nobody noticed.' }, ...journalAdd(c, 'theft', 'Stole from ' + victim.name + '.')];
    }
    return say('You get a hand into ' + victim.name + '\'s pocket, but there is nothing in it worth taking.');
  }
  c.player.sneaking = false;
  if (a) like(c, a.id, -30);
  const out: Line[] = [{ t: 'npc', s: victim.name + ' catches your wrist. "Thief!"' }];
  recordDeed(c, 'steal', victim.name);
  out.push(...breakLaw(c, 'steal', 'theft'));
  return out;
}

// ---------------------------------------------------------------- traps (secret layer)

interface TrapDef { id: string; word: string; genres: string[]; damage: number; type: string; notice: number; chance: number; hidden: string; sprung: string; disarmed: string; line: string; [k: string]: unknown }

/** The trap in a room, if any: only underground in version 4 regions, and only with the server's key. */
export function trapAt(c: GameContext, key: string): Resolved<TrapDef> | null {
  if (!v4(c) || !c.secrets) return null;
  const [x, y, z] = xyz(key);
  const v = c.world.regionOf(x, y).v;
  if (z >= 0 || v < 4) return null;
  const rm = c.world.room(x, y, z);
  if (!rm.exists || z < -1 && !rm.dungeon) return null;
  // version 8: traps lie thicker the deeper into a dungeon you go
  const deeper = rm.dungeon ? 1 + 0.5 * rm.dungeon.level : 1;
  if (v >= TRAPS_V) return trapOf(c, rm.genre, key, v, deeper);
  for (const T of c.registry.at<TrapDef>('traps', v)) {
    if (rm.genre && !T.genres.includes(rm.genre)) continue;
    if (c.secrets.draw('trap:' + T.id, key, 'present') < T.chance * deeper) return T;
  }
  return null;
}
/** Version 51 (the content round, step 6): traps of any world (`genres: ["any"]`) and many more of each genre's own. Traps
 *  lie as thick as before: whether one is here is drawn once, at the chance that one of the traps older than v51 that
 *  fit would be, and which one it is is drawn apart among every trap that fits, weighed by its chance. */
export const TRAPS_V = 51;
function trapOf(c: GameContext, genre: string | undefined, key: string, v: number, deeper: number): Resolved<TrapDef> | null {
  const all = c.registry.at<TrapDef>('traps', v);
  let none = 1;
  for (const T of all) if (T.since < TRAPS_V && (!genre || T.genres.includes(genre))) none *= 1 - Math.min(1, T.chance * deeper);
  if (c.secrets!.draw('trap51', key, 'present') >= 1 - none) return null;
  const fit = all.filter((T) => !genre || T.genres.includes(genre) || T.genres.includes('any'));
  let sum = 0;
  for (const T of fit) sum += T.chance;
  let r = c.secrets!.draw('trap51', key, 'which') * sum;
  for (const T of fit) { r -= T.chance; if (r < 0) return T; }
  return fit[fit.length - 1] ?? null;
}
const trapState = (c: GameContext, key: string) => c.store.prop('trap@' + key, 'state') as 'sprung' | 'disarmed' | undefined;
/** A trap that is still set in this room (computed from the key, like the trap: never shown, only weighed). */
export const armedTrapAt = (c: GameContext, key: string) => !!trapAt(c, key) && !trapState(c, key);

/** SEARCH finds a trap before anything else (called by the core search). */
export function trapSearch(c: GameContext): Line[] {
  const T = trapAt(c, c.key());
  if (!T || trapState(c, c.key())) return [];
  (c.player.traps ??= {})[c.key()] = 1;
  return [{ t: 'text', s: 'You search carefully. ' + T.hidden + ' It is ' + an(T.word) + '.' }, { t: 'dim', s: 'Type disarm to deal with it.' }];
}

// version 34: a trap you have spotted here, not yet dealt with: making it safe is the next thing to do
nextHooks.push((c) => {
  if (c.version < TRAVEL_V || !c.player.traps?.[c.key()] || trapState(c, c.key()) || !trapAt(c, c.key())) return null;
  return { cmd: 'disarm', keep: true, say: 'You could try: disarm.' };
});

function trapTick(c: GameContext): Line[] {
  const k = c.key();
  const T = trapAt(c, k);
  if (!T || trapState(c, k) || c.player.traps?.[k]) return [];
  // version 25: a player who saw the sign and walks in anyway is on their guard
  const guard = c.version >= SIGN_V && c.player.signs?.[k] ? 4 : 0;
  const r = check(c.world.S, c.player.id, 'notice:' + k, c.player.turn, skillLevel(c.registry, c.player, 'perception') + (stats(c).will ?? 2) + guard, T.notice + 5);
  practise(c.registry, c.player, 'perception');
  if (r.ok) { (c.player.traps ??= {})[k] = 1; return [{ t: c.version >= TOLD_V ? 'event' : 'hint', s: T.hidden + ' You stop short: ' + an(T.word) + '.' }]; }
  c.record({ op: 'set', id: 'trap@' + k, prop: 'state', value: 'sprung' });
  if (c.version >= SIGN_GONE_V) delete c.player.signs?.[k];
  return [{ t: 'text', s: T.sprung }, ...hurt(c, T.damage, T.word)];
}

function disarm(c: GameContext): Line[] {
  const k = c.key(), T = trapAt(c, k);
  if (T && trapState(c, k)) return say('The ' + T.word + ' here is ' + (trapState(c, k) === 'sprung' ? 'already sprung' : 'already made safe') + '.');
  if (!T || !c.player.traps?.[k]) return say('You find nothing here to disarm. Search first if you think there is something.');
  ensureLife(c);
  // round 34 (generator v51): a trap deeper down is harder to make safe (DISARM_HARD more, and a level's depth more)
  const deep = c.version >= DISARM_V ? DISARM_HARD + (c.world.room(...c.pos()).dungeon?.level ?? 0) : 0;
  const r = check(c.world.S, c.player.id, 'disarm:' + k, c.player.turn, skillLevel(c.registry, c.player, 'craft') + (stats(c).reflex ?? 2), T.notice + 4 + deep);
  practise(c.registry, c.player, 'craft');
  if (r.ok) {
    c.record({ op: 'set', id: 'trap@' + k, prop: 'state', value: 'disarmed' });
    if (c.version >= SIGN_GONE_V) delete c.player.signs?.[k];
    return [{ t: 'text', s: T.disarmed }, ...journalAdd(c, 'trap', 'Disarmed ' + an(T.word) + '.')];
  }
  if (r.margin <= -4) { c.record({ op: 'set', id: 'trap@' + k, prop: 'state', value: 'sprung' }); if (c.version >= SIGN_GONE_V) delete c.player.signs?.[k]; return [{ t: 'text', s: 'Your hand slips. ' + T.sprung }, ...hurt(c, T.damage, T.word)]; }
  return say(c.version >= DISARM_V ? c.world.phrases('disarm.fail')[0] ?? 'You can\'t work out how to make it safe. Try again.' : 'You can\'t work out how to make it safe. Try again.');
}
/** Round 34 (generator v51), danger with teeth: disarming reads the player's craft and reflex (as before) against the
 * trap and its depth, so it can fail, and a bad slip springs it. */
export const DISARM_V = 51, DISARM_HARD = 3;

// ---------------------------------------------------------------- snares

function setThing(c: GameContext, i: Intent): Line[] {
  if (!v4(c)) return say('You set it down.');
  const r = c.resolve(i.object, c.inventory().map((o) => ({ o, where: 'inv' as const })));
  if ('err' in r) return say(!i.object.length ? 'Set what?' : i.object.includes('snare') ? 'You are not carrying a snare. You can make one from cord and a stick of wood.' : 'You aren\'t carrying that.');
  const o = r.list[0]!.o;
  if (!o.tags.includes('trap')) return say('The ' + o.name + ' isn\'t something you can set.');
  const [, , z] = c.pos();
  if (z !== 0 || c.world.room(...c.pos()).settlement) return say('Nothing would wander into a snare here. Set it out in the wild.');
  if (!c.transfer(o.id, c.invKey, c.key())) return say('It is gone.');
  c.record({ op: 'set', id: o.id, prop: 'set', value: { by: c.player.id, t: c.clock.now() } });
  return say('You set the ' + o.name + ' along a run in the grass. Come back in a day or so.');
}

/** A snare set a world day ago in the wild has caught something: once per setting. */
function snareCatch(c: GameContext): Line[] {
  const out: Line[] = [];
  for (const o of c.roomThings(c.key())) {
    const s = c.store.prop(o.id, 'set') as { by: string; t: number } | undefined;
    if (!s || c.clock.now() - s.t < realMsFor(1440)) continue;
    const id = 'snare:' + o.id + ':' + s.t;
    if (c.store.spawn(id)) continue;
    if (draw(c.world.S, 'snare', o.id, 'catch:' + s.t) < 0.3) { out.push({ t: 'dim', s: 'Your ' + o.name + ' is set, but empty.' }); continue; }
    c.record({ op: 'spawn', id, kind: 'raw meat', at: c.key(), v: c.version, source: 'snare' });
    out.push({ t: 'text', s: 'Your ' + o.name + ' has caught a hare. You clean it on the spot: some raw meat.' });
  }
  return out;
}

// ---------------------------------------------------------------- disease

/** Something the player carries cures their illness, or a sick person's (called by eat and give). */
export function cures(c: GameContext, tags: string[], D: Resolved<DiseaseDef> | null): boolean {
  if (!D) return false;
  const cure = (D as unknown as { cure?: string[] }).cure ?? [];
  return cure.some((t) => tags.includes(t));
}
export function playerIllness(c: GameContext): Resolved<DiseaseDef> | null {
  const s = c.player.sick;
  if (!s || c.clock.now() >= s.until) return null;
  return c.registry.get<DiseaseDef>('diseases', s.disease) ?? null;
}
/** The player takes a cure (eat calls this). Returns a line if it cured them. */
export function takeCure(c: GameContext, tags: string[]): string | null {
  const D = playerIllness(c);
  if (!D || !cures(c, tags, D)) return null;
  c.player.sick = undefined;
  return 'The ' + D.word + ' lifts.';
}
/** Is a person here ill today? */
export function personIll(c: GameContext, a: Actor): Resolved<DiseaseDef> | null {
  if (!v4(c)) return null;
  const [x, y] = xyz(a.id.slice('actor@'.length));
  if (c.world.regionOf(x, y).v < 4) return null;
  if ((c.store.prop(a.id, 'cured') as number | undefined) === today(c)) return null;
  const [rx, ry] = c.world.regionCoords(x, y);
  return c.chronicle.illness(a.id, rx, ry, today(c));
}
/** A cure given to a sick person (give calls this). */
export function giveCure(c: GameContext, a: Actor, tags: string[]): Line[] | null {
  const D = personIll(c, a);
  if (!D || !cures(c, tags, D)) return null;
  c.record({ op: 'set', id: a.id, prop: 'cured', value: today(c) });
  like(c, a.id, 25);
  recordDeed(c, 'cure-sick', a.name);
  return [{ t: 'npc', s: a.name + ' takes it gratefully. Within the hour ' + theWord(D.word) + ' begins to ease.' }];
}

/** Version 38: ill and carrying what cures it, taking it is a dire step (after anything quicker to kill). */
dangerHooks.push((c) => {
  if (c.version < DIRE_V || c.player.ended) return null;
  const D = playerIllness(c);
  if (!D) return null;
  // only what `eat` takes (a cure, or food): a bandage cures nothing eaten (round 14 offered one 482 times)
  const it = c.inventory().find((o) => cures(c, o.tags, D) && (o.tags.includes('cure') || o.tags.includes('food') || !!c.world.kindDef(o.kind).nourish?.hunger));
  if (!it) return null;
  const cmd = 'eat ' + call(c, it);
  return { cmd, keep: true, soon: 400, say: (c.world.phrases('need.cure')[0] ?? 'You are ill with {ill}. You could try: {cmd}.').replace('{ill}', D.word).replace('{cmd}', cmd) };
});

/** How often (in acting turns) an illness's symptoms land: an illness of a few world days lasts thousands of turns. */
export const SYMPTOM_TURNS = 20;

function diseaseTick(c: GameContext, h: ReturnType<typeof here>): Line[] {
  const out: Line[] = [];
  const b = ensureLife(c);
  const D = playerIllness(c);
  if (c.player.sick && !D) { c.player.sick = undefined; out.push({ t: 'dim', s: 'You feel well again.' }); }
  if (D) {
    const sym = (D as unknown as { symptoms?: Record<string, number> }).symptoms ?? {};
    const body = b as unknown as Record<string, number>;
    // an illness lasts world days, so its symptoms come every SYMPTOM_TURNS acting turns, not on every one
    if (c.player.turn % SYMPTOM_TURNS === 0) for (const [k, n] of Object.entries(sym)) if (typeof body[k] === 'number') body[k] = Math.max(0, Math.min(NEED_MAX, body[k]! + n));
    if (draw(c.world.S, 'symptom', c.player.id, 'turn:' + c.player.turn) < 0.1) out.push({ t: 'dim', s: symptomLine(D.word) });
    return out;
  }
  if (!h.on || h.z !== 0) return out;
  for (const e of c.chronicle.epidemicsAt(h.rx, h.ry, today(c))) {
    const E = e.outbreak.disease;
    // version 5: a body changed against it (a rad-proof mutation, a blessing) doesn't catch it
    if (c.version >= 5 && E.cure.some((t) => t !== 'medicine' && selfTags(c.registry, c.player, c.player.turn).includes(t))) continue;
    // close quarters (air, touch, belief) spread in towns; water and bites in the wild
    const town = !!h.rm.settlement;
    const via = E.transmission.some((t) => (town ? ['air', 'touch', 'belief', 'data'] : ['water', 'bite']).includes(t));
    if (!via) continue;
    if (draw(c.world.S, 'catch:' + E.id, c.player.id, 'turn:' + c.player.turn) < 0.01 * E.severity + (town ? 0.01 : 0)) {
      c.player.sick = { disease: E.id, since: c.clock.now(), until: c.clock.now() + realMsFor(E.days * 1440) };
      out.push({ t: 'text', s: (E as unknown as { catch: string }).catch });
      out.push(...journalAdd(c, 'sick', 'Fell ill with ' + E.word + '.'));
      break;
    }
  }
  return out;
}

// ---------------------------------------------------------------- property

export const HOUSE_PRICE = 120, UPKEEP = 5, SQUAT_WEEKS = 3;
/** A home someone built (version 5) falls to ruin when its owner stays away this many weeks. */
export const RUIN_WEEKS = 4;
export interface HomeOwner { pid: string; week: number; built?: boolean }
/** The built home in this room, if any (version 5): who owns it, and whether it is yours, in ruins or closed to others. */
export function builtHomeHere(c: GameContext): { id: string; name: string; own: HomeOwner | null; mine: boolean; ruined: boolean; closed: boolean } | null {
  const H = c.roomThings(c.key()).find((o) => o.id.startsWith('build:') && c.store.prop(o.id, 'owner'));
  if (!H) return null;
  const own = c.store.prop(H.id, 'owner') as HomeOwner;
  const ruined = weekOf(c) - own.week >= RUIN_WEEKS;
  return { id: H.id, name: H.name, own, mine: own.pid === c.player.id && !ruined, ruined, closed: c.store.prop(H.id, 'rules') === 'closed' };
}
/** Version 5: the home verb in a room with a built home (building answers it). */
export const homeHooks: ((c: GameContext) => Line[] | null)[] = [];
const ownerOf = (c: GameContext, id: string) => c.store.prop(id, 'owner') as { pid: string; week: number } | null | undefined;
/** The house in this room, if one stands here. */
function houseHere(c: GameContext) { return c.roomThings(c.key()).find((o) => o.kind === 'empty house') ?? null; }
/** Has a house been left so long unpaid that squatters moved in? */
function lapsed(c: GameContext, own: { pid: string; week: number }): boolean { return weekOf(c) - own.week >= SQUAT_WEEKS; }
/** The player owns the house in this room (and it hasn't lapsed). */
export function ownsHere(c: GameContext): boolean {
  if (!v4(c)) return false;
  if (c.version >= 5 && builtHomeHere(c)?.mine) return true;
  const H = houseHere(c);
  const own = H ? ownerOf(c, H.id) : null;
  return !!own && own.pid === c.player.id && !lapsed(c, own);
}

/** Buy the empty house here (town buy calls this for "buy house"). */
export function buyHouse(c: GameContext): Line[] | null {
  if (!v4(c)) return null;
  const H = houseHere(c);
  if (!H) return null;
  const own = ownerOf(c, H.id);
  if (own && !lapsed(c, own)) return say(own.pid === c.player.id ? 'It is already yours.' : 'Someone already owns this house.');
  const cur = localCurrency(c);
  if (!pay(c, playerAccount(c.player.id), 'sink:property', HOUSE_PRICE, cur, 'house ' + H.id)) return say('The house costs ' + money(HOUSE_PRICE, cur) + '. You don\'t have enough.');
  c.record({ op: 'set', id: H.id, prop: 'owner', value: { pid: c.player.id, week: weekOf(c) } });
  return [{ t: 'text', s: 'You pay ' + money(HOUSE_PRICE, cur) + ' and the key is yours. Upkeep is ' + money(UPKEEP, cur) + ' a week; type pay upkeep here to keep it.' }, ...journalAdd(c, 'property', 'Bought a house in ' + (c.world.room(...c.pos()).settlement?.name ?? 'town') + '.')];
}

function homeVerb(c: GameContext): Line[] {
  if (!v4(c)) return say('You have no home but the road.');
  if (c.version >= 5) for (const h of homeHooks) { const r = h(c); if (r) return r; }
  const H = houseHere(c);
  const cur = localCurrency(c);
  if (H) {
    const own = ownerOf(c, H.id);
    if (!own || lapsed(c, own)) return say((own ? 'Squatters have taken this house over; its owner stopped paying. ' : 'This house stands empty. ') + 'It can be bought for ' + money(HOUSE_PRICE, cur) + ': type buy house.');
    if (own.pid !== c.player.id) return say('This house belongs to ' + c.nameOfPlayer(own.pid) + '.');
    const due = Math.max(0, weekOf(c) - own.week);
    return say('This is your house. ' + (due ? 'Upkeep for ' + due + ' week' + (due > 1 ? 's' : '') + ' is due; after ' + SQUAT_WEEKS + ' unpaid weeks squatters move in.' : 'The upkeep is paid.') + ' You can sleep here safe and sound.');
  }
  const mine = c.store.log.filter((d) => d.op === 'set' && d.prop === 'owner' && (d.value as { pid?: string } | null)?.pid === c.player.id).map((d) => String((d as { id?: string }).id));
  const live = [...new Set(mine)].filter((id) => { const o = ownerOf(c, id); return o && o.pid === c.player.id && !lapsed(c, o); });
  if (!live.length) return say('You own no house. Empty houses can be bought in the bigger towns.');
  return say('You own ' + (live.length === 1 ? 'a house' : live.length + ' houses') + '. Go there to see to ' + (live.length === 1 ? 'it' : 'them') + '.');
}

function payVerb(c: GameContext, i: Intent): Line[] {
  const h = here(c);
  if (!h.on) return say('There is nobody here to pay.');
  const words = (i.raw + ' ' + i.text).toLowerCase();
  const cur = localCurrency(c), acct = playerAccount(c.player.id);
  if (/upkeep|house|rent/.test(words) || (!/fine|bounty/.test(words) && houseHere(c) && ownsHere(c))) {
    const H = houseHere(c);
    if (!H || !ownsHere(c)) return say('You have no house here to pay upkeep on.');
    const own = ownerOf(c, H.id)!;
    const due = Math.max(1, weekOf(c) - own.week);
    if (weekOf(c) - own.week <= 0) return say('The upkeep is paid up already.');
    if (!pay(c, acct, 'sink:upkeep', due * UPKEEP, cur, 'upkeep ' + H.id + ' week ' + weekOf(c))) return say('You need ' + money(due * UPKEEP, cur) + ' for the upkeep.');
    c.record({ op: 'set', id: H.id, prop: 'owner', value: { pid: c.player.id, week: weekOf(c) } });
    return say('You pay ' + money(due * UPKEEP, cur) + ' upkeep. The house is yours, clear.');
  }
  const R = c.world.society.realmOf(h.rx, h.ry);
  const owed = finesOwed(c, R.faction);
  if (!owed) return say('You owe nothing to ' + R.title + '.');
  if (!h.rm.settlement) return say('Fines are paid in town.');
  if (!pay(c, acct, 'sink:fines', owed, cur, 'fine ' + R.faction)) {
    const on = c.version >= FINE_V ? hireWay(c, c.actorHere()) : null;
    return [{ t: 'text', s: 'You owe ' + money(owed, cur) + ' and can\'t pay it all.' }, ...(on ? [on] : [])];
  }
  c.record({ op: 'set', id: R.faction, prop: fineProp(c.player.id), value: 0 });
  recordDeed(c, 'pay-fine', 'a fine');
  return say('You pay your fine of ' + money(owed, cur) + '. The matter is closed.');
}

// ---------------------------------------------------------------- the past (secret layer)

interface BackstoryDef { id: string; genres: string[]; line: string; dream: string; kin: string; greet: string; welcome: number; [k: string]: unknown }
export interface Past { story: Resolved<BackstoryDef>; home: { id: string; name: string; x: number; y: number }; kin: string }

/** Who the character was: a backstory and a birthplace drawn from the server's key. Null offline or before version 4. */
export function pastOf(c: GameContext): Past | null {
  if (!v4(c) || !c.secrets) return null;
  const [sx, sy] = c.world.start();
  const R = c.world.regionOf(sx, sy);
  const g = c.world.room(sx, sy, 0).genre ?? 'wild';
  const all = c.registry.at<BackstoryDef>('backstories', Math.max(4, R.v));
  const opts = all.filter((b) => b.genres.includes(g));
  const story = pick(c.secrets.stream('past', c.player.id, 'story'), opts.length ? opts : all);
  const homes = c.world.places.near(sx, sy, 3).filter((e) => e.type === 'settlement');
  if (!homes.length || !story) return null;
  const home = pick(c.secrets.stream('past', c.player.id, 'home'), homes.slice().sort((a, b) => (a.id < b.id ? -1 : 1)));
  const sq = c.world.room(home.x, home.y, 0);
  return { story, home: { id: home.id, name: home.name, x: home.x, y: home.y }, kin: sq.actor?.name ?? '' };
}
const knowsPast = (c: GameContext, f: string) => (c.player.past ?? []).includes(f);
function learnPast(c: GameContext, f: string): void { if (!knowsPast(c, f)) (c.player.past ??= []).push(f); }

/** A dream of the past when sleeping deeply (sleep calls this). */
export function pastDream(c: GameContext): string | null {
  const P = pastOf(c);
  if (!P || knowsPast(c, 'story')) return null;
  learnPast(c, 'story');
  (c.player.known ??= {})[P.home.id] = 1;
  return P.story.dream.replace('{home}', P.home.name) + ' When you wake you remember: ' + P.story.line.charAt(0).toLowerCase() + P.story.line.slice(1);
}

function pastTick(c: GameContext): Line[] {
  const P = pastOf(c);
  if (!P) return [];
  const out: Line[] = [];
  const rm = c.world.room(...c.pos());
  if (rm.settlement && rm.settlement.id === P.home.id && !knowsPast(c, 'home')) {
    learnPast(c, 'home');
    out.push({ t: c.version >= TOLD_V ? 'event' : 'hint', s: 'You know this place. The shape of the roofs, the smell of the hearths: you were born in ' + P.home.name + '.' });
    out.push(...journalAdd(c, 'past', 'Came home to ' + P.home.name + '.'));
  }
  const a = c.actorHere();
  if (knowsPast(c, 'home') && !knowsPast(c, 'kin') && a && c.key() === P.home.x + ',' + P.home.y + ',0') {
    learnPast(c, 'kin');
    out.push({ t: 'npc', s: P.story.greet.replace('{name}', a.name) });
    out.push({ t: 'dim', s: a.name + ' is your ' + P.story.kin + '.' });
    like(c, a.id, P.story.welcome);
    out.push(...journalAdd(c, 'past', 'Found my ' + P.story.kin + ', ' + a.name + ', in ' + P.home.name + '.'));
  }
  return out;
}

function remember(c: GameContext): Line[] {
  if (!v4(c)) return say('Before you opened your eyes there is only a blank.');
  const P = pastOf(c);
  if (!P) return say('You reach for what came before you woke, and find only fog.');
  const out: Line[] = [{ t: 'title', s: 'What you remember' }];
  if (knowsPast(c, 'story')) out.push({ t: 'text', s: P.story.line });
  if (knowsPast(c, 'home') || knowsPast(c, 'story')) out.push({ t: 'text', s: 'You were born in ' + P.home.name + (knowsPast(c, 'home') ? ', and you have been back.' : ', ' + distWord(Math.max(Math.abs(P.home.x - c.pos()[0]), Math.abs(P.home.y - c.pos()[1]))) + ' to the ' + compass(P.home.x - c.pos()[0], P.home.y - c.pos()[1]) + '.') });
  if (knowsPast(c, 'kin')) out.push({ t: 'text', s: 'Your ' + P.story.kin + ', ' + P.kin + ', still lives there.' });
  const dark = 3 - (c.player.past ?? []).length;
  if (dark > 0) out.push({ t: 'dim', s: dark === 3 ? 'Nothing yet. Dreams may bring something back.' : 'Some of it is still dark.' });
  return out;
}

// ---------------------------------------------------------------- history

function history(c: GameContext): Line[] {
  const h = here(c);
  if (!h.on) return say('Nobody here keeps a chronicle.');
  const R = c.world.society.realmOf(h.rx, h.ry);
  const out: Line[] = [{ t: 'title', s: 'The chronicle of ' + R.name }];
  const written = c.chronicle.recorded(c.store, R.id);
  const rows = written.length ? written : c.chronicle.events(R, today(c) - 2 * 48, today(c), c.store);
  const y0 = c.chronicle.yearOf(today(c));
  const when = (day: number) => { const n = y0 - c.chronicle.yearOf(day); return n <= 0 ? 'This year' : n === 1 ? 'Last year' : n + ' years ago'; };
  for (const e of rows.slice(-8)) out.push({ t: 'text', s: when(e.day) + ': ' + historyText(c, e.text) });
  if (!rows.length) out.push({ t: 'text', s: 'Nothing worth writing down has happened in living memory.' });
  const r = rulerNow(c, R);
  out.push({ t: 'dim', s: r.vacant ? ruleSentence(c, R, r) : r.player === c.player.id ? 'Now you rule as ' + r.title + '.' : 'Now ' + r.name + ' rules as ' + r.title + '.' });
  return out;
}

// ---------------------------------------------------------------- travellers

type Seen = { t: Traveller; w: Whereabouts & { journey: Journey } };
/**
 * Travellers in this room now. The compute budget decides how each is worked
 * out (stepped in full, or in closed form); both give the same answer, and
 * the first player to see a journey's outcome writes it down, so whoever
 * arrives first, it resolves the same way.
 */
export function travellersHere(c: GameContext): Seen[] {
  const h = here(c);
  if (!h.on || h.z !== 0) return [];
  const now = c.clock.now();
  const list = c.travellers.at(c.key(), now);
  if (!list.length) return list;
  const tiers = new Map(budget(c, h.rx, h.ry).map((b) => [b.id, b.tier]));
  return list.map((s) => {
    if (tiers.get(s.t.id) !== 'full') return s;
    const st = c.travellers.stepped(s.t, now);
    return { t: s.t, w: { ...s.w, phase: st.phase, at: st.at, index: st.index } };
  });
}

function resolveSeen(c: GameContext, s: Seen): void {
  const j = s.w.journey;
  if (!j.dest || (s.w.phase !== 'robbed' && s.w.phase !== 'trading' && s.w.phase !== 'back')) return;
  if (c.store.log.some((d) => d.op === 'resolve' && d.actor === s.t.id && d.epoch === j.epoch)) return;
  c.record({ op: 'resolve', actor: s.t.id, epoch: j.epoch, outcome: j.outcome === 'robbed' ? 'robbed' : 'sold', index: j.robbedAt });
}

/** "crate of scrap" to "crates of scrap", "water barrel" to "water barrels". */
export function plural(goods: string, n: number): string {
  if (n === 1) return goods;
  const i = goods.indexOf(' of ');
  const head = i > 0 ? goods.slice(0, i) : goods, rest = i > 0 ? goods.slice(i) : '';
  return (/(s|x|ch|sh)$/.test(head) ? head + 'es' : head + 's') + rest;
}

function travellerLine(c: GameContext, s: Seen, line?: 'talk'): string {
  const D = s.t.def as Resolved<TravellerDef>;
  const j = s.w.journey, g = c.world.room(...c.pos()).genre ?? 'wild';
  const beast = D.beast[g] ?? D.beast.wild ?? 'a pack';
  // version 31: a merchant's load is what they have left, not what they set out with
  const n = j.goods && c.version >= MERCHANT_V ? c.travellers.goodsLeft(s.t, j.epoch).length : j.load;
  const load = j.goods ? (n || 1) + ' ' + plural(j.goods, n || 1) : D.carries === 'faith' ? 'a staff and a shrine-token' : 'a satchel of letters';
  const key = line ?? (s.w.phase === 'out' || s.w.phase === 'back' || (s.w.phase === 'trading' && j.goods && n === 0) ? 'passing' : s.w.phase);
  const tpl = (D.lines as Record<string, string>)[key] ?? D.lines.passing;
  const target = s.w.phase === 'back' || !j.dest ? s.t.home : j.dest;
  const [x, y] = c.pos();
  const heading = compass(target.x - x, target.y - y) || 'on';
  const robbedAt = j.path[j.robbedAt] ? xyz(j.path[j.robbedAt]!) : [s.t.home.x, s.t.home.y];
  const place = c.world.regionName(...c.world.regionCoords(robbedAt[0]!, robbedAt[1]!));
  return tpl.replace('{name}', s.t.name).replace('{word}', D.word).replace('{beast}', beast).replace('{load}', load)
    .replace('{heading}', heading).replace('{dest}', target.name).replace('{from}', s.t.home.name).replace('{place}', place)
    .replace('{faith}', () => faithOf(c, s.t.home));
}
/** The god a traveller's home keeps faith with (version 5 pilgrims speak of it): the patron of its region. */
function faithOf(c: GameContext, home: { x: number; y: number }): string {
  const g = c.world.powers.patronAt(...c.world.regionCoords(home.x, home.y));
  return g ? g.name : 'the old gods';
}

/** Version 31: a merchant who is selling here says what and for how much when you ask to buy or for wares. */
export const MERCHANT_V = 31;
const merchantPrice = (c: GameContext, goods: string): number => { const K = c.world.kindDef(goods); return Math.max(2, Math.round(worth(c.registry, K, K.tags ?? []) * 1.2)); };
/** What the merchants here have left to sell, with the command to buy it (empty before version 31). */
/** Version 46 (round 17, #99): a merchant's goods are said as theirs, passing through. */
export const PASSING_V = 46;
export function merchantWares(c: GameContext): Line[] {
  if (c.version < MERCHANT_V) return [];
  const out: Line[] = [], opts: string[] = [];
  for (const s of travellersHere(c)) {
    const j = s.w.journey;
    if (!j.goods || s.w.phase === 'robbed' || s.w.phase === 'home') continue;
    const left = c.travellers.goodsLeft(s.t, j.epoch);
    if (!left.length) continue;
    // version 46: said as someone passing through, so the goods aren't taken for a keeper's here
    out.push({ t: 'npc', s: s.t.name + (c.version >= PASSING_V ? ', passing through,' : '') + ' has ' + left.length + ' ' + plural(j.goods, left.length) + ' to sell, at ' + money(merchantPrice(c, j.goods), localCurrency(c)) + ' each.' });
    opts.push('buy ' + j.goods);
  }
  if (opts.length) out.push({ t: 'suggest', s: 'You could try: ' + list(opts).replace(/ and ([^,]*)$/, ' or $1') + '.', opts });
  return out;
}

/** Buy goods from a merchant here (town buy calls this when the words match their goods). */
export function merchantBuy(c: GameContext, words: string[]): Line[] | null {
  if (!v4(c)) return null;
  for (const s of travellersHere(c)) {
    const j = s.w.journey;
    if (!j.goods || s.w.phase === 'robbed' || s.w.phase === 'home') continue;
    // version 31: a plural names them too ("buy recipe cards")
    if (!words.every((w) => j.goods!.includes(w) || w === 'goods' || (c.version >= MERCHANT_V && w.length > 3 && j.goods!.includes(w.replace(/e?s$/, ''))))) continue;
    const left = c.travellers.goodsLeft(s.t, j.epoch);
    if (!left.length) return say(s.t.name + ' has sold everything.');
    const cur = localCurrency(c);
    const price = merchantPrice(c, j.goods);
    if (!pay(c, playerAccount(c.player.id), actorAccount(s.t.id), price, cur, 'goods ' + left[0])) return say(s.t.name + ' wants ' + money(price, cur) + ' for ' + an(j.goods) + '. You can\'t pay that.');
    // spawned where you stand and handed over (a spawn straight into a pack is never listed in it)
    c.record({ op: 'spawn', id: left[0]!, kind: j.goods, at: c.key(), v: c.version, source: 'trade:' + s.t.id });
    c.transfer(left[0]!, c.key(), c.invKey);
    const tax = tariff(c, price, cur);
    return say('You buy ' + an(j.goods) + ' from ' + s.t.name + ' for ' + money(price, cur) + (tax ? ', and ' + money(tax, cur) + ' tariff' : '') + '.');
  }
  return null;
}

// ---------------------------------------------------------------- the boss's hoard

/** A boss died: its hoard says where it came from, if a robbery near here is the likely source. */
export function hoardProvenance(c: GameContext, thingIds: string[]): Line[] {
  if (!v4(c)) return [];
  const h = here(c);
  const rob = c.travellers.robberiesNear(h.rx, h.ry, c.clock.now())[0];
  const text = rob ? 'taken from ' + rob.t.name + ' the ' + rob.t.def.word + ' of ' + rob.t.home.name + ' on the road to ' + (rob.j.dest?.name ?? 'the market') : 'gathered over long years from travellers who never came home';
  for (const id of thingIds) if (!c.store.prop(id, 'provenance')) c.record({ op: 'set', id, prop: 'provenance', value: text });
  return [{ t: 'dim', s: 'Among the hoard: things ' + text + '.' }];
}

// ---------------------------------------------------------------- curfew and weapons

function curfewTick(c: GameContext, h: ReturnType<typeof here>, moved = false): Line[] {
  if (!h.rm.settlement || h.z !== 0) return [];
  // version 42: nobody is fined while being brought back from death (round 17: fined on the cot, at night, with no light)
  if (c.version >= REVIVE_V && (c.player.grace ?? 0) > c.player.turn) return [];
  const out: Line[] = [];
  const day = today(c);
  const once = (what: string) => { const k = 'law:' + what + ':' + day + ':' + h.rm.settlement!.id; const b = c.player.body as unknown as { lawSeen?: string[] }; b.lawSeen ??= []; if (b.lawSeen.includes(k)) return false; b.lawSeen.push(k); if (b.lawSeen.length > 40) b.lawSeen.shift(); return true; };
  const fines = c.version >= FINE_V;
  const dark = c.lightHere(true) === 'dark';
  if (c.phase() === 'night' && lawsHere(c).some((l) => l.act === 'break-curfew') && dark && !c.player.sneaking && !ownsHere(c)) {
    if (!fines) { if (once('curfew')) out.push(...breakLaw(c, 'break-curfew', 'the curfew')); }
    else {
      // version 44: the watch warns first, and fines only someone still walking the dark streets a while later
      // (round 17: fined on arrival, and while resting or eating)
      const k = day + ':' + h.rm.settlement.id, w = c.player.curfewWarned;
      if (!w || w.k !== k) { c.player.curfewWarned = { k, turn: c.player.turn }; out.push({ t: 'event', s: phraseOf(c, 'law.curfew.warn') ?? 'The watch is about. After dark, this town wants you indoors or carrying a light.' }); }
      else if (moved && c.player.turn - w.turn >= CURFEW_GRACE && once('curfew')) out.push(...breakLaw(c, 'break-curfew', 'the curfew'));
    }
  }
  out.push(...weaponLaw(c, once));
  return out;
}

/** The weapon law. From version 44 a weapon in hand is slung on coming into town (the first time in a day, with a
 * word), and a fine falls only on someone who takes it in hand again there (round 17: up to 26 fines a run, most as a
 * walk arrived, after the game itself had offered to wield the weapon). */
function weaponLaw(c: GameContext, once: (what: string) => boolean): Line[] {
  const wid = c.player.equipped?.wield, o = wid ? c.thing(wid) : undefined;
  // (version 51, #355: only a weapon still carried; one taken from you is not slung)
  if (o && c.version >= CARRIED_V && !c.inventory().some((t) => t.id === o.id)) { delete c.player.equipped!.wield; return []; }
  if (!o || !c.world.kindDef(o.kind)?.weapon || !lawsHere(c).some((l) => l.act === 'bare-weapon')) return [];
  if (c.version < FINE_V) return once('weapon') ? breakLaw(c, 'bare-weapon', 'the weapon law') : [];
  // version 48 (#149): coming in from outside town, the weapon is slung again however often you come and go that day; a
  // fine falls only on taking it in hand inside the town
  const from = (c.player.trail ?? []).slice(-1)[0];
  const cameIn = c.version >= SLING_V && !!from && from !== c.key() && (() => { const [fx, fy, fz] = from.split(',').map(Number) as [number, number, number]; return fz !== 0 || c.world.room(fx, fy, 0).settlement?.id !== c.world.room(...c.pos()).settlement?.id; })();
  if (once('weapon-slung') || cameIn) {
    delete c.player.equipped!.wield;
    c.player.slung = o.id;
    if (c.version >= SLING_SAID_V) {
      const town = c.world.room(...c.pos()).settlement?.id ?? '', day = today(c), said = ((c.player as { slungSaid?: Record<string, number> }).slungSaid ??= {});
      const quiet = said[town] === day;
      said[town] = day;
      (c.player as { slungQuiet?: boolean }).slungQuiet = quiet;
      if (quiet) return [];
    }
    return [{ t: 'event', s: fill(phraseOf(c, 'law.weapon.slung') ?? 'You sling {it}, as the law here asks.', { it: 'the ' + o.name }) }];
  }
  return once('weapon') ? breakLaw(c, 'bare-weapon', 'the weapon law') : [];
}

/** Version 44: out of a town that wants blades slung, the weapon slung there is taken in hand again. */
function unsling(c: GameContext): Line[] {
  const id = c.player.slung;
  if (!id || c.version < FINE_V) return [];
  const [x, y, z] = c.pos();
  if (z === 0 && c.world.room(x, y, z).settlement && lawsHere(c).some((l) => l.act === 'bare-weapon')) return [];
  delete c.player.slung;
  const o = c.inventory().find((t) => t.id === id);
  if (!o || c.player.equipped?.wield) return [];
  (c.player.equipped ??= {}).wield = o.id;
  if (c.version >= SLING_SAID_V && (c.player as { slungQuiet?: boolean }).slungQuiet) return [];
  return [{ t: 'dim', s: fill(phraseOf(c, 'law.weapon.drawn') ?? 'You take {it} in hand again.', { it: 'the ' + o.name }) }];
}
holsterHooks.push((c) => {
  if (c.version < FINE_V) return false;
  const [x, y, z] = c.pos();
  return z === 0 && !!c.world.room(x, y, z).settlement && lawsHere(c).some((l) => l.act === 'bare-weapon');
});

// ---------------------------------------------------------------- boards

/** What a town's notice board or market board says now (read calls this). Null for anything else. */
export function boardText(c: GameContext, kind: string): Line[] | null {
  if (!v4(c) || (kind !== 'notice board' && kind !== 'market board')) return null;
  const h = here(c);
  if (!h.on) return null;
  if (kind === 'notice board') {
    const ls = lawsHere(c);
    const R = c.world.society.realmOf(h.rx, h.ry);
    return [{ t: 'title', s: byOrder(c, R) },
      ...(ls.length ? ls.map((l) => ({ t: 'text' as const, s: l.line })) : [{ t: 'text' as const, s: 'The board is bare of laws; only old nail holes.' }])];
  }
  // the market board: what merchants bring this week, and where the money went
  const out: Line[] = [{ t: 'title', s: 'The market board' }];
  const cur = localCurrency(c);
  const seen = new Set<string>();
  for (const { t, w } of c.travellers.near(h.x, h.y, c.clock.now())) {
    const j = w.journey;
    if (!j.goods || !j.dest || seen.has(t.id)) continue;
    seen.add(t.id);
    const K = c.world.kindDef(j.goods);
    out.push({ t: 'text', s: cap(t.name) + ' brings ' + plural(j.goods, 2) + ' from ' + t.home.name + ' to ' + j.dest.name + ', about ' + money(Math.max(2, Math.round(worth(c.registry, K, K.tags ?? []) * 1.2)), cur) + ' each.' });
    if (out.length > 4) break;
  }
  if (out.length === 1) out.push({ t: 'text', s: 'No merchants are expected this week.' });
  const robbed = c.travellers.robberiesNear(h.rx, h.ry, c.clock.now(), 4)[0];
  if (robbed) out.push({ t: 'dim', s: 'Chalked in red: ' + robbed.t.name + ' was robbed on the road to ' + (robbed.j.dest?.name ?? 'market') + '. Travel in company.' });
  return out;
}

// ---------------------------------------------------------------- the system

function tick(c: GameContext): Line[] {
  if (!v4(c) || c.player.ended) return [];
  const h = here(c);
  const out: Line[] = [];
  const moved = c.player.lastTick !== c.key();
  c.player.lastTick = c.key();
  if (moved) out.push(...trapTick(c));
  out.push(...diseaseTick(c, h));
  out.push(...unsling(c));
  if (h.on) {
    out.push(...curfewTick(c, h, moved));
    if (moved) out.push(...pastTick(c));
  }
  return out;
}

/** From version 28, a town's evening music is a whole sentence. */
export const MUSIC_V = 28;

function describe(c: GameContext): string[] {
  const h = here(c);
  if (!h.on) return [];
  const out: string[] = [];
  if (h.z === 0 && h.rm.settlement?.square) {
    const rs = c.world.society.regionSociety(h.rx, h.ry);
    out.push(rs.culture.custom);
    // version 28: the music is told in a sentence of its own, not left as a bare phrase
    const tune = c.version >= MUSIC_V ? c.registry.get<{ id: string; options: string[] }>('phrases', 'town.music')?.options[0] : undefined;
    if (c.phase() === 'dusk' || c.phase() === 'night') out.push(tune ? tune.replace('{music}', rs.culture.music) : rs.culture.music);
    for (const e of c.chronicle.epidemicsAt(h.rx, h.ry, today(c)).slice(0, 1)) out.push(e.outbreak.disease.line);
  }
  const line = rarityLine(rarityOf(c.world, h.x, h.y, h.z, c.creatures));
  // version 34: in a town, what makes the place stand out is said on its square, not in every street
  if (line && !(c.version >= TRAVEL_V && h.z === 0 && h.rm.settlement && !h.rm.settlement.square)) out.push(line);
  return out;
}

function present(c: GameContext): Line[] {
  if (!v4(c)) return [];
  const out: Line[] = [];
  for (const s of travellersHere(c)) { resolveSeen(c, s); out.push({ t: 'npc', s: travellerLine(c, s) }); }
  const a = c.actorHere();
  if (a) { const D = personIll(c, a); if (D) out.push({ t: 'dim', s: (D as unknown as { sick: string }).sick.replace('{name}', a.name) }); }
  const k = c.key(), T = trapAt(c, k), st = trapState(c, k);
  if (T && st === 'sprung') out.push({ t: 'dim', s: T.line });
  else if (T && !st && c.player.traps?.[k]) out.push({ t: 'dim', s: cap(an(T.word)) + ' lies here; you step around it.' });
  out.push(...trapSigns(c));
  out.push(...snareCatch(c));
  return out;
}

/** Version 25: a trap shows a sign one room before it, so harm never comes out of nowhere (packs/text/aim-v25.json). */
export const SIGN_V = 25;
/** Version 29: signs on the surface too, and the way said in words. */
export const SIGN2_V = 29;
/** Version 51 (#414): a sign for a trap since made safe or set off is forgotten (round 30 disarmed one and was then kept
 * out of its room as "warned of", going round three rooms below ground). */
export const SIGN_GONE_V = 51;
export const SIGN_QUIET_V = 51, SIGN_AGAIN = 300;
/** Toward a 10, second plan, item 4: from the surface, the sign down below is said once a room (and on a look, or with a reason to go down). */
export const SIGN_ONCE_V = 51;
/** A reason to go down from here: a job below in this region, or a delve whose way in this is. */
function belowReason(c: GameContext, x: number, y: number): boolean {
  const r = c.world.regionCoords(x, y).join(',');
  if ((c.player.quests ?? []).some((q) => q.state === 'open' && q.target && Number(q.target.split(',')[2]) < 0 && c.world.regionCoords(...(q.target.split(',').map(Number) as [number, number])).join(',') === r)) return true;
  const d = (c.player as { deep?: { now?: { x: number; y: number } } }).deep?.now;
  return !!d && d.x === x && d.y === y;
}
function trapSigns(c: GameContext): Line[] {
  if (c.version < SIGN_V) return [];
  if (c.version >= SIGN_GONE_V && c.player.signs) for (const k of Object.keys(c.player.signs)) if (trapState(c, k)) delete c.player.signs[k];
  const [x, y, z] = c.pos();
  // version 29: on the surface too, so a trap just inside a cave mouth shows before you climb down
  if (z >= 0 && c.version < SIGN2_V) return [];
  const ways: string[] = [];
  for (const [d, e] of Object.entries(c.world.exits(x, y, z))) {
    if (!e.to || e.blocked) continue;
    const to = e.to.join(',');
    if (trapAt(c, to) && !trapState(c, to) && !c.player.traps?.[to]) { ways.push(d); (c.player.signs ??= {})[to] = 1; }
  }
  // toward a 10 over 5,000 turns, item 6: from the surface, a sign down below is said on a look, when there is a reason to
  // go down (a job or a delve below here), or once in SIGN_AGAIN turns; it still warns the offers off (`signs`)
  if (c.version >= SIGN_QUIET_V && z >= 0 && ways.includes('d') && !belowReason(c, x, y)) {
    const k = c.key(), said = ((c.player as { signSaid?: Record<string, number> }).signSaid ??= {}), t = c.player.turn ?? 0;
    if (!(c as { looking?: boolean }).looking && (c.version >= SIGN_ONCE_V ? said[k] !== undefined : t - (said[k] ?? -1e9) < SIGN_AGAIN)) ways.splice(ways.indexOf('d'), 1);
    else said[k] = t;
  }
  if (!ways.length) return [];
  if (c.version >= SIGN2_V) {
    const said: Record<string, string> = { n: 'to the north', s: 'to the south', e: 'to the east', w: 'to the west', u: 'up above', d: 'down below' };
    const ph2 = c.registry.get<{ id: string; options: string[] }>('phrases', 'trap.sign2')?.options;
    if (ph2) { const l: Line = { t: 'dim', s: pick(c.world.streamFor('trap', c.key(), 'sign'), ph2).replace('{dir}', list(ways.map((d) => said[d] ?? d))) }; warnings.add(l); return [l]; }
  }
  const ph = c.registry.get<{ id: string; options: string[] }>('phrases', 'trap.sign')?.options;
  return ph ? [{ t: 'dim', s: pick(c.world.streamFor('trap', c.key(), 'sign'), ph).replace('{dir}', list(ways)) }] : [];
}

/** What the society system adds to a version 4 picture: travellers, a sick person, a trap you know of, your house, a plague. No deltas: a picture changes nothing. */
function picture(c: GameContext, a: Art4): void {
  const h = here(c);
  if (!h.on || c.lightHere() === 'dark') return;
  const genre = h.rm.genre ?? 'wild';
  a.travellers = travellersHere(c).slice(0, 2).map((s) => ({
    id: s.t.id, body: s.t.def.id === 'pilgrim' ? 'robe' : bodyOf('traveller', genre === 'high-fantasy' ? 'wild' : genre),
    beast: s.w.phase === 'robbed' ? null : s.t.def.beast[genre] ?? null, cloak: h32(s.t.id) % 6,
  }));
  const p = c.actorHere();
  if (a.person && p && personIll(c, p)) a.person.ill = true;
  const k = c.key(), T = trapAt(c, k), st = trapState(c, k);
  if (T && st) a.marks.push('trap:' + st);
  else if (T && c.player.traps?.[k]) a.marks.push('trap:hidden');
  if (ownsHere(c)) a.marks.push('house:owned');
  if (h.z === 0 && c.chronicle.epidemicsAt(h.rx, h.ry, today(c)).length) a.marks.push('plague:mark');
  for (const t of a.things) if (c.store.prop(t.id, 'set')) t.marks.push('snare:set');
}

export const societySystem: System = {
  id: 'society',
  description: 'Realms, laws, news, reputation, jobs, property, stealth, traps, disease, travellers and the past (stage 4).',
  actions: {
    news: (c) => news(c),
    laws: (c) => laws(c),
    standing: (c) => standing(c),
    work: (c) => work(c),
    sneak: (c) => sneak(c),
    steal,
    disarm: (c) => disarm(c),
    remember: (c) => remember(c),
    history: (c) => history(c),
    pay: payVerb,
    set: setThing,
    home: (c) => homeVerb(c),
  },
  tick, describe, present, picture,
};

/** A sick person is caught up in the world's events (engine/tiers.ts). */
tierHooks.push((c, a) => personIll(c, a) !== null);

/** Version 47 (issue #213): a day's work going here, or someone in this town hiring now, is offered before a sight. */
// (first of all the ways to earn: work here and now)
earnHooks.unshift((c) => {
  if (c.version < EARN_V || c.player.workedOn === today(c) || c.pos()[2] !== 0 || !here(c).on) return null;
  const a = c.actorHere(), J = a?.person ? c.registry.all<JobDef>('jobs').find((j) => j.people.includes(a.person!)) : undefined;
  if (!a || !J || whereabouts(c.registry, a.person!, c.phase()) !== 'work' || opinion(c, a.id) <= -25 || ensureLife(c).fatigue + J.fatigue > NEED_MAX) return null;
  const ph = c.world.phrases('next.work')[0] ?? '{who} takes on hands by the day. You could try: work.';
  return { cmd: 'work', say: ph.replace('{who}', a.name) };
});
earnHooks.push((c) => {
  if (c.version < EARN_V || c.player.workedOn === today(c) || c.pos()[2] !== 0 || !here(c).on) return null;
  const a = c.actorHere();
  const way = hireWay(c, a ?? null), cmd = way?.opts?.[0];
  return way && cmd && typeof way.s === 'string' ? { cmd, say: way.s } : null;
});

/** Version 51 (#355): the weapon law slings only a weapon still carried. */
export const CARRIED_V = 51;
/** Version 51 (#399): someone pointed to for work must be at work when the player could get there, `d` rooms off at
 * `WALK_ROOM_MIN` world minutes a room, not only now (round 30 walked to towns for work at dusk and found them asleep). */
export const ARRIVE_WORK_V = 51, WALK_ROOM_MIN = 5;
export function atWorkBy(c: GameContext, person: string, d: number): boolean {
  const now = c.clock.now();
  if (whereabouts(c.registry, person, c.version >= ARRIVE_WORK_V ? phaseOf(worldHour(now)) : c.phase()) !== 'work') return false;
  return c.version < ARRIVE_WORK_V || whereabouts(c.registry, person, phaseOf(worldHour(now + realMsFor(d * WALK_ROOM_MIN)))) === 'work';
}
/** Version 47: out in the open, not worked today, the nearest town you know where someone hires by the day and is at work
 * now, within a walk: a journey there before a sight. */
earnHooks.push((c) => {
  const [x, y, z] = c.pos();
  if (c.version < EARN_V || c.player.workedOn === today(c) || z !== 0 || c.world.room(x, y, z).settlement) return null;
  const jobs = c.registry.all<JobDef>('jobs');
  const towns = c.world.places.near(x, y, 1).filter((e) => e.type === 'settlement' && e.d >= 2).sort((a, b) => a.d - b.d);
  for (const e of towns) {
    if (!walkable(c, e)) continue;
    const st = c.world.places.settlementAt(e.x, e.y)?.s;
    const hires = st?.cells.some((cell) => {
      const [cx, cy] = cell.split(',').map(Number) as [number, number];
      const a = c.world.room(cx, cy, 0).actor;
      return !!a?.person && jobs.some((j) => j.people.includes(a.person!)) && atWorkBy(c, a.person, e.d);
    });
    if (!hires) continue;
    const cmd = 'travel to ' + e.name.toLowerCase();
    const ph = c.world.phrases('next.work.town')[0] ?? 'There is work by the day in {town}. You could try: {cmd}.';
    return { cmd, to: e.name, say: ph.replace('{town}', e.name).replace('{dir}', compass(e.x - x, e.y - y)).replace('{cmd}', cmd) };
  }
  return null;
});
