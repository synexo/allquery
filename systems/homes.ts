/**
 * Shared homes (generator v13, shared worlds): a home's owner may give other players keys and may hand the home
 * over to another player.
 *
 * A key is a prop `key:<pid>` on the home (the week it was given; false once taken back). A keyholder shelters
 * there whatever the door rules say (through building's `homeGuestHooks`), and their visits keep it up just as the
 * owner's do, so a shared home doesn't fall to ruin while one of them comes back. Keys are for built homes; a town
 * house is let in one name. Only the owner gives and takes back keys, sets the rules and hands the home over.
 * Handing over needs the new owner standing in the home: it rewrites the `owner` prop (a built home keeps `built`
 * and the giver keeps a key; a town house keeps the week its upkeep is paid to).
 *
 * Verbs: key <name> (keys lists them), take back key <name>, give home <name>.
 * Kill switch: ALLQUERY_DISABLE=key,unkey,handover.
 * Secret facts: none (who holds a key is plain to anyone who visits).
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Thing } from '../engine/world.js';
import { journalAdd } from '../engine/life.js';
import { list } from '../engine/text.js';
import { homeGuestHooks } from './building.js';
import { houseHooks } from './survival.js';
import { RUIN_WEEKS, SQUAT_WEEKS, UPKEEP, weekOf, type HomeOwner } from './society.js';
import { nextHooks, readyHooks, offerToward, type Offer } from '../engine/next.js';
import { walkHooks } from '../engine/game.js';
import { localCurrency, money, playerAccount, worthIn } from '../engine/economy.js';

export const HOMES_V = 13;
/** Keys one home can have out at once. */
export const MAX_KEYS = 6;

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const on = (c: GameContext) => c.version >= HOMES_V;

/** A home in this room: a built home or a bought town house, with its owner, if it is still kept up. */
export function homeHere(c: GameContext): { o: Thing; own: HomeOwner; built: boolean } | null {
  for (const o of c.roomThings(c.key())) {
    const built = o.id.startsWith('build:');
    if (!built && o.kind !== 'empty house') continue;
    const own = c.store.prop(o.id, 'owner') as HomeOwner | null | undefined;
    if (!own) continue;
    if (weekOf(c) - own.week >= (built ? RUIN_WEEKS : SQUAT_WEEKS)) continue;
    return { o, own, built };
  }
  return null;
}

/** Who holds a key to a home now (player ids). */
export function keysOf(c: GameContext, id: string): string[] {
  return c.store.propsOf(id).filter(([k, v]) => k.startsWith('key:') && v !== false && v !== null).map(([k]) => k.slice(4));
}
export const holdsKey = (c: GameContext, id: string, pid: string) => { const v = c.store.prop(id, 'key:' + pid); return v !== undefined && v !== false && v !== null; };

/** The player named, among those who have played in this world (a key can go to someone away). */
function playerNamed(c: GameContext, words: string): { id: string; name: string } | { error: string } {
  const name = words.replace(/^(to|for|from|with)\s+/i, '').trim();
  if (!name) return { error: 'Whose name?' };
  if (!c.peers) return { error: 'There is nobody else in this world to share it with.' };
  const id = c.peers.find(name);
  if (!id) return { error: 'Nobody called ' + name + ' has been in this world.' };
  if (id === c.player.id) return { error: 'That is you.' };
  return { id, name: c.peers.nameOf(id) };
}

function mine(c: GameContext): { o: Thing; own: HomeOwner; built: boolean } | Line[] {
  const H = homeHere(c);
  if (!H) return say('There is no home of yours here. Keys and homes are given in the home itself.');
  if (H.own.pid !== c.player.id) return say(holdsKey(c, H.o.id, c.player.id) ? 'You hold a key to this ' + H.o.name + ', but it belongs to ' + c.nameOfPlayer(H.own.pid) + '. Only they can give keys.' : 'This ' + H.o.name + ' belongs to ' + c.nameOfPlayer(H.own.pid) + '.');
  return H;
}

