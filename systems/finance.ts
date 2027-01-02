/**
 * Banks, loans, tolls and black markets (stage 6, realms drawn at version 6).
 *
 * Each kind of government has a charter (packs/charters): the toll on roads into
 * its realm, whether it keeps a bank and at what weekly interest, the goods it
 * may outlaw (one is drawn per realm on the realm's own stream), and how often
 * its guards search travellers at the border.
 *
 * - **Banks** are accounts held by the realm. Savings sit in
 *   `deposit:<realm>:<player>`, so they are safe from thieves and from death,
 *   and an heir takes them. Loans come out of `bank:<realm>`, whose capital is
 *   paid once from `faucet:bank`. A loan is a `loan:<realm>:<player>` record of
 *   what was owed on which day; what is owed now is a closed form of the weeks
 *   since (simple interest), so nothing ticks. A loan unpaid past its due day is
 *   a default: a deed people talk of, and no more credit until it is paid.
 * - **Tolls** are paid to `sink:toll` when a player crosses into a realm along a
 *   road, at most once a day per realm. Those who can't pay slip through as tax
 *   evaders.
 * - **Black markets**: shops won't buy what the realm outlaws, a fence in town
 *   pays well over the odds for it (and the deed is smuggling), and the guards
 *   may search you at the border and seize it (`seized:<realm>`).
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { crossHooks, moveHooks } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Entry, Resolved } from '../engine/packs.js';
import type { Realm } from '../engine/society.js';
import type { Thing } from '../engine/world.js';
import { localCurrency, money, pay, playerAccount, worth } from '../engine/economy.js';
import { recordDeed } from '../engine/rumours.js';
import { worldDay } from '../engine/calendar.js';
import { holderOf } from '../engine/war.js';
import { draw } from '../engine/streams.js';
import { journalAdd } from '../engine/life.js';
import { things } from '../engine/text.js';
import { sellHooks } from './town.js';
import { GRAMMAR_V } from '../engine/game.js';

/** What is outlawed, in words: from version 44 "strong drink is outlawed", not "anything drink is outlawed". */
function outlawed(c: GameContext, tag: string): string {
  return (c.version >= GRAMMAR_V && c.world.phrases('outlawed.' + tag)[0]) || 'anything ' + tag + ' is outlawed';
}
const capFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const FINANCE_V = 6;
/** Version 46 (round 16, #126): what guards take at a border is counted ("two bottles of grog"), not listed twice. */
export const SEIZED_V = 46;
/** What a realm's bank starts with to lend, paid once from faucet:bank. */
export const BANK_CAPITAL = 400;
/** The most one player may owe a bank at once. */
export const LOAN_MAX = 60;
/** Weeks a loan runs before it falls due. */
export const LOAN_WEEKS = 6;
/** A fence pays this many times what a shop would. */
export const FENCE_MULT = 2;

export interface CharterDef extends Entry { government: string; toll: number; bank: boolean; rate: number; contraband: string[]; search: number }
export interface Loan { owed: number; day: number; due: number; defaulted?: boolean }

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const today = (c: GameContext) => worldDay(c.clock.now());

/** The realm at a cell, and its charter, when both are version 6. */
export function charterAt(c: GameContext, x: number, y: number): { R: Realm; C: Resolved<CharterDef> } | null {
  if (c.version < FINANCE_V || c.world.regionOf(x, y).v < 4) return null;
  // a region given away by treaty keeps the money rules of the realm that holds it now
  const R = holderOf(c, ...c.world.regionCoords(x, y), worldDay(c.clock.now()));
  if (R.v < FINANCE_V) return null;
  const C = c.registry.all<CharterDef>('charters').find((h) => h.government === R.government.id);
  return C ? { R, C } : null;
}
export const charterHere = (c: GameContext) => { const [x, y] = c.pos(); return charterAt(c, x, y); };

