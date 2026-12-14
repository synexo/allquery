/**
 * Prophecy and fate (stage 6, version 6 games).
 *
 * A seer (packs/seers: a kind of person who can see what is coming) tells you,
 * for a small fee, the next thing the chronicle holds for their realm: a war or a
 * peace, an outbreak, a disaster, a crown changing hands (packs/omens). It is
 * always true. It is clear when the seer sees clearly (their `clarity`) and the
 * thing can't be changed by anyone; otherwise it is deliberately vague. A crown
 * is always foretold vaguely, because players can still change who wears it.
 *
 * Everything is read from closed-form functions (engine/chronicle.ts,
 * engine/disasters.ts) on the day asked; the seer's way of telling is drawn on
 * the `prophecy` stream for the player, the seer and the week, so asking again
 * the same week tells the same. Nothing is saved but the fee.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Entry } from '../engine/packs.js';
import type { Realm } from '../engine/society.js';
import { draw } from '../engine/streams.js';
import { worldDay, SEASON_DAYS } from '../engine/calendar.js';
import { YEAR_DAYS } from '../engine/chronicle.js';
import { actorAccount, localCurrency, money, pay, playerAccount } from '../engine/economy.js';
import { cap, fill } from '../engine/text.js';

export const PROPHECY_V = 6;
/** How far ahead a seer sees (world days), and what they ask. */
export const HORIZON = YEAR_DAYS * 2, FEE = 2;

export interface SeerDef extends Entry { art: string; clarity: number }
export interface OmenDef extends Entry { clear: string; vague: string }
export interface Foretold { kind: string; day: number; vars: Record<string, string>; fixed: boolean }

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const on = (c: GameContext) => c.version >= PROPHECY_V;

/** The next things the chronicle holds for a realm after a day, soonest first (at most `n`). */
export function nextEvents(c: GameContext, R: Realm, after: number, n = 1): Foretold[] {
  const out: Foretold[] = [];
  for (const e of c.chronicle.events(R, after + 1, after + HORIZON, c.store)) {
    const vars: Record<string, string> = { realm: R.name };
    if (e.kind === 'war' || e.kind === 'peace') {
      const other = e.key.split(':')[1]!;
      const [bx, by] = other.split(',').map(Number) as [number, number];
      vars.other = c.world.society.realmAt(bx, by).name;
    }
    if (e.kind === 'outbreak') vars.what = e.text.replace(/ broke out in .*$/, '');
    out.push({ kind: e.kind, day: e.day, vars, fixed: e.kind !== 'crowned' && e.kind !== 'fell' });
  }
  // disasters: at most one a season
  for (let s = Math.floor((after + 1) / SEASON_DAYS); s <= Math.floor((after + HORIZON) / SEASON_DAYS); s++) {
    const D = c.disasters.ofSeason(R, s);
    if (D && D.start > after && D.start <= after + HORIZON) out.push({ kind: 'disaster', day: D.start, vars: { realm: R.name, what: cap(D.def.word), where: c.world.regionName(D.origin[0], D.origin[1]) }, fixed: true });
  }
  return out.sort((a, b) => a.day - b.day || (a.kind < b.kind ? -1 : 1)).slice(0, n);
}

/** When, as a seer says it. */
export function whenWord(days: number): string {
  return days <= 3 ? 'within days' : days <= SEASON_DAYS ? 'before this season is out' : days <= YEAR_DAYS ? 'before the year turns' : 'in the years to come';
}

function prophecy(c: GameContext): Line[] {
  if (!on(c)) return say('Nobody here claims to see the future.');
  const a = c.actorHere();
  const S = a?.person ? c.registry.get<SeerDef>('seers', a.person) : null;
  if (!a || !S) return say(a ? a.name + ' shrugs. "I can\'t see what\'s coming. Find a seer: a cleric, a witch, an oracle."' : 'There is nobody here to read your fate. Find a seer: a cleric, a witch, an oracle.');
  const cur = localCurrency(c);
  if (!pay(c, playerAccount(c.player.id), actorAccount(a.id), FEE, cur, 'prophecy')) return say(a.name + ' holds out a hand. "' + money(FEE, cur) + ' to look, and I keep it whatever I see."');
  c.player.turn += 1;
  const today = worldDay(c.clock.now()), [rx, ry] = c.world.regionCoords(...(c.pos().slice(0, 2) as [number, number]));
  const R = c.world.society.realmOf(rx, ry);
  const next = nextEvents(c, R, today)[0];
  const out: Line[] = [{ t: 'npc', s: a.name + ' ' + S.art + '.' }];
  if (!next) return [...out, { t: 'npc', s: '"The mists show nothing for ' + R.name + '. Quiet years, perhaps."' }];
  const O = c.registry.get<OmenDef>('omens', next.kind);
  if (!O) return [...out, { t: 'npc', s: '"Something is coming. I cannot see its shape."' }];
  const clear = next.fixed && draw(c.world.S, 'prophecy', c.player.id + ':' + a.id, 'week:' + Math.floor(today / 7)) < S.clarity;
  return [...out, { t: 'npc', s: '"' + fill(clear ? O.clear : O.vague, { ...next.vars, when: whenWord(next.day - today) }) + '"' }];
}

export const prophecySystem: System = {
  id: 'prophecy',
  description: 'Prophecy and fate: seers foretell the next event of their realm, truly, clearly or vaguely (stage 6).',
  actions: { prophecy: (c) => prophecy(c) },
};
