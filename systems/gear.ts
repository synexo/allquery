/**
 * Gear and locks (stage 3): wield a weapon, wear armour and clothes, take them
 * off; lock and unlock with a key that carries the lock's key tag, or pick the
 * lock with a lockpick and a check.
 *
 * What you wield and wear is yours alone, so it lives in the player's own
 * state and counts only while you carry the thing. Whether a box is locked is
 * a fact of the world: drawn on its own stream the first time, then a `set`
 * delta once anyone changes it.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Thing } from '../engine/world.js';
import { ensureLife, gear, journalAdd, stats } from '../engine/life.js';
import { check, practise, skillLevel } from '../engine/body.js';
import { draw } from '../engine/streams.js';
import { v3 } from './survival.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];

/** Is this thing locked now? */
export function isLocked(c: GameContext, o: Thing): boolean {
  const K = c.world.kindDef(o.kind);
  if (!K.lock || o.v < 3) return false;
  const set = c.store.prop(o.id, 'locked');
  if (typeof set === 'boolean') return set;
  return draw(c.world.S, 'lock', o.id, 'locked') < (K.lock.chance ?? 1);
}

function carried(c: GameContext, words: string[]): Thing | Line[] {
  const r = c.resolve(words, c.inventory().map((o) => ({ o, where: 'inv' as const })));
  if ('err' in r) return say(words.length ? 'You aren\'t carrying a ' + words.join(' ') + '.' : 'Which thing?');
  return r.list[0]!.o;
}

function wield(c: GameContext, i: Intent): Line[] {
  if (!v3(c)) return say('You heft it and put it away again.');
  ensureLife(c);
  const o = carried(c, i.object);
  if (Array.isArray(o)) return o;
  const W = c.world.kindDef(o.kind).weapon;
  if (!W) return say('The ' + o.name + ' is no weapon.');
  (c.player.equipped ??= {}).wield = o.id;
  c.player.last = o.id;
  return say('You ready the ' + o.name + (W.ranged ? '. You can shoot with it now.' : '.'));
}

function wear(c: GameContext, i: Intent): Line[] {
  if (!v3(c)) return say('It doesn\'t fit you well.');
  ensureLife(c);
  const o = carried(c, i.object);
  if (Array.isArray(o)) return o;
  const K = c.world.kindDef(o.kind);
  if (!K.armour && !o.tags.some((t) => ['warm', 'waterproof', 'cool', 'rad-proof', 'masked', 'warded', 'disguise'].includes(t))) return say('You can\'t wear the ' + o.name + '.');
  const e = (c.player.equipped ??= {});
  const worn = (e.worn ??= []);
  if (worn.includes(o.id)) return say('You are already wearing the ' + o.name + '.');
  // one of each kind at a time: a second cloak goes over nothing
  if (gear(c).worn.some((w) => w.kind === o.kind)) return say('You are already wearing a ' + o.kind + '.');
  if (gear(c).worn.length >= 4) return say('You can\'t wear any more.');
  worn.push(o.id);
  c.player.last = o.id;
  return say('You put on the ' + o.name + '.');
}

function remove(c: GameContext, i: Intent): Line[] {
  const e = c.player.equipped ?? {};
  const o = carried(c, i.object);
  if (Array.isArray(o)) return o;
  if (e.wield === o.id) { delete e.wield; return say('You put the ' + o.name + ' away.'); }
  if (e.worn?.includes(o.id)) { e.worn = e.worn.filter((x) => x !== o.id); return say('You take off the ' + o.name + '.'); }
  return say('You aren\'t wearing or holding the ' + o.name + '.');
}

/** "X with Y": what to act on and what to use. */
function splitWith(c: GameContext, i: Intent): { target: string[]; tool: string[] } {
  const [a, b] = i.text.toLowerCase().split(/\s+(?:with|using)\s+/);
  const ws = (s?: string) => (s ?? '').split(/\s+/).filter((w) => w && !c.parser.filler.has(w));
  return { target: ws(a), tool: ws(b) };
}