/** The goods a realm outlaws (a tag), or null. Drawn once per realm. */
export function contrabandOf(c: GameContext, R: Realm, C: CharterDef): string | null {
  if (!C.contraband.length) return null;
  if (draw(c.world.S, 'finance', R.id, 'banned') < 0.25) return null;
  return C.contraband[Math.floor(draw(c.world.S, 'finance', R.id, 'contraband') * C.contraband.length)]!;
}
/** Version 51 (#394): water, brews and medicine are never strong drink. Round 30's guards searched packs for strong drink and
 * took a water bottle, and the walk stopped at the border five times over it. */
export const WATER_V = 51;
/** Whether a thing is outlawed under a contraband tag. */
export const isBanned = (c: GameContext, o: Thing, t: string) => o.tags.includes(t) && !(c.version >= WATER_V && t === 'drink' && (/water/.test(o.kind) || o.tags.some((g) => g === 'brew' || g === 'medicine' || g === 'cure')));
export const isContraband = (c: GameContext, o: Thing, R: Realm, C: CharterDef) => { const t = contrabandOf(c, R, C); return !!t && isBanned(c, o, t); };

const bankAcct = (R: Realm) => 'bank:' + R.id;
const depositAcct = (R: Realm, pid: string) => 'deposit:' + R.id + ':' + pid;
const loanId = (R: Realm, pid: string) => 'loan:' + R.id + ':' + pid;

/** What a loan comes to on a day: what was owed, plus simple interest for each full week since. */
export function owedOn(L: Loan, day: number, rate: number): number {
  if (L.owed <= 0) return 0;
  const weeks = Math.max(0, Math.floor((day - L.day) / 7));
  return L.owed + Math.ceil(L.owed * rate * weeks / 100);
}
export function loanOf(c: GameContext, R: Realm, pid = c.player.id): Loan | null {
  const L = c.store.prop(loanId(R, pid), 'loan') as Loan | undefined;
  return L && L.owed > 0 ? L : null;
}
/** Every loan a player has, in any realm: what heirs inherit. */
export function loansOf(c: GameContext, pid: string): { realm: string; loan: Loan }[] {
  return c.store.log.filter((d) => d.op === 'set' && (d as { id: string }).id.startsWith('loan:') && (d as { id: string }).id.endsWith(':' + pid))
    .map((d) => (d as { id: string }).id).filter((id, i, a) => a.indexOf(id) === i)
    .map((id) => ({ realm: id.split(':')[1]!, loan: c.store.prop(id, 'loan') as Loan })).filter((r) => r.loan && r.loan.owed > 0);
}

function atBank(c: GameContext): { R: Realm; C: Resolved<CharterDef>; cur: string } | Line[] {
  const h = charterHere(c);
  const [x, y, z] = c.pos();
  if (!h || z !== 0 || !c.world.room(x, y, z).settlement) return say('There is no bank here. Banks keep their counters in towns.');
  if (!h.C.bank) return say(h.R.name + ' keeps no bank. Under ' + h.R.government.id.replace(/-/g, ' ') + ' rule, coin stays in purses.');
  const cur = h.R.currency;
  if (!c.store.paidOnce('faucet:bank', bankAcct(h.R), 'capital')) pay(c, 'faucet:bank', bankAcct(h.R), BANK_CAPITAL, cur, 'capital', 'world');
  return { ...h, cur };
}
const amountOf = (i: Intent) => { const m = /(\d+)/.exec(i.text); return m ? Number(m[1]) : null; };

/** Mark a loan past due as a default, once: the news and no more credit. */
function checkDefault(c: GameContext, R: Realm, C: CharterDef): Loan | null {
  const L = loanOf(c, R);
  if (!L || L.defaulted || today(c) <= L.due) return L;
  const D = { ...L, defaulted: true };
  c.record({ op: 'set', id: loanId(R, c.player.id), prop: 'loan', value: D });
  recordDeed(c, 'default', 'a debt to the bank of ' + R.name);
  void C;
  return D;
}

