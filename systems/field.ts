/**
 * A trade in the field (generator v51, #432 from #315). Someone with a trade can practise it anywhere out of town, once a
 * day in each region (`ply`): a hunter reads the ground and sets snares, a smith mends and whittles, a healer gathers
 * herbs. It gives a point of practice in the trade (a day's work gives two) and a little fatigue. Out of town, with a
 * trade and nothing more pressing, it is one of the other ways on (`poolHooks`). The trade is the one the skill destiny
 * keeps (`keptTrade`), else the one most ranked in, else the way's.
 *
 * Nothing is written to the world: the day it was done is noted on the player. Nothing here is secret.
 * Verb: ply. Kill switch: ALLQUERY_DISABLE=ply.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { poolHooks, type Offer } from '../engine/next.js';
import { practise, skillLevel } from '../engine/body.js';
import { ensureLife } from '../engine/life.js';
import { worldDay } from '../engine/calendar.js';
import { fill } from '../engine/text.js';
import { keptTrade } from './destiny.js';

export const FIELD_V = 51;
/** Practice a day in the field gives, and the fatigue it costs. */
export const FIELD_PTS = 1, FIELD_TIRE = 4;

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const phrase = (c: GameContext, id: string): string | undefined => c.registry.get<{ id: string; options: string[] } & import('../engine/packs.js').Entry>('phrases', id)?.options[0];
const skillWord = (c: GameContext, k: string) => c.registry.get<{ word: string } & import('../engine/packs.js').Entry>('skills', k)?.word ?? k;

/** The trade this player would practise: the one the skill destiny keeps, else the one most ranked in. */
export function fieldTrade(c: GameContext): string | null {
  const kept = keptTrade(c);
  if (kept) return kept;
  const ranked = Object.entries((c.player as { trades?: Record<string, number> }).trades ?? {}).filter(([, r]) => r > 0).sort((a, b) => b[1] - a[1])[0];
  return ranked?.[0] ?? null;
}
type Plied = { plied?: Record<string, number> };
const regionOf = (c: GameContext) => { const [x, y] = c.pos(); return c.world.regionCoords(x, y).join(','); };
/** Whether the trade could be practised here and now (out of town, above ground, not done in this region today). */
export function canPly(c: GameContext): string | null {
  if (c.version < FIELD_V) return null;
  const [x, y, z] = c.pos();
  if (z !== 0 || c.world.room(x, y, z).settlement || c.lightHere() === 'dark') return null;
  const k = fieldTrade(c);
  if (!k || (c.player as Plied).plied?.[regionOf(c)] === worldDay(c.clock.now())) return null;
  return k;
}

function ply(c: GameContext): Line[] {
  if (c.version < FIELD_V) return say('You busy yourself a while.');
  const [x, y, z] = c.pos();
  const k = fieldTrade(c);
  if (!k) return say(phrase(c, 'field.none') ?? 'You have no trade to practise yet.');
  if (c.world.room(x, y, z).settlement) return say(fill(phrase(c, 'field.town') ?? '', { trade: skillWord(c, k) }));
  if (z !== 0) return say(phrase(c, 'field.below') ?? 'There is no room for it down here.');
  if (c.lightHere() === 'dark') return say(phrase(c, 'field.dark') ?? 'It is too dark to practise anything.');
  const day = worldDay(c.clock.now()), reg = regionOf(c), p = c.player as Plied;
  if (p.plied?.[reg] === day) return say(fill(phrase(c, 'field.done') ?? '', { trade: skillWord(c, k) }));
  const b = ensureLife(c);
  if (b.fatigue + FIELD_TIRE > 100) return say('You are too tired. Rest first.');
  b.fatigue += FIELD_TIRE;
  const pl = (p.plied ??= {});
  pl[reg] = day;
  const ks = Object.keys(pl);
  if (ks.length > 30) delete pl[ks[0]!];
  const rose = practise(c.registry, c.player, k, FIELD_PTS);
  c.player.turn += 1;
  const out: Line[] = [{ t: 'text', s: phrase(c, 'field.' + k) ?? fill(phrase(c, 'field.any') ?? '', { trade: skillWord(c, k) }) }];
  out.push({ t: 'dim', s: rose ? fill(phrase(c, 'field.rose') ?? '', { trade: skillWord(c, k), level: String(rose) }) : fill(phrase(c, 'field.practice') ?? '', { trade: skillWord(c, k), level: String(skillLevel(c.registry, c.player, k)) }) });
  return out;
}

// out of town, a day's practice in the trade is one of the other ways on
poolHooks.push((c): (Offer | null)[] => {
  const k = canPly(c);
  return k ? [{ cmd: 'ply', say: fill(phrase(c, 'field.offer') ?? '', { trade: skillWord(c, k) }) }] : [];
});

export const fieldSystem: System = {
  id: 'field',
  description: 'A trade practised anywhere out of town, once a day in each region (version 51).',
  actions: { ply: (c) => ply(c) },
};
