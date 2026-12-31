/**
 * Toward a 10 out of 10 over 5,000 turns, item 5: the family as people (generator v51).
 *
 * The spouse and the children were lines of text: born, grown, an heir named, and word to come home. Now:
 *
 * - **Children want things.** At home, a child not yet grown wants something of the player every KIN_DAYS world days,
 *   drawn on the `kin` stream by child and span (stars shown, a kite mended, a song heard...): `play with <child>` gives
 *   it, taking turns and easing tiredness, and the bond between them grows (`kin.bond`, kept on the player).
 * - **Grown children come along.** A grown child met at home, with a bond of KIN_BOND, can be taken along on the road
 *   (`take along <child>`) for KIN_ALONG world days: coming into a town on the way, they get talking with its people and
 *   one place near is learned. They go home when the days are up or the player comes home. (Words only: they are not a
 *   follower, so nothing about the way or a fight changes.)
 * - **The heir acts.** With a grown heir and the player away from home HEIR_AWAY days or more, every HEIR_DAYS word comes
 *   of what the heir did: kept the house, sold the season's surplus (coin, once by key, `faucet:kin`), took in a neighbour.
 *
 * Nothing here reads or changes a creature or anyone's rank (Nemesis rules); all of it lives on the player.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { readyHooks, type Offer } from '../engine/next.js';
import { worldDay } from '../engine/calendar.js';
import { draw } from '../engine/streams.js';
import { fill } from '../engine/text.js';
import { localCurrency, pay, playerAccount } from '../engine/economy.js';
import { like } from '../engine/opinion.js';
import { journalAdd } from '../engine/life.js';
import type { Household, Child } from './household.js';
import { circuitDrawn } from './circuit.js';
import { castTown, helpCast } from './cast.js';

export const FAMILY_V = 51;
export const KIN_DAYS = 2, KIN_TURNS = 2, KIN_EASE = 8, KIN_BOND = 2, KIN_ALONG = 3, HEIR_DAYS = 4, HEIR_AWAY = 2, HEIR_COIN = 10;
const WANTS = ['stars', 'kite', 'song', 'whittle', 'fish', 'story'];
/** Second plan, item 5: what an older child wants (from OLDER days old), so their wants change as they grow. */
const WANTS_OLDER = ['market', 'trade', 'track', 'letters', 'swim', 'quarrel'];
export const OLDER = 7, GROWING_V = 51;
const DOINGS = ['house', 'sold', 'neighbour', 'work'];
/** Round 33: the heir's road, given at the door (systems/scenes.ts, deck home.heir), is what they do HEIR_PATH of the time. */
export const HEIR_PATH_V = 51, HEIR_PATH = 0.67;
const PATH_DOING: Record<string, string> = { trade: 'sold', court: 'work', road: 'road', heart: 'heart' };

interface KinState { bond?: Record<string, number>; played?: Record<string, number>; along?: { name: string; day: number; town?: string; met?: number }; heirDay?: number }
const st = (c: GameContext): KinState => ((c.player as { kin?: KinState }).kin ??= {});
const hh = (c: GameContext): Household | undefined => (c.player as { household?: Household }).household;
const today = (c: GameContext) => Math.floor(worldDay(c.clock.now()));
const phrase = (c: GameContext, id: string, f: Record<string, string>) => fill(c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0] ?? '', f);
const first = (n: string) => n.split(' ')[0] ?? n;
const atHome = (c: GameContext) => { const s = hh(c)?.spouse; return !!s && c.key() === s.at; };

/** What a child wants of the player now, by child and span. */
const wantOf = (c: GameContext, k: Child) => { const L = c.version >= GROWING_V && today(c) - k.born >= OLDER ? WANTS_OLDER : WANTS; return L[Math.floor(draw(c.world.S, 'kin', c.player.id + ':' + k.name + ':' + Math.floor(today(c) / KIN_DAYS), 'want') * L.length)]!; };
/** A child at home wanting the player's time, if any (one not played with in this span). */
function wanting(c: GameContext): Child | null {
  if (c.version < FAMILY_V || !atHome(c)) return null;
  const span = Math.floor(today(c) / KIN_DAYS), p = st(c).played ?? {};
  return (hh(c)?.children ?? []).find((k) => !k.grown && today(c) - k.born >= 2 && p[k.name] !== span) ?? null;
}
/** A grown child at home who would come along, if any. */
function willing(c: GameContext): Child | null {
  if (c.version < FAMILY_V || !atHome(c) || st(c).along) return null;
  const b = st(c).bond ?? {};
  return (hh(c)?.children ?? []).find((k) => k.grown && k.met !== false && (b[k.name] ?? 0) >= KIN_BOND) ?? null;
}
const named = (c: GameContext, text: string, list: Child[]) => list.find((k) => text && text.toLowerCase().includes(first(k.name).toLowerCase())) ?? list[0];