function account(c: GameContext): Line[] {
  const b = atBank(c);
  if (Array.isArray(b)) return b;
  const { R, C, cur } = b;
  const saved = c.store.balance(depositAcct(R, c.player.id), cur);
  const L = checkDefault(c, R, C);
  const out = ['The bank of ' + R.name + ' holds ' + money(saved, cur) + ' of yours.'];
  if (L) out.push('You owe it ' + money(owedOn(L, today(c), C.rate), cur) + (L.defaulted ? ', long past due.' : ', due in ' + Math.max(0, L.due - today(c)) + ' days.'));
  else out.push('It lends up to ' + money(LOAN_MAX, cur) + ' at ' + C.rate + ' in a hundred a week, for ' + LOAN_WEEKS + ' weeks.');
  return say(out.join(' '));
}

function deposit(c: GameContext, i: Intent): Line[] {
  const b = atBank(c);
  if (Array.isArray(b)) return b;
  const n = amountOf(i);
  if (!n) return say('Deposit how much? For example: deposit 10.');
  if (!pay(c, playerAccount(c.player.id), depositAcct(b.R, c.player.id), n, b.cur, 'deposit')) return say('You haven\'t got ' + money(n, b.cur) + '.');
  return say('The clerk counts your ' + money(n, b.cur) + ' into the strongroom. The bank of ' + b.R.name + ' holds ' + money(c.store.balance(depositAcct(b.R, c.player.id), b.cur), b.cur) + ' of yours.');
}

function withdraw(c: GameContext, i: Intent): Line[] {
  const b = atBank(c);
  if (Array.isArray(b)) return b;
  const have = c.store.balance(depositAcct(b.R, c.player.id), b.cur);
  const n = amountOf(i) ?? have;
  if (!have) return say('The bank of ' + b.R.name + ' holds nothing of yours.');
  if (!pay(c, depositAcct(b.R, c.player.id), playerAccount(c.player.id), Math.min(n, have), b.cur, 'withdraw')) return say('The clerk shakes their head.');
  return say('The clerk counts out ' + money(Math.min(n, have), b.cur) + '.');
}

function borrow(c: GameContext, i: Intent): Line[] {
  const b = atBank(c);
  if (Array.isArray(b)) return b;
  const { R, C, cur } = b;
  const L = checkDefault(c, R, C);
  if (L?.defaulted) return say('"You still owe us from before, long past due. Pay that first."', 'npc');
  const n = amountOf(i);
  if (!n) return say('Borrow how much? The bank lends up to ' + money(LOAN_MAX, cur) + '.');
  const now = L ? owedOn(L, today(c), C.rate) : 0;
  if (now + n > LOAN_MAX) return say('"We lend no one more than ' + money(LOAN_MAX, cur) + ' at once."', 'npc');
  if (!pay(c, bankAcct(R), playerAccount(c.player.id), n, cur, 'loan')) return say('"The strongroom is short this week. Come back."', 'npc');
  const due = L ? L.due : today(c) + LOAN_WEEKS * 7;
  c.record({ op: 'set', id: loanId(R, c.player.id), prop: 'loan', value: { owed: now + n, day: today(c), due } satisfies Loan });
  return [{ t: 'text', s: 'You sign for ' + money(n, cur) + '. You owe the bank of ' + R.name + ' ' + money(now + n, cur) + ', and ' + C.rate + ' in a hundred more each week until it is paid. It falls due in ' + (due - today(c)) + ' days.' }, ...journalAdd(c, 'debt', 'Borrowed ' + money(n, cur) + ' from the bank of ' + R.name + '.')];
}

function repay(c: GameContext, i: Intent): Line[] {
  const b = atBank(c);
  if (Array.isArray(b)) return b;
  const { R, C, cur } = b;
  const L = loanOf(c, R);
  if (!L) return say('You owe the bank of ' + R.name + ' nothing.');
  const owed = owedOn(L, today(c), C.rate);
  const n = Math.min(amountOf(i) ?? owed, owed);
  if (!pay(c, playerAccount(c.player.id), bankAcct(R), n, cur, 'repay')) return say('You haven\'t got ' + money(n, cur) + '.');
  const left = owed - n;
  c.record({ op: 'set', id: loanId(R, c.player.id), prop: 'loan', value: { owed: left, day: today(c), due: L.due, ...(left && L.defaulted ? { defaulted: true } : {}) } satisfies Loan });
  if (!left) recordDeed(c, 'clear-debt', 'a debt to the bank of ' + R.name);
  return say(left ? 'You pay ' + money(n, cur) + '. You still owe ' + money(left, cur) + '.' : 'You pay off your loan. You owe the bank of ' + R.name + ' nothing.');
}