function lockable(c: GameContext, words: string[]): Thing | Line[] {
  const pool = c.scope();
  const r = words.length ? c.resolve(words, pool) : { list: pool.filter((s) => c.world.kindDef(s.o.kind).lock) };
  if ('err' in r) return say(r.err);
  const o = r.list.find((s) => c.world.kindDef(s.o.kind).lock)?.o;
  if (!o) return say(words.length ? 'The ' + words.join(' ') + ' has no lock.' : 'There is nothing here with a lock.');
  return o;
}

function unlock(c: GameContext, i: Intent): Line[] {
  if (!v3(c)) return say('There is no lock you can work here.');
  ensureLife(c);
  const { target, tool } = splitWith(c, i);
  const o = lockable(c, target);
  if (Array.isArray(o)) return o;
  c.player.last = o.id;
  if (!isLocked(c, o)) return say('The ' + o.name + ' isn\'t locked.');
  const L = c.world.kindDef(o.kind).lock!;
  const inv = c.inventory();
  const named = tool.length ? inv.filter((t) => tool.every((w) => t.name.includes(w))) : inv;
  const key = named.find((t) => t.tags.includes(L.key));
  if (key) {
    c.record({ op: 'set', id: o.id, prop: 'locked', value: false });
    return say('The ' + key.name + ' turns in the lock. The ' + o.name + ' is unlocked.');
  }
  const pickTool = named.find((t) => t.tags.includes('lockpick'));
  if (!pickTool) return say(tool.length ? 'That won\'t open the ' + o.name + '.' : 'You need the right key, or something to pick the lock with.');
  const st = stats(c);
  const r = check(c.world.S, c.player.id, 'pick:' + o.id, c.player.turn, (st.reflex ?? 2) + skillLevel(c.registry, c.player, 'locks'), L.difficulty);
  const rose = practise(c.registry, c.player, 'locks');
  const out: Line[] = [];
  if (r.ok) {
    c.record({ op: 'set', id: o.id, prop: 'locked', value: false });
    out.push({ t: 'text', s: 'The lock gives with a click. The ' + o.name + ' is unlocked.' });
    out.push(...journalAdd(c, 'pick', 'Picked the lock of ' + (/^[aeiou]/.test(o.name) ? 'an ' : 'a ') + o.name + '.'));
  } else if (r.margin <= -5 && c.transfer(pickTool.id, c.invKey, 'broken')) {
    out.push({ t: 'text', s: 'The pick snaps in the lock. The ' + pickTool.name + ' is ruined.' });
  } else out.push({ t: 'text', s: 'The lock holds. You could try again.' });
  if (rose) out.push({ t: 'dim', s: 'You are getting better with locks.' });
  return out;
}

function lock(c: GameContext, i: Intent): Line[] {
  if (!v3(c)) return say('There is no lock you can work here.');
  const { target, tool } = splitWith(c, i);
  const o = lockable(c, target);
  if (Array.isArray(o)) return o;
  if (isLocked(c, o)) return say('The ' + o.name + ' is already locked.');
  const L = c.world.kindDef(o.kind).lock!;
  const key = c.inventory().filter((t) => !tool.length || tool.every((w) => t.name.includes(w))).find((t) => t.tags.includes(L.key));
  if (!key) return say('You need its key to lock it.');
  if (c.store.prop(o.id, 'open') === true) c.record({ op: 'set', id: o.id, prop: 'open', value: false });
  c.record({ op: 'set', id: o.id, prop: 'locked', value: true });
  return say('You lock the ' + o.name + ' with the ' + key.name + '.');
}

export const gearSystem: System = {
  id: 'gear',
  description: 'Wielding, wearing and taking off; keys, locks and lockpicks (stage 3).',
  actions: { wield, wear, remove, unlock, lock },
};
