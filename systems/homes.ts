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
import { RUIN_WEEKS, SQUAT_WEEKS, weekOf, type HomeOwner } from './society.js';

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

// a keyholder shelters in a built home whatever its rules
homeGuestHooks.push((c, id) => on(c) && holdsKey(c, id, c.player.id));

export const homesSystem: System = {
  id: 'homes',
  description: 'Shared homes: keys for other players and handing a home over (generator v13).',
  actions: { key, unkey, handover },
  present(c) {
    if (!on(c)) return [];
    const H = homeHere(c);
    // a keyholder's visit keeps a built home up, as the owner's does (a town house is kept up by paying)
    if (H && H.built && H.own.pid !== c.player.id && H.own.week < weekOf(c) && holdsKey(c, H.o.id, c.player.id)) c.record({ op: 'set', id: H.o.id, prop: 'owner', value: { ...H.own, week: weekOf(c) } });
    if (H && H.own.pid !== c.player.id && holdsKey(c, H.o.id, c.player.id)) return [{ t: 'dim', s: 'You hold a key to this ' + H.o.name + '.' }];
    return [];
  },
};