function key(c: GameContext, i: Intent): Line[] {
  if (!on(c)) return say('You have no keys to give.');
  const H = mine(c);
  if (Array.isArray(H)) return H;
  if (!H.built) return say('A town house is let in one name; you can give it over (give home and a name), but not cut keys for it.');
  const held = keysOf(c, H.o.id);
  if (!i.text.trim()) return say(held.length ? 'Keys to your ' + H.o.name + ' are with ' + list(held.map((p) => c.nameOfPlayer(p))) + '.' : 'Only you hold a key to your ' + H.o.name + '. Type key and a name to give one.');
  const who = playerNamed(c, i.text);
  if ('error' in who) return say(who.error);
  if (held.includes(who.id)) return say(who.name + ' already holds a key.');
  if (held.length >= MAX_KEYS) return say('You have given out ' + MAX_KEYS + ' keys already. Take one back first.');
  c.record({ op: 'set', id: H.o.id, prop: 'key:' + who.id, value: weekOf(c) });
  c.peers?.send(who.id, [{ t: 'event', s: c.nameOfPlayer(c.player.id) + ' has given you a key to their ' + H.o.name + '. You may shelter there, and your visits keep it up.' }]);
  return [{ t: 'event', s: 'You cut a key to your ' + H.o.name + ' for ' + who.name + '. They may shelter here whatever the door rules say, and their visits keep the place up.' }];
}

function unkey(c: GameContext, i: Intent): Line[] {
  if (!on(c)) return say('You have no keys to take back.');
  const H = mine(c);
  if (Array.isArray(H)) return H;
  const who = playerNamed(c, i.text);
  if ('error' in who) return say(who.error);
  if (!holdsKey(c, H.o.id, who.id)) return say(who.name + ' holds no key to your ' + H.o.name + '.');
  c.record({ op: 'set', id: H.o.id, prop: 'key:' + who.id, value: false });
  c.peers?.send(who.id, [{ t: 'event', s: c.nameOfPlayer(c.player.id) + ' has taken back your key to their ' + H.o.name + '.' }]);
  return say('You change the lock. ' + who.name + ' may no longer shelter in your ' + H.o.name + ' unless the door stands open.');
}

function handover(c: GameContext, i: Intent): Line[] {
  if (!on(c)) return say('You have no home to give away.');
  const H = mine(c);
  if (Array.isArray(H)) return H;
  const who = playerNamed(c, i.text);
  if ('error' in who) return say(who.error);
  if (!c.peers!.here().some((p) => p.id === who.id)) return say(who.name + ' must be here with you to take the ' + H.o.name + ' over.');
  // a built home is kept up by visits (the new owner is here); a town house keeps the week its upkeep is paid to
  c.record({ op: 'set', id: H.o.id, prop: 'owner', value: { ...H.own, pid: who.id, ...(H.built ? { week: weekOf(c) } : {}) } });
  // the new owner needs no key; the old one keeps one, so they aren't shut out of the home they gave
  if (holdsKey(c, H.o.id, who.id)) c.record({ op: 'set', id: H.o.id, prop: 'key:' + who.id, value: false });
  if (H.built) c.record({ op: 'set', id: H.o.id, prop: 'key:' + c.player.id, value: weekOf(c) });
  const other = c.peers!.ctx(who.id);
  const theirs = other ? journalAdd(other, 'property', 'Was given ' + (H.built ? 'a ' : 'the ') + H.o.name + ' by ' + c.nameOfPlayer(c.player.id) + '.') : [];
  c.peers!.send(who.id, [{ t: 'event', s: c.nameOfPlayer(c.player.id) + ' hands you the ' + H.o.name + '. It is yours now' + (H.built ? '; they keep a key.' : '.') }, ...theirs]);
  return [{ t: 'event', s: 'You hand the ' + H.o.name + ' to ' + who.name + '. It is theirs now' + (H.built ? ', and you keep a key.' : '.') },
    ...journalAdd(c, 'gift', 'Gave my ' + H.o.name + ' to ' + who.name + '.')];
}

