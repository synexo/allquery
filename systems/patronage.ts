/**
 * Money that changes things (generator v51, fun across 5,000 turns, change 4).
 *
 * Coin piled up with nothing to spend it on: 116 at turn 500 of a 5,000-turn run, 1,778 at the end. Now someone of the
 * home country whose work is still under way (a mill, a roof, a boat, an orchard, a school, a debt, a shop, a match:
 * systems/cast.ts) can be paid for it (`fund`): the coin goes to the town's people (`sink:largesse`), their work moves on two
 * stages at once, they think better of the player, and it is told as a deed of its own (`patron`), which spreads as news
 * and may be sung of. What the work became stays to be seen in the square, as all finished work does. Anyone may fund
 * anyone's work; the price grows with each funding, so it stays something to save for. It offers itself only as one of
 * the other ways on, and only to a player with the price three times over. Nothing here touches a creature or ranks
 * anyone (Nemesis rules).
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { poolHooks, type Offer } from '../engine/next.js';
import { fill } from '../engine/text.js';
import { localCurrency, money, pay, playerAccount, worthIn } from '../engine/economy.js';
import { like } from '../engine/opinion.js';
import { recordDeed } from '../engine/rumours.js';
import { journalAdd } from '../engine/life.js';
import { circuitDrawn } from './circuit.js';
import { castTown, helpCast, STAGES, wantKind, wantRound, wantStage } from './cast.js';

export const FUND_V = 51;
/** The first funding's price, and how much more each later one costs; and how much they think better of the player. */
export const FUND_BASE = 40, FUND_STEP = 15, FUND_LIKE = 8;

interface FundState { n?: number; last?: Record<string, number> }
const st = (c: GameContext): FundState => ((c.player as { funded?: FundState }).funded ??= {});
const phrase = (c: GameContext, id: string, f: Record<string, string>) => fill(c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? '', f);
const firstName = (s: string) => s.split(/[ ,]/)[0]!;
export const fundPrice = (c: GameContext) => FUND_BASE + FUND_STEP * (st(c).n ?? 0);

/** Someone here whose work could be paid for now, and what it is (reads only). */
function fundable(c: GameContext): { id: string; name: string; kind: string; stage: number } | null {
  if (c.version < FUND_V || c.pos()[2] !== 0) return null;
  const C = circuitDrawn(c), a = c.actorHere();
  if (!C || !a?.person || !C.cast.includes(a.id) || a.id === C.rival || !castTown(c, C, a.id)) return null;
  const n = wantStage(c, a.id);
  if (n >= STAGES) return null;
  // (one funding of someone's work a want: a want is STAGES + 1 of its progress)
  const was = st(c).last?.[a.id];
  if (was !== undefined && was === wantRound(c, a.id)) return null;
  return { id: a.id, name: firstName(a.name), kind: wantKind(c, a.id), stage: n };
}
function fund(c: GameContext): Line[] {
  if (c.version < FUND_V) return [{ t: 'text', s: 'There is nothing here to pay for.' }];
  const f = fundable(c);
  if (!f) return [{ t: 'text', s: phrase(c, 'fund.none', {}) || 'There is nothing here to pay for.' }];
  const cur = localCurrency(c), price = fundPrice(c);
  if (worthIn(c, playerAccount(c.player.id), cur) < price) return [{ t: 'text', s: phrase(c, 'fund.short', { who: f.name, price: money(price, cur) }) }];
  if (!pay(c, playerAccount(c.player.id), 'sink:largesse', price, cur, 'fund ' + f.id + ' ' + (st(c).n ?? 0))) return [{ t: 'text', s: phrase(c, 'fund.short', { who: f.name, price: money(price, cur) }) }];
  const s = st(c);
  s.n = (s.n ?? 0) + 1;
  (s.last ??= {})[f.id] = wantRound(c, f.id);
  helpCast(c, f.id, 'fund');
  helpCast(c, f.id, 'fund');
  like(c, f.id, FUND_LIKE);
  recordDeed(c, 'patron', f.name + '\'s ' + (phrase(c, 'fund.what.' + f.kind, {}) || 'work'));
  c.player.turn += 1;
  return [
    { t: 'event', s: phrase(c, 'fund.done.' + f.kind, { who: f.name, price: money(price, cur) }) || phrase(c, 'fund.done', { who: f.name, price: money(price, cur) }) },
    ...journalAdd(c, 'patron', 'Paid for ' + f.name + '\'s ' + (phrase(c, 'fund.what.' + f.kind, {}) || 'work') + '.'),
  ];
}

// someone here whose work is still under way can be paid for, offered among the other ways on to a player who has the
// price three times over (it spends, and says so)
poolHooks.push((c): (Offer | null)[] => {
  const f = fundable(c);
  if (!f) return [];
  const cur = localCurrency(c), price = fundPrice(c);
  if (worthIn(c, playerAccount(c.player.id), cur) < price * 3) return [];
  return [{ cmd: 'fund', say: phrase(c, 'fund.offer', { who: f.name, what: phrase(c, 'fund.what.' + f.kind, {}) || 'work', price: money(price, cur) }) }];
});

export const patronageSystem: System = {
  id: 'patronage',
  description: 'Money that changes things (version 51): pay for the work of someone of the home country.',
  actions: { fund: (c) => fund(c) },
};
