/**
 * Round 33 (generator v51): consequences that land, and people who remember.
 *
 * The fresh review and its focus group found that what a player chose changed nothing later: help, pay, a day's work and
 * "later" all ended the same, the rival's scenes moved a number nothing read, and the spouse never spoke of the crowning,
 * a death or a judgement against them. This system shows what the choices add up to, where a person would see it:
 *
 * - **A town's mood.** In the square of a town of the home country, how its cast lean toward the player (`leanOf` in
 *   systems/cast.ts: their own feeling and the news of deeds), said when it changes or after LEAN_AGAIN turns. Where the
 *   rival took up wants the player held back from, the town says so. Moods only, never a scoreboard of rivals.
 * - **The rival's manner.** When what the rival thinks of the player crosses a line (RIVAL_FRIEND, RIVAL_FOE in
 *   systems/scenes.ts, which the rival's doings read), it is said once.
 * - **The family remembers.** Talking with the one you married, once a day, they speak of the newest thing that happened
 *   since they last did (a crowning, a rank, a death, a masterwork, a work raised, a trouble seen through, a delve, a
 *   judgement against them), and once of the help you gave them before you were wed. Read from the player's own tallies
 *   and record (the household is the player's); nothing about a fight is spoken of but the player's own coming back.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Actor } from '../engine/world.js';
import { timelessTurn } from '../engine/game.js';
import { worldDay } from '../engine/calendar.js';
import { opinion } from '../engine/opinion.js';
import { cap, fill } from '../engine/text.js';
import { draw } from '../engine/streams.js';
import { circuitDrawn } from './circuit.js';
import { leanOf } from './cast.js';
import { rivalWonIn, CONSEQ_V, RIVAL_FRIEND, RIVAL_FOE } from './scenes.js';
import { talkHooks } from './core.js';
import type { Household } from './household.js';

export const SWAY_V = CONSEQ_V, LEAN_AGAIN = 300, RIVAL_SHOWN = 2;
/** What the one you married speaks of, newest first when several happened since they last did. */
const EVENTS = ['rule', 'death', 'honour', 'masterwork', 'endow', 'trouble', 'delve', 'judge'];

interface SwayState { lean?: Record<string, { band: string; turn: number }>; rivalBand?: string; heard?: Record<string, number>; spoke?: number; helped?: boolean; slightTold?: number }
const st = (c: GameContext): SwayState => ((c.player as { sway?: SwayState }).sway ??= {});
const on = (c: GameContext) => c.version >= SWAY_V && !timelessTurn();
const today = (c: GameContext) => Math.floor(worldDay(c.clock.now()));
const first = (n: string) => n.split(/[ ,]/)[0]!;
const options = (c: GameContext, id: string) => c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options;
const phrase = (c: GameContext, id: string, f: Record<string, string>, n = 0) => { const o = options(c, id); return o ? cap(fill(o[n % o.length]!, f)) : ''; };
const hh = (c: GameContext) => (c.player as { household?: Household & { slight?: number } }).household;

function present(c: GameContext): Line[] {
  if (!on(c)) return [];
  const C = circuitDrawn(c), [x, y, z] = c.pos();
  if (!C || z !== 0 || !c.world.room(x, y, 0).settlement?.square) return [];
  const town = c.world.places.settlementAt(x, y)?.s, T = town && C.towns.find((t) => t.id === town.id);
  if (!T) return [];
  const s = st(c), t = c.player.turn ?? 0, out: Line[] = [];
  const L = leanOf(c, C, T.id), was = s.lean?.[T.id];
  if (L.n && (!was || was.band !== L.band || t - was.turn >= LEAN_AGAIN)) {
    (s.lean ??= {})[T.id] = { band: L.band, turn: t };
    const rival = C.rival ? c.world.room(...(C.rival.slice(6).split(',').map(Number) as [number, number]), 0).actor : null;
    const won = rivalWonIn(c, T.id);
    const id = won >= RIVAL_SHOWN && rival && L.band !== 'warm' ? 'lean.rival' : 'lean.' + L.band;
    const w = phrase(c, id, { town: T.name, rival: rival ? first(rival.name) : '' }, t);
    if (w) out.push({ t: 'dim', s: w });
  }
  if (C.rival) {
    const o = opinion(c, C.rival), band = o >= RIVAL_FRIEND ? 'friend' : o <= RIVAL_FOE ? 'foe' : 'even';
    if (band !== (s.rivalBand ?? 'even')) {
      s.rivalBand = band;
      const r = c.world.room(...(C.rival.slice(6).split(',').map(Number) as [number, number]), 0).actor;
      const w = r ? phrase(c, 'sway.rival.' + band, { rival: first(r.name) }) : '';
      if (w) out.push({ t: 'dim', s: w });
    }
  }
  return out;
}

/** Talking with the one you married: once a day, what happened since they last spoke of anything. */
function spouseTalk(c: GameContext, a: Actor): Line[] {
  const h = hh(c), sp = h?.spouse;
  if (!on(c) || !sp || a.id !== sp.actor) return [];
  const s = st(c), d = today(c), tl = c.player.tally ?? {};
  // (the first time after the wedding, what came before is known already: only what happens from now on is news)
  if (!s.heard) { s.heard = Object.fromEntries(EVENTS.map((k) => [k, tl[k] ?? 0])); s.spoke = d; return []; }
  if (s.spoke === d) return [];
  const name = first(a.name), f = { spouse: name, child: first(h?.heir ?? h?.children?.[0]?.name ?? '') };
  const say = (id: string): Line[] => { const w = phrase(c, id, f, Math.floor(draw(c.world.S, 'sway', c.player.id, 'say:' + d) * 6)); s.spoke = d; return w ? [{ t: 'npc', s: name + ': "' + w + '"' }] : []; };
  // a judgement against them comes first, once
  if (h?.slight !== undefined && s.slightTold !== h.slight) { s.slightTold = h.slight; s.heard.judge = tl.judge ?? 0; return say('sway.spouse.slight'); }
  for (const k of EVENTS) if ((tl[k] ?? 0) > (s.heard[k] ?? 0)) { s.heard[k] = tl[k] ?? 0; return say('sway.spouse.' + k); }
  // and once, the help you gave them before you were wed
  if (!s.helped && (c.player.quests ?? []).some((q) => q.actor === sp.actor && q.state === 'done')) { s.helped = true; return say('sway.spouse.helped'); }
  return [];
}
talkHooks.push(spouseTalk);

export const swaySystem: System = {
  id: 'sway',
  description: 'What choices add up to (round 33): a town\'s mood, the rival\'s manner, and a family who speaks of what happened.',
  present: (c) => present(c),
};
