/**
 * Toward a 10 out of 10 over 5,000 turns, item 2: help that comes back (generator v51).
 *
 * Over a long run, helping someone was a choice with no tomorrow: the scene ended, the like went up, nothing ever came of
 * it. Now help that cost something (a scene's answer that took time, coin or strength, or a job done for someone) is
 * remembered on the player as a favour, and FAVOUR_MIN to FAVOUR_MIN + FAVOUR_SPREAD world days later (drawn per favour),
 * the next time the player is in that person's town, they return it, in the way the player's aim can use: coin for
 * wealth, a good word through the town for renown and power, a word put in with the one courted (or the spouse) for
 * lineage, and otherwise a meal and a seat by the fire. At most one a day, and FAVOURS kept at once.
 *
 * Townsfolk only: nothing here reads or changes a creature, and nobody rises by it (Nemesis rules). The favour lives on
 * the player; the coin is paid once by key (`faucet:favour`).
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { worldDay } from '../engine/calendar.js';
import { draw } from '../engine/streams.js';
import { fill } from '../engine/text.js';
import { localCurrency, pay, playerAccount } from '../engine/economy.js';
import { like } from '../engine/opinion.js';
import { journalAdd } from '../engine/life.js';
import { circuitDrawn } from './circuit.js';
import { castTown } from './cast.js';
import { helpedHooks } from './scenes.js';
import { aimOf } from './destiny.js';
import type { Household } from './household.js';

export const FAVOUR_V = 51;
export const FAVOUR_MIN = 2, FAVOUR_SPREAD = 4, FAVOURS = 8, FAVOUR_COIN = 12, FAVOUR_WORD = 2, FAVOUR_MATCH = 3;

interface Favour { who: string; name: string; town: string; day: number; due: number; why: 'scene' | 'job' }
interface FavourState { owed?: Favour[]; seenJobs?: string[]; lastDay?: number }
const st = (c: GameContext): FavourState => ((c.player as { favours?: FavourState }).favours ??= {});
const today = (c: GameContext) => Math.floor(worldDay(c.clock.now()));
const phrase = (c: GameContext, id: string, f: Record<string, string>) => fill(c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? '', f);
const first = (n: string) => n.split(' ')[0] ?? n;

function note(c: GameContext, who: string, name: string, town: string, why: Favour['why']) {
  if (c.version < FAVOUR_V) return;
  const s = st(c), owed = (s.owed ??= []), d = today(c);
  if (owed.some((f) => f.who === who)) return;
  const due = d + FAVOUR_MIN + Math.floor(draw(c.world.S, 'favour', who + ':' + d, 'due') * (FAVOUR_SPREAD + 1));
  owed.push({ who, name, town, day: d, due, why });
  if (owed.length > FAVOURS) owed.shift();
}

// a scene's answer that cost the player something, for one of the cast
helpedHooks.push((c, who, name, town) => note(c, who, name, town, 'scene'));

/** The settlement the player stands in, if any. */
function townHere(c: GameContext): string | null {
  const [x, y, z] = c.pos();
  if (z !== 0) return null;
  return c.world.places.settlementAt(x, y)?.s.id ?? null;
}

/** How the favour is returned: what the player's aim can use. */
function returned(c: GameContext, F: Favour): Line[] {
  const aim = aimOf(c), f = { them: first(F.name), name: F.name, ago: String(today(c) - F.day) };
  const lead = phrase(c, 'favour.lead.' + F.why, f);
  if (aim === 'wealth') {
    const key = 'favour ' + F.who + ' ' + F.day;
    if (!c.store.paidOnce('faucet:favour', playerAccount(c.player.id), key)) pay(c, 'faucet:favour', playerAccount(c.player.id), FAVOUR_COIN, localCurrency(c), key);
    return [{ t: 'event', s: lead + ' ' + phrase(c, 'favour.coin', f) }];
  }
  if (aim === 'renown' || aim === 'power') {
    const C = circuitDrawn(c);
    if (C) for (const id of C.cast) if (id !== F.who && id !== C.rival && castTown(c, C, id)?.id === F.town) like(c, id, FAVOUR_WORD);
    return [{ t: 'event', s: lead + ' ' + phrase(c, 'favour.word.' + aim, f) }];
  }
  const h = (c.player as { household?: Household }).household;
  if (aim === 'lineage' && h) {
    const sp = h.spouse, co = !sp ? Object.entries(h.wooed ?? {}).sort((a, b) => b[1].days - a[1].days)[0] : undefined;
    if (sp) { like(c, sp.actor, FAVOUR_MATCH); return [{ t: 'event', s: lead + ' ' + phrase(c, 'favour.spouse', f) }]; }
    if (co) { like(c, co[0], FAVOUR_MATCH); return [{ t: 'event', s: lead + ' ' + phrase(c, 'favour.match', f) }]; }
  }
  const b = c.player.body;
  if (b) { b.hunger = Math.max(0, b.hunger - 30); b.thirst = Math.max(0, b.thirst - 30); b.fatigue = Math.max(0, b.fatigue - 15); }
  return [{ t: 'event', s: lead + ' ' + phrase(c, 'favour.meal', f) }];
}

function tick(c: GameContext): Line[] {
  if (c.version < FAVOUR_V) return [];
  const s = st(c), seen = (s.seenJobs ??= []);
  // jobs done for someone are favours too
  for (const q of c.player.quests ?? []) {
    if (q.state !== 'done' || seen.includes(q.id)) continue;
    seen.push(q.id);
    if (seen.length > 40) seen.shift();
    const town = c.world.places.settlementAt(...(q.home.split(',').map(Number) as [number, number]))?.s.id;
    if (town) note(c, q.actor, q.actorName, town, 'job');
  }
  const here = townHere(c), d = today(c);
  if (!here || s.lastDay === d || !s.owed?.length) return [];
  const i = s.owed.findIndex((F) => F.town === here && d >= F.due);
  if (i < 0) return [];
  const F = s.owed.splice(i, 1)[0]!;
  s.lastDay = d;
  like(c, F.who, 1);
  return [...returned(c, F), ...journalAdd(c, 'favour', first(F.name) + ' returned a favour.')];
}

export const favoursSystem: System = {
  id: 'favours',
  description: 'Help that comes back (version 51): townsfolk helped at a cost return the favour days later, in the way your aim can use.',
  tick: (c) => tick(c),
};