function fence(c: GameContext, i: Intent): Line[] {
  const h = charterHere(c);
  const [x, y, z] = c.pos();
  if (!h || z !== 0 || !c.world.room(x, y, z).settlement) return say('Nobody here buys on the quiet.');
  const banned = contrabandOf(c, h.R, h.C);
  if (!banned) return say('Nothing is outlawed in ' + h.R.name + ', so nobody here pays extra for anything.');
  const words = i.text.toLowerCase().split(/\s+/).filter((w) => w && !c.parser.filler.has(w));
  if (!words.length) return say('In ' + h.R.name + ' ' + outlawed(c, banned) + ', and someone in town pays well for it. Fence what?');
  const r = c.resolve(words, c.inventory().map((o) => ({ o, where: 'inv' as const })));
  if ('err' in r) return say('You aren\'t carrying that.');
  const o = r.list[0]!.o;
  if (!isBanned(c, o, banned)) return say((c.version >= GRAMMAR_V && c.world.phrases('outlawed.bring')[0]) || '"That\'s not worth the risk to me. Bring me something ' + banned + '."', 'npc');
  const cur = localCurrency(c), acct = 'actor:fence:' + h.R.id;
  if (!c.store.paidOnce('faucet:float', acct, 'fence')) pay(c, 'faucet:float', acct, 200, cur, 'fence', 'world');
  const price = worth(c.registry, c.world.kindDef(o.kind), o.tags) * FENCE_MULT;
  if (c.store.balance(acct, cur) < price) return say('"I\'m out of coin. Come back another week."', 'npc');
  if (!c.transfer(o.id, c.invKey, 'fence:' + h.R.id)) return say('It is gone.');
  pay(c, acct, playerAccount(c.player.id), price, cur, 'fence ' + o.kind);
  recordDeed(c, 'smuggle', an(o.name));
  return [{ t: 'npc', s: 'A quiet word in a back room. The ' + o.name + ' goes under a cloth, and ' + money(price, cur) + ' comes across the table.' }];
}
const an = (w: string) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;