/** Version 44 (round 17, #127): a town house bought is remembered: its upkeep is told when it falls due (once a week),
 * the way back to it is shown and offered before squatters would move in, and paying is offered at its door. */
export const KEEP_V = 44;
type Houses = { houses?: Record<string, string>; housesTold?: Record<string, number>; housesFound?: boolean; housesIn?: Record<string, number> };
const kept = (c: GameContext) => c.player as typeof c.player & Houses;
/** The player's town houses ({ house id: room key }), found once from the log and kept up as they are seen. */
function housesOf(c: GameContext): Record<string, string> {
  const p = kept(c), out = (p.houses ??= {});
  if (!p.housesFound) {
    p.housesFound = true;
    for (const d of c.store.log) {
      if (d.op !== 'set' || d.prop !== 'owner' || (d.value as { pid?: string } | null)?.pid !== c.player.id) continue;
      const id = String((d as { id?: string }).id), at = c.store.spawn(id)?.at ?? id.split('#')[0]!;
      if (!id.startsWith('build:')) out[id] = at;
    }
  }
  const H = homeHere(c);
  if (H && !H.built && H.own.pid === c.player.id) out[H.o.id] = c.key();
  return out;
}
/** Weeks of upkeep owed on a house of the player's, or null once it isn't theirs (sold, handed over or squatted). */
function owed(c: GameContext, id: string): number | null {
  const own = c.store.prop(id, 'owner') as HomeOwner | null | undefined;
  if (!own || own.pid !== c.player.id) return null;
  const w = weekOf(c) - own.week;
  return w >= SQUAT_WEEKS ? null : Math.max(0, w);
}
const townOf = (c: GameContext, at: string) => { const [x, y] = at.split(',').map(Number) as [number, number]; return c.world.room(x, y, 0).settlement?.name ?? c.world.regionName(...c.world.regionCoords(x, y)); };
function keepTick(c: GameContext): Line[] {
  const p = kept(c), out: Line[] = [];
  // version 50: the first time you stand in a house of yours, it is a scene
  const H = c.version >= HOUSE_V ? homeHere(c) : null;
  if (H && !H.built && H.own.pid === c.player.id && !(p.housesIn ??= {})[H.o.id]) {
    p.housesIn[H.o.id] = c.player.turn ?? 0;
    const s = (c.world.phrases('house.first')[0] ?? 'You let yourself into your house in {town} for the first time.').replace('{town}', townOf(c, c.key()));
    out.push({ t: 'event', s }, ...journalAdd(c, 'home', 'First night under my own roof in ' + townOf(c, c.key()) + '.'));
  }
  for (const [id, at] of Object.entries(housesOf(c))) {
    const due = owed(c, id);
    if (due === null) {
      const own = c.store.prop(id, 'owner') as HomeOwner | null | undefined;
      if (own?.pid === c.player.id) out.push({ t: 'event', s: 'Word reaches you that squatters have moved into your house in ' + townOf(c, at) + ': the upkeep went unpaid ' + SQUAT_WEEKS + ' weeks.' });
      delete p.houses![id];
      continue;
    }
    if (!due || (p.housesTold ??= {})[id] === weekOf(c)) continue;
    p.housesTold[id] = weekOf(c);
    const [x, y] = at.split(',').map(Number) as [number, number];
    const cur = localCurrency(c, c.world.room(x, y, 0).genre, x, y);
    out.push({ t: 'event', s: 'Upkeep on your house in ' + townOf(c, at) + ' is due: ' + due + ' week' + (due > 1 ? 's' : '') + ', ' + money(due * UPKEEP, cur) + '. After ' + SQUAT_WEEKS + ' unpaid weeks squatters move in.' });
  }
  return out;
}
/** The house whose upkeep has run longest, when it is a week from being lost (and its key). */
function pressing(c: GameContext): [string, string, number] | null {
  let best: [string, string, number] | null = null;
  for (const [id, at] of Object.entries(kept(c).houses ?? {})) { const d = owed(c, id); if (d && d >= SQUAT_WEEKS - 1 && (!best || d > best[2])) best = [id, at, d]; }
  return best;
}
walkHooks.push((c) => {
  if (c.version < KEEP_V) return [];
  // version 50: the nearest of your houses can always be walked to (to sleep and mend there)
  const h = c.version >= HOUSE_V ? nearestHouse(c) : pressing(c);
  return h ? [{ name: 'my house', at: h[1] }] : [];
});
/** Version 50 (purchases that change play): a house of yours is a place to sleep and mend (a night there heals you
 * whole, in systems/survival.ts), offered when you need one and it is within a journey, and its first visit is told. */
