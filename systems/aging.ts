/**
 * Players age (stage 6, version 6 games); engine/generations.ts ages people.
 *
 * A character is born START_MIN to START_MAX years before they first wake, and
 * lives SPAN_MIN to SPAN_MAX years, drawn on their own stream for each
 * generation. From ELDER on they tire sooner (their stamina can't pass three
 * quarters of its most). When their years run out they die of old age, a grave
 * is left where they fell, and their child takes up their life: the same player,
 * so the purse, the home, deposits and debts (all kept under the player's id),
 * companions, standing and what people think of them pass down. The child is
 * young and fresh, keeps half of what their parent practised, takes no vows of
 * their parent's and looks like them until their own first reflection, where
 * they may change. `age` tells you your years and your line.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { int, stream } from '../engine/streams.js';
import { ensureLife, journalAdd, limits, stats } from '../engine/life.js';
import { freshBody } from '../engine/body.js';
import { AGING_V, ELDER, SPAN_MIN, SPAN_MAX, yearOf } from '../engine/generations.js';
import { partHooks } from './bonds.js';

export const START_MIN = 17, START_MAX = 24, HEIR_MIN = 16, HEIR_MAX = 20;

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const on = (c: GameContext) => c.version >= AGING_V;
const lineKey = (c: GameContext) => c.player.id + '#' + (c.player.gen ?? 0);

/** The year this character was born (set the first time it's asked). */
export function bornYear(c: GameContext): number {
  const p = c.player;
  if (p.bornYear === undefined) p.bornYear = yearOf(c.clock.now()) - int(stream(c.world.S, 'age', lineKey(c), 'start'), START_MIN, START_MAX);
  return p.bornYear;
}
export const ageOf = (c: GameContext) => yearOf(c.clock.now()) - bornYear(c);
/** How many years this character lives. */
export const spanOf = (c: GameContext) => int(stream(c.world.S, 'age', lineKey(c), 'span'), SPAN_MIN, SPAN_MAX);
const ordinal = (n: number) => ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][n - 1] ?? n + 'th';

function age(c: GameContext): Line[] {
  if (!on(c)) return say('You have lost count of your years.');
  ensureLife(c);
  const a = ageOf(c), g = (c.player.gen ?? 0) + 1, span = spanOf(c);
  const out: Line[] = [{ t: 'text', s: 'You are ' + a + ' years old' + (g > 1 ? ', the ' + ordinal(g) + ' of your line.' : '.') + (a >= ELDER ? ' Your strength is not what it was.' : '') + (span - a <= 5 ? ' You feel your years: there are not many left.' : '') }];
  for (const d of c.player.line ?? []) out.push({ t: 'dim', s: 'The ' + ordinal(d.gen + 1) + ' of your line lived ' + d.age + ' years.' });
  return out;
}

/** The end of a life: a grave, and the child takes it up. */
function succeed(c: GameContext): Line[] {
  const p = c.player, gen = p.gen ?? 0, a = ageOf(c), year = yearOf(c.clock.now());
  const grave = 'grave:' + p.id + ':old:' + gen;
  if (!c.store.spawn(grave)) {
    c.record({ op: 'spawn', id: grave, kind: 'grave', at: c.key(), v: c.version, source: 'death' });
    c.record({ op: 'set', id: grave, prop: 'of', value: p.id });
  }
  (p.line ??= []).push({ gen, died: year, age: a });
  // bound things don't outlive the one who bound them
  for (const m of (p.companions ?? []).filter((x) => x.kind === 'bound')) {
    p.companions = p.companions!.filter((x) => x !== m);
    c.record({ op: 'set', id: m.id, prop: 'bound', value: null });
    for (const h of partHooks) h(c, m, 'left');
  }
  // version 35: the heir you named takes it up (systems/household.ts)
  const hh = (p as { household?: { heir?: string; children?: { name: string }[] } }).household;
  const heirName = c.version >= 35 ? hh?.heir : undefined;
  if (heirName && hh) { hh.children = (hh.children ?? []).filter((k) => k.name !== heirName); delete hh.heir; }
  p.gen = gen + 1;
  p.bornYear = year - int(stream(c.world.S, 'age', lineKey(c), 'start'), HEIR_MIN, HEIR_MAX);
  for (const k of Object.keys(p.skills ?? {})) p.skills![k] = Math.floor(p.skills![k]! / 2);
  p.vows = [];
  if (p.look) p.look = { ...p.look, seen: false };
  p.body = freshBody(stats(c));
  return [
    { t: 'event', s: 'You die in your sleep, of old age, at ' + a + '. Your grave stays where you lay.' },
    { t: 'event', s: (heirName ? heirName + ', your heir,' : 'Your child') + ' takes up the life you left: your home, your purse and your debts, your companions, and your name among the people.' },
    ...journalAdd(c, 'death', 'Died of old age at ' + a + '. My child goes on.'),
  ];
}

/** Each turn: the old tire sooner, and a life that has run out passes to the next generation. */
function tick(c: GameContext): Line[] {
  const p = c.player;
  if (!on(c) || p.ended || !p.origin) return [];
  const a = ageOf(c);
  if (a >= spanOf(c)) return succeed(c);
  if (a >= ELDER && p.body) p.body.stamina = Math.min(p.body.stamina, Math.floor(limits(c).stamina * 3 / 4));
  return [];
}

export const agingSystem: System = {
  id: 'aging',
  description: 'Players age, tire when old and pass their life to a child at the end of their years (stage 6).',
  actions: { age },
  tick,
};