/** Version 51: a toll the player can't pay is waved through, and no deed is told of it. */
export const WAVED_V = 51;
const phraseOf = (c: GameContext, id: string, fill: Record<string, string>) => Object.entries(fill).reduce((t, [k, v]) => t.split('{' + k + '}').join(v), c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? '');
/** Crossing into another realm along a road: the toll, and maybe a search. */
export function border(c: GameContext, from: [number, number, number]): Line[] {
  const [x, y, z] = c.pos();
  if (z !== 0) return [];
  const to = charterAt(c, x, y);
  if (!to) return [];
  const [fx, fy] = c.world.regionCoords(from[0], from[1]), [tx, ty] = c.world.regionCoords(x, y);
  if (fx === tx && fy === ty) return [];
  const was = holderOf(c, fx, fy, today(c));
  if (was.id === to.R.id) return [];
  const rm = c.world.room(x, y, z);
  if (!rm.road && !rm.settlement) return [];
  const out: Line[] = [];
  const cur = to.R.currency, why = 'toll:' + to.R.id + ':' + today(c);
  if (to.C.toll > 0 && !c.store.paidOnce(playerAccount(c.player.id), 'sink:toll', why)) {
    if (pay(c, playerAccount(c.player.id), 'sink:toll', to.C.toll, cur, why)) out.push({ t: 'dim', s: 'At the border of ' + to.R.name + ' you pay a toll of ' + money(to.C.toll, cur) + '.' });
    // version 51 (the content round's second check): an empty purse at a toll is waved through, never a crime the
    // player didn't choose (a run was hated by the realm from its first toll, and its court never heard them)
    else if (c.version >= WAVED_V) out.push({ t: 'dim', s: phraseOf(c, 'toll.waved', { realm: to.R.name, toll: money(to.C.toll, cur) }) });
    else { recordDeed(c, 'evade-tax', 'the toll into ' + to.R.name); out.push({ t: 'dim', s: 'The toll into ' + to.R.name + ' is ' + money(to.C.toll, cur) + ', and you slip past without it.' }); }
  }
  const banned = contrabandOf(c, to.R, to.C);
  const goods = banned ? c.inventory().filter((o) => isBanned(c, o, banned)) : [];
  if (goods.length && draw(c.world.S, 'finance', c.player.id, 'search:' + c.player.turn) < to.C.search) {
    for (const o of goods) c.transfer(o.id, c.invKey, 'seized:' + to.R.id);
    // version 51 (#355): what is taken is no longer in hand or worn (round 30 slung a seized sword at the next town and
    // fought bare-handed, as if it were still carried)
    if (c.version >= SEIZE_GEAR_V) {
      const eq = c.player.equipped, gone = new Set(goods.map((o) => o.id));
      if (eq?.wield && gone.has(eq.wield)) delete eq.wield;
      if (eq?.worn) eq.worn = eq.worn.filter((id) => !gone.has(id));
      if (c.player.slung && gone.has(c.player.slung)) delete c.player.slung;
    }
    recordDeed(c, 'smuggle', 'goods into ' + to.R.name);
    // version 46 (round 16, #126): alike things are counted, not listed again and again
    const took = c.version >= SEIZED_V ? things(goods) : goods.map((o) => 'the ' + o.name).join(' and ');
    out.push({ t: 'npc', s: 'Guards search your pack at the border. "' + capFirst(outlawed(c, banned!)) + ' in ' + to.R.name + '." They take ' + took + '.' });
  }
  return out;
}

export const financeSystem: System = {
  id: 'finance',
  description: 'Banks, loans, tolls and black markets, by each government\'s charter (stage 6).',
  actions: { account, deposit, withdraw, borrow, repay, fence },
};

moveHooks.after.push((c, _d, from) => border(c, from));
/** Version 51 (#407): a walk is told before it crosses by road into a realm whose guards search for something carried
 * that is outlawed there (round 30 walked a smuggled cask into Tebin on the way to a day's work, and lost it and the job). */
export const CROSS_V = 51;
/** Version 51 (#355): things seized at a border are taken out of hand and off the body too. */
export const SEIZE_GEAR_V = 51;
crossHooks.push((c, to) => {
  if (c.version < CROSS_V || to[2] !== 0 || c.pos()[2] !== 0) return null;
  const h = charterAt(c, to[0], to[1]);
  if (!h || !(h.C.search > 0)) return null;
  const [x, y] = c.pos(), [fx, fy] = c.world.regionCoords(x, y), [tx, ty] = c.world.regionCoords(to[0], to[1]);
  if ((fx === tx && fy === ty) || holderOf(c, fx, fy, today(c)).id === h.R.id) return null;
  const rm = c.world.room(...to);
  if (!rm.road && !rm.settlement) return null;
  const banned = contrabandOf(c, h.R, h.C);
  const goods = banned ? c.inventory().filter((o) => isBanned(c, o, banned)) : [];
  if (!goods.length) return null;
  const said = (c.world.phrases('walk.stop.border')[0] ?? 'You stop before the border of {realm}: its guards search packs, and {outlawed} there. You carry {goods}.')
    .split('{realm}').join(h.R.name).split('{outlawed}').join(outlawed(c, banned!)).split('{goods}').join(things(goods));
  return { key: h.R.id + ':' + today(c), say: said };
});
sellHooks.push((c, o) => {
  const h = charterHere(c);
  if (!h || !isContraband(c, o, h.R, h.C)) return null;
  return say('"I can\'t take that. ' + capFirst(outlawed(c, contrabandOf(c, h.R, h.C)!)) + ' in ' + h.R.name + '."', 'npc');
});