function playWith(c: GameContext, text: string): Line[] {
  if (c.version < FAMILY_V) return [{ t: 'text', s: 'There is nobody here to play with.' }];
  if (!atHome(c)) return [{ t: 'text', s: phrase(c, 'kin.away', {}) }];
  const span = Math.floor(today(c) / KIN_DAYS), s = st(c), p = (s.played ??= {});
  const kids = (hh(c)?.children ?? []).filter((k) => !k.grown);
  const k = named(c, text, kids);
  if (!k) return [{ t: 'text', s: phrase(c, 'kin.none', {}) }];
  if (p[k.name] === span) return [{ t: 'text', s: phrase(c, 'kin.done', { child: first(k.name) }) }];
  p[k.name] = span;
  const b = (s.bond ??= {});
  b[k.name] = (b[k.name] ?? 0) + 1;
  c.player.turn += KIN_TURNS;
  const body = c.player.body;
  if (body) body.fatigue = Math.max(0, body.fatigue - KIN_EASE);
  const sp = hh(c)?.spouse;
  if (sp) like(c, sp.actor, 1);
  return [{ t: 'npc', s: phrase(c, 'kin.play.' + wantOf(c, k), { child: first(k.name) }) }, ...journalAdd(c, 'kin', 'Spent time with ' + first(k.name) + '.')];
}
function takeAlong(c: GameContext, text: string): Line[] {
  if (c.version < FAMILY_V) return [{ t: 'text', s: 'There is nobody here to take along.' }];
  const s = st(c);
  if (s.along) return [{ t: 'text', s: phrase(c, 'kin.already', { child: first(s.along.name) }) }];
  if (!atHome(c)) return [{ t: 'text', s: phrase(c, 'kin.away', {}) }];
  const b = s.bond ?? {}, grown = (hh(c)?.children ?? []).filter((k) => k.grown && k.met !== false);
  const k = named(c, text, grown);
  if (!k) return [{ t: 'text', s: phrase(c, 'kin.nogrown', {}) }];
  if ((b[k.name] ?? 0) < KIN_BOND) return [{ t: 'text', s: phrase(c, 'kin.notyet', { child: first(k.name) }) }];
  s.along = { name: k.name, day: today(c) };
  return [{ t: 'npc', s: phrase(c, 'kin.along', { child: first(k.name), days: String(KIN_ALONG) }) }];
}

// at home: a child who wants your time, then a grown child who would come along
readyHooks.push((c): Offer | null => {
  // (by day: an evening at home is for sleep, and the night counted)
  if (c.version >= GROWING_V && (c.phase() === 'dusk' || c.phase() === 'night')) return null;
  const k = wanting(c);
  if (k) return { cmd: 'play with ' + first(k.name).toLowerCase(), say: phrase(c, 'kin.want.' + wantOf(c, k), { child: first(k.name) }) + ' You could try: play with ' + first(k.name).toLowerCase() + '.' };
  const g = willing(c);
  if (g) return { cmd: 'take along ' + first(g.name).toLowerCase(), say: phrase(c, 'kin.offer', { child: first(g.name) }) + ' You could try: take along ' + first(g.name).toLowerCase() + '.' };
  return null;
});

