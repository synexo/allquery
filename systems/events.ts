/**
 * Version 47 (round 27, #266): world events near the player offer a role, not just a line. In a town, while an event of
 * the world touches its region, `lend a hand` takes part, once each:
 * - a disaster (engine/disasters.ts) in the region: the clean-up after it (the `relief` form of `give`);
 * - an epidemic (engine/chronicle.ts) raging here: tending the sick, once a day (the `tend` form of `cure-sick`);
 * - a feast day (systems/lore.ts `feastsAt`): joining the feast (`celebrate`).
 * Each is a deed told as its own kind (news, songs and renown hear of it), takes a few turns, and pleases whoever is
 * here. Nothing here changes the event itself: disasters, outbreaks and feasts stay pure functions of the seed and the
 * day. On a feast day an artist in the square is offered a work about the feast.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { recordDeed } from '../engine/rumours.js';
import { worldDay } from '../engine/calendar.js';
import { LORE_YEAR } from '../engine/lore.js';
import { like } from '../engine/opinion.js';
import { MIDDLE_TURNS, readyHooks, type Offer } from '../engine/next.js';
import { feastsAt } from './lore.js';
import { fill } from '../engine/text.js';

export const ROLE_V = 47, ROLE_TURNS = 3, ROLE_LIKE = 4, ROLES_KEPT = 30;
export interface Role { id: string; kind: 'relief' | 'tend' | 'feast'; what: string; town: string }
const today = (c: GameContext) => Math.floor(worldDay(c.clock.now()));
const done = (c: GameContext) => ((c.player as { roles?: string[] }).roles ??= []);
const phrase = (c: GameContext, id: string, f: Record<string, string>) => fill(c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? '', f);

/** The role the world offers here and now (a disaster first, then the sick, then a feast), if not taken yet. */
export function roleHere(c: GameContext): Role | null {
  if (c.version < ROLE_V) return null;
  const [x, y, z] = c.pos(), rm = c.world.room(x, y, z);
  if (z !== 0 || !rm.settlement) return null;
  const [rx, ry] = c.world.regionCoords(x, y), day = today(c), town = rm.settlement.name, have = done(c);
  const D = c.disasters.at(rx, ry, day)[0];
  if (D && !have.includes('relief:' + D.id)) return { id: 'relief:' + D.id, kind: 'relief', what: 'the ' + D.def.word, town };
  const E = c.chronicle.epidemicsAt(rx, ry, day)[0];
  if (E && !have.includes('tend:' + E.outbreak.id + ':' + day)) return { id: 'tend:' + E.outbreak.id + ':' + day, kind: 'tend', what: E.outbreak.disease.word.replace(/^the /i, ''), town };
  const F = feastsAt(c, rx, ry).find((f) => f.day === day % LORE_YEAR);
  if (F && !have.includes('feast:' + F.name + ':' + day)) return { id: 'feast:' + F.name + ':' + day, kind: 'feast', what: F.name, town };
  return null;
}

function lendHand(c: GameContext): Line[] {
  if (c.version < ROLE_V) return [{ t: 'text', s: 'Nobody here needs a hand just now.' }];
  const r = roleHere(c);
  if (!r) return [{ t: 'text', s: phrase(c, 'role.none', {}) }];
  const have = done(c);
  have.push(r.id);
  if (have.length > ROLES_KEPT) have.shift();
  c.player.turn += ROLE_TURNS;
  if (r.kind === 'relief') recordDeed(c, 'give', 'the people of ' + r.town, undefined, 'relief');
  else if (r.kind === 'tend') recordDeed(c, 'cure-sick', 'the sick of ' + r.town, undefined, 'tend');
  else recordDeed(c, 'celebrate', r.what + ' in ' + r.town);
  const a = c.actorHere();
  if (a?.person) like(c, a.id, ROLE_LIKE);
  const out: Line[] = [{ t: 'event', s: phrase(c, 'role.' + r.kind + '.done', { what: r.what, town: r.town }) }];
  if (a?.person) out.push({ t: 'npc', s: phrase(c, 'role.thanks', { who: a.name.split(/[ ,]/)[0]! }) });
  return out;
}

// in a town touched by an event, the role is offered; an artist in the square on a feast day is offered a work about it
// (not in the opening, which the guide leads: from MIDDLE_TURNS)
readyHooks.push((c): Offer | null => {
  if ((c.player.turn ?? 0) < MIDDLE_TURNS) return null;
  const r = roleHere(c);
  if (!r) return null;
  const [x, y, z] = c.pos(), sq = c.world.room(x, y, z).settlement?.square;
  if (r.kind === 'feast' && sq && ((c.player.tally?.art ?? 0) + (c.player.tally?.masterwork ?? 0)) > 0 && c.player.composedOn !== today(c)) {
    const cmd = 'compose a song about ' + r.what;
    return { cmd, say: phrase(c, 'role.feast.art', { what: r.what }) + ' You could try: ' + cmd + '.' };
  }
  return { cmd: 'lend a hand', say: phrase(c, 'role.' + r.kind + '.offer', { what: r.what, town: r.town }) + ' You could try: lend a hand.' };
});

export const eventsSystem: System = {
  id: 'events',
  description: 'Roles in world events: clean-up after a disaster, tending the sick, joining a feast (version 47).',
  actions: { 'lend-hand': (c) => lendHand(c) },
};