export const HOUSE_V = 50;
/** The nearest house of the player's still kept up: [id, room key, rooms off]. */
export function nearestHouse(c: GameContext): [string, string, number] | null {
  const [px, py] = c.pos();
  let best: [string, string, number] | null = null;
  for (const [id, at] of Object.entries(housesOf(c))) {
    if (owed(c, id) === null) continue;
    const [x, y] = at.split(',').map(Number) as [number, number], d = Math.max(Math.abs(x - px), Math.abs(y - py));
    if (!best || d < best[2]) best = [id, at, d];
  }
  return best;
}
houseHooks.push((c) => {
  if (c.version < HOUSE_V) return null;
  const h = nearestHouse(c);
  return h ? { at: h[1], town: townOf(c, h[1]), d: h[2] } : null;
});
// at the door with upkeep owed: paying is a step that can be taken now
readyHooks.push((c): Offer | null => {
  if (c.version < KEEP_V) return null;
  const H = homeHere(c);
  if (!H || H.built || H.own.pid !== c.player.id) return null;
  const due = owed(c, H.o.id) ?? 0, cur = localCurrency(c);
  return due && worthIn(c, playerAccount(c.player.id), cur) >= due * UPKEEP ? { cmd: 'pay upkeep', note: 'it costs ' + money(due * UPKEEP, cur), keep: true, say: 'Upkeep on this house is due. You could try: pay upkeep.' } : null;
});
nextHooks.push((c): Offer | null => {
  if (c.version < KEEP_V) return null;
  const H = homeHere(c);
  if (H && !H.built && H.own.pid === c.player.id) return null;
  const h = pressing(c);
  if (!h || c.pos()[2] !== 0) return null;
  const [x, y] = h[1].split(',').map(Number) as [number, number], [px, py] = c.pos();
  const why = 'Your house in ' + townOf(c, h[1]) + ' is a week from being lost for its upkeep.';
  if (Math.abs(x - px) + Math.abs(y - py) >= 3) return { cmd: 'travel to my house', about: 'house', say: why + ' You could try: travel to my house.' };
  return offerToward(c, { id: 'house', name: 'my house', x, y, type: 'house' }, why);
});

// a keyholder shelters in a built home whatever its rules
homeGuestHooks.push((c, id) => on(c) && holdsKey(c, id, c.player.id));

export const homesSystem: System = {
  id: 'homes',
  description: 'Shared homes: keys for other players and handing a home over (generator v13).',
  actions: { key, unkey, handover },
  tick: (c) => (c.version >= KEEP_V ? keepTick(c) : []),
  present(c) {
    if (!on(c)) return [];
    const H = homeHere(c);
    // a keyholder's visit keeps a built home up, as the owner's does (a town house is kept up by paying)
    if (H && H.built && H.own.pid !== c.player.id && H.own.week < weekOf(c) && holdsKey(c, H.o.id, c.player.id)) c.record({ op: 'set', id: H.o.id, prop: 'owner', value: { ...H.own, week: weekOf(c) } });
    if (H && H.own.pid !== c.player.id && holdsKey(c, H.o.id, c.player.id)) return [{ t: 'dim', s: 'You hold a key to this ' + H.o.name + '.' }];
    return [];
  },
};