function tick(c: GameContext): Line[] {
  if (c.version < FAMILY_V || !hh(c)?.spouse) return [];
  const s = st(c), h = hh(c)!, out: Line[] = [], d = today(c), [x, y, z] = c.pos();
  // a grown child along: talking with each new town's people, home when the days are up or you are
  if (s.along) {
    const A = s.along, home = atHome(c);
    if ((home && d > A.day) || d - A.day >= KIN_ALONG) { out.push({ t: 'event', s: phrase(c, home ? 'kin.home' : 'kin.leave', { child: first(A.name) }) }); delete s.along; }
    else if (z === 0) {
      const town = c.world.places.settlementAt(x, y)?.s;
      if (town && town.id !== A.town && A.met !== d) {
        A.town = town.id; A.met = d;
        const known = c.player.known ?? {};
        const p = c.world.places.near(x, y, 1).find((e) => (e.type === 'settlement' || e.type === 'landmark') && e.d > 2 && !known[e.id] && !c.player.seen[e.x + ',' + e.y + ',0']);
        if (p) c.learn([p.id]);
        out.push({ t: 'event', s: phrase(c, p ? 'kin.talk' : 'kin.talk.none', { child: first(A.name), town: town.name, place: p?.name ?? '' }) });
      }
    }
  }
  // the heir at home while the player is away; second plan, item 5: and told at home too, since a lineage player is rarely
  // two days away (the heir never sent word in a 5,000-turn run), and the heir takes on work for the home town's people
  const heir = (h.children ?? []).find((k) => k.name === h.heir && k.grown);
  const away = !atHome(c) && d - (h.home ?? h.spouse!.day) >= HEIR_AWAY;
  if (heir && (away || (c.version >= GROWING_V && atHome(c))) && d - (s.heirDay ?? -1e9) >= HEIR_DAYS) {
    s.heirDay = d;
    let what = DOINGS[Math.floor(draw(c.world.S, 'kin', c.player.id + ':heir:' + d, 'doing') * (c.version >= GROWING_V ? DOINGS.length : 3))]!;
    // (round 33: the road the heir was given at the door is the one they mostly keep to)
    const path = (h as Household & { heirPath?: string }).heirPath;
    if (path && c.version >= HEIR_PATH_V && draw(c.world.S, 'kin', c.player.id + ':heir:' + d, 'path') < HEIR_PATH) what = PATH_DOING[path] ?? what;
    if (what === 'road' || what === 'heart') {
      if (what === 'road') {
        const [x, y] = c.pos(), k = c.player.known ?? {};
        const p = c.world.places.near(x, y, 1).find((q) => (q.type === 'landmark' || q.type === 'settlement') && q.d > 2 && !k[q.id] && !c.player.seen[q.x + ',' + q.y + ',0']);
        if (p) c.learn([p.id]);
        out.push({ t: 'event', s: phrase(c, p ? 'kin.heir.road' : 'kin.heir.road.none', { child: first(heir.name), place: p?.name ?? '' }) });
      } else {
        like(c, h.spouse!.actor, 2);
        out.push({ t: 'event', s: phrase(c, 'kin.heir.heart', { child: first(heir.name), spouse: first(h.spouse!.name) }) });
      }
      return out;
    }
    if (what === 'work') {
      const C = circuitDrawn(c), sp = h.spouse!, home = c.world.places.settlementAt(...(sp.at.split(',').map(Number) as [number, number]))?.s.id;
      const who = C?.cast.find((id) => id !== C.rival && castTown(c, C, id)?.id === home);
      if (who) { helpCast(c, who, 'heir'); like(c, who, 2); }
      out.push({ t: 'event', s: phrase(c, away ? 'kin.heir.work' : 'kin.heir.work.home', { child: first(heir.name) }) });
      return out;
    }
    if (what === 'sold') {
      const key = 'heir ' + c.player.id + ' ' + d;
      if (!c.store.paidOnce('faucet:kin', playerAccount(c.player.id), key)) pay(c, 'faucet:kin', playerAccount(c.player.id), HEIR_COIN, localCurrency(c), key);
    }
    out.push({ t: 'event', s: phrase(c, 'kin.heir.' + what + (away ? '' : '.home'), { child: first(heir.name) }) || phrase(c, 'kin.heir.' + what, { child: first(heir.name) }) });
  }
  return out;
}

export const kinSystem: System = {
  id: 'kin',
  description: 'The family as people (version 51): children who want your time, grown children who come along, an heir who acts.',
  actions: { kin: (c, i) => playWith(c, i.text ?? ''), along: (c, i) => takeAlong(c, i.text ?? '') },
  tick: (c) => tick(c),
};
