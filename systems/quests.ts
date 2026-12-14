/**
 * Quests from real needs (stage 3, packs/needs).
 *
 * A need belongs to a real person for a stretch of days (an epoch): whether a
 * farmer has lost an ox this week is a draw on the stream need:<id> keyed by
 * the person and the epoch, and the ox is then really out there, in a real
 * room. A cull is only asked for when a lair of that creature really lies
 * near; a letter only goes to a settlement that really exists.
 *
 * Finishing a need changes the world for everyone (set deltas): the ox grazes
 * at home again, a culled creature keeps away from the region for a while,
 * the person thinks better of you. A need nobody meets fails when its days
 * run out, and that is remembered too.
 */
import { personNow } from '../engine/generations.js';
import { powerHooks } from '../engine/powers.js';
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { CreatureDef, NeedDef } from '../engine/types.js';
import type { Actor } from '../engine/world.js';
import { tierHooks } from '../engine/tiers.js';
import type { QuestRecord } from '../engine/body.js';
import { ensureLife, journalAdd } from '../engine/life.js';
import { worldDay } from '../engine/calendar.js';
import { realMsFor, WORLD_EPOCH_MS } from '../engine/clock.js';
import { draw, int, stream } from '../engine/streams.js';
import { cap, compass, distWord, list } from '../engine/text.js';
import { localCurrency, money, pay, playerAccount, worth } from '../engine/economy.js';
import { like } from '../engine/opinion.js';
import { v3 } from './survival.js';
import { recordDeed } from '../engine/rumours.js';
import { giveCure } from './society.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const an = (w: string) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];

export interface Need {
  N: NeedDef; epoch: number; actor: Actor;
  /** What makes it real: where the animal is, the lair to clear, the person to reach. */
  target?: string; targetName?: string; creature?: string; lair?: string;
  /** Already met (by anyone) or already failed. */
  met?: unknown; failed?: unknown;
  ends: number;
}

const needProp = (N: NeedDef, e: number) => 'need:' + N.id + ':' + e;
const epochEnds = (N: NeedDef, e: number) => WORLD_EPOCH_MS + realMsFor((e + 1) * N.days * 1440);

/** Where a lost animal wandered: a passable, unsettled room a few steps from home. */
function strayTo(c: GameContext, a: Actor, N: NeedDef, e: number): string | null {
  const [x, y] = xyz(keyOf(a));
  const r = stream(c.world.S, 'need:' + N.id, a.id, 'target:' + e);
  for (let i = 0; i < 30; i++) {
    const tx = x + int(r, -6, 6), ty = y + int(r, -6, 6);
    if (Math.max(Math.abs(tx - x), Math.abs(ty - y)) < 3) continue;
    const rm = c.world.room(tx, ty, 0);
    if (!rm.exists || rm.settlement || c.world.regionOf(tx, ty).v < 3) continue;
    return tx + ',' + ty + ',0';
  }
  return null;
}

/** The nearest real lair of one of these creatures within a walk of home. */
function lairNear(c: GameContext, a: Actor, ids: string[]): { lair: string; at: string; C: CreatureDef } | null {
  const [x, y] = xyz(keyOf(a));
  let best: { lair: string; at: string; C: CreatureDef; d: number } | null = null;
  for (let dx = -8; dx <= 8; dx++) for (let dy = -8; dy <= 8; dy++) {
    const d = Math.max(Math.abs(dx), Math.abs(dy));
    if (best && d >= best.d) continue;
    for (const L of c.creatures.lairsAt(x + dx, y + dy, 0)) if (ids.includes(L.def.id)) best = { lair: L.id, at: (x + dx) + ',' + (y + dy) + ',0', C: L.def, d };
  }
  return best;
}

/** The need this person has now, if any, made real. */
export function needOf(c: GameContext, a: Actor | null, now = c.clock.now(), only?: NeedDef['type']): Need | null {
  if (!a || !a.person || c.version < 3) return null;
  const [ax, ay] = xyz(keyOf(a));
  if (c.world.regionOf(ax, ay).v < 3) return null;
  const day = worldDay(now);
  for (const N of c.registry.all<NeedDef>('needs')) {
    if (N.jobs && !N.jobs.includes(a.person)) continue;
    if (N.genres && !(a.genre && N.genres.includes(a.genre))) continue;
    const e = Math.floor(day / N.days);
    if (draw(c.world.S, 'need:' + N.id, a.id, 'epoch:' + e) >= N.chance) continue;
    // one need at a time: the first that comes up is theirs, and if it can't be made real they have none
    if (only && N.type !== only) return null;
    const need: Need = { N, epoch: e, actor: a, ends: epochEnds(N, e) };
    const state = c.store.prop(a.id, needProp(N, e)) as { done?: string; failed?: boolean } | undefined;
    if (state?.done) need.met = state.done;
    if (state?.failed) need.failed = true;
    if (N.type === 'lost-animal') {
      const t = strayTo(c, a, N, e);
      if (!t) return null;
      need.target = t; need.creature = N.creatures?.[0];
    } else if (N.type === 'cull') {
      const L = lairNear(c, a, N.creatures ?? []);
      if (!L) return null;
      need.lair = L.lair; need.target = L.at; need.creature = L.C.id;
    } else if (N.type === 'deliver') {
      const S = c.world.places.near(ax, ay, 3).find((s) => s.type === 'settlement' && s.id !== a.home);
      if (!S) return null;
      const sq = c.world.room(S.x, S.y, 0);
      if (!sq.actor) return null;
      need.target = S.x + ',' + S.y + ',0';
      need.targetName = (c.version >= 6 ? personNow(c, sq.actor).name : sq.actor.name) + ' the ' + sq.actor.role + '|' + S.name;
    }
    return need;
  }
  return null;
}

function where(c: GameContext, from: string, to: string): string {
  const [x, y] = xyz(from), [tx, ty] = xyz(to);
  const d = Math.max(Math.abs(tx - x), Math.abs(ty - y));
  return d === 0 ? 'right here' : distWord(d) + ' to the ' + compass(tx - x, ty - y);
}

function askText(c: GameContext, n: Need): string {
  const C = n.creature ? c.registry.get<CreatureDef>('creatures', n.creature) : undefined;
  const [who, place] = (n.targetName ?? '|').split('|');
  return n.N.ask
    .replace('{target}', who ?? '').replace('{place}', place ?? '')
    .replace('{creature}', C ? (n.N.type === 'cull' ? an(C.word) : C.word) : '')
    .replace('{where}', n.target ? where(c, keyOf(n.actor), n.target) : 'nearby');
}

const mine = (c: GameContext) => (c.player.quests ??= []);
const openWith = (c: GameContext, actorId: string) => mine(c).filter((q) => q.actor === actorId && q.state === 'open');

function reward(c: GameContext, n: Need, q: QuestRecord): number {
  const C = q.creature ? c.registry.get<CreatureDef>('creatures', q.creature) : undefined;
  switch (n.N.type) {
    case 'lost-animal': return 12;
    case 'cull': return 10 + 6 * (C?.danger ?? 1);
    case 'deliver': { const [x, y] = xyz(q.home), [tx, ty] = xyz(q.target!); return 8 + Math.ceil(Math.max(Math.abs(tx - x), Math.abs(ty - y)) / 4); }
    default: return 10;
  }
}

/** A need is met: the world remembers, the person pays and thinks better of you. */
function complete(c: GameContext, q: QuestRecord, extra = 0): Line[] {
  const n = needOf(c, c.world.room(...xyz(q.home)).actor, Math.min(c.clock.now(), q.until - 1));
  q.state = 'done';
  const out: Line[] = [];
  const N = c.registry.require<NeedDef>('needs', q.need);
  if (!c.store.prop(q.actor, needProp(N, q.epoch))) c.record({ op: 'set', id: q.actor, prop: needProp(N, q.epoch), value: { done: c.player.id } });
  out.push({ t: 'npc', s: q.actorName + ': "' + N.thanks + '"' });
  if (N.type === 'cull') {
    const [x, y] = xyz(q.home), [rx, ry] = c.world.regionCoords(x, y);
    for (const cr of N.creatures ?? []) c.record({ op: 'set', id: 'region:' + rx + ',' + ry, prop: 'culled:' + cr, value: c.clock.now() + realMsFor(N.days * 1440 * 2) });
  }
  const amount = (n ? reward(c, n, q) : 10) + extra;
  const a = c.world.room(...xyz(q.home)).actor;
  const [hx, hy] = xyz(q.home);
  const cur = localCurrency(c, a?.genre, hx, hy);
  if (pay(c, 'faucet:quest', playerAccount(c.player.id), amount, cur, 'quest ' + q.id)) out.push({ t: 'text', s: 'You are paid ' + money(amount, cur) + '.' });
  like(c, q.actor, 20);
  recordDeed(c, 'finish-need', q.actorName);
  out.push(...journalAdd(c, 'quest', 'Helped ' + q.actorName + ' with ' + N.word + '.'));
  return out;
}

/** What a person says about their need when you talk to them (called by talk). */
export function questTalk(c: GameContext, a: Actor): Line[] {
  if (!v3(c)) return [];
  ensureLife(c);
  const out: Line[] = [];
  for (const q of openWith(c, a.id)) {
    const N = c.registry.require<NeedDef>('needs', q.need);
    if (q.type === 'lost-animal' && q.following) return complete(c, q);
    if (q.type === 'cull' && (q.progress ?? 0) >= 1) return complete(c, q);
    if (q.type === 'fetch') out.push({ t: 'npc', s: a.name + ': "Did you bring the ' + list(N.wants ?? []) + '? Give it here when you have it."' });
    else out.push({ t: 'npc', s: a.name + ': "Any luck?"' });
    return out;
  }
  const n = needOf(c, a);
  if (!n) return [];
  if (n.met) return n.N.type === 'lost-animal' ? [{ t: 'dim', s: a.name + ' seems easier this week.' }] : [];
  if (n.failed || c.clock.now() >= n.ends) return [{ t: 'npc', s: a.name + ': "' + n.N.fail + '"' }];
  if (mine(c).some((q) => q.id === questId(n))) return [];
  return [{ t: 'npc', s: a.name + ': "' + askText(c, n) + '"' }, { t: 'dim', s: 'Type accept to take it on.' }];
}

const questId = (n: Need) => n.N.id + '@' + keyOf(n.actor) + '@' + n.epoch;

function accept(c: GameContext): Line[] {
  if (!v3(c)) return say('There is nothing to accept.');
  ensureLife(c);
  const a = c.actorHere();
  if (!a) return say('There is nobody here asking for anything.');
  const n = needOf(c, a);
  if (!n || n.met || n.failed || c.clock.now() >= n.ends) return say(a.name + ' has nothing for you just now.');
  const id = questId(n);
  if (mine(c).some((q) => q.id === id)) return say('You already said you would.');
  const q: QuestRecord = { id, need: n.N.id, actor: a.id, actorName: a.name, home: keyOf(a), epoch: n.epoch, type: n.N.type, state: 'open', until: n.ends };
  if (n.target) q.target = n.target;
  if (n.targetName) q.targetName = n.targetName;
  if (n.creature) q.creature = n.creature;
  if (n.lair) q.count = 1;
  q.progress = 0;
  const out: Line[] = [{ t: 'npc', s: a.name + ': "Good. Thank you."' }];
  if (n.N.type === 'deliver') {
    const item = 'letter:' + n.N.id + ':' + keyOf(a) + ':' + n.epoch + ':' + c.player.id;
    if (!c.store.spawn(item)) {
      c.record({ op: 'spawn', id: item, kind: 'letter', at: c.key(), v: c.version, source: 'quest' });
      c.transfer(item, c.key(), c.invKey);
    }
    q.item = item;
    out.push({ t: 'text', s: a.name + ' hands you a sealed letter.' });
  }
  mine(c).push(q);
  out.push({ t: 'dim', s: 'Type quests to see what you have taken on.' });
  return out;
}

function quests(c: GameContext): Line[] {
  const open = mine(c).filter((q) => q.state === 'open');
  if (!open.length) return say('You have taken nothing on. People with troubles will tell you when you talk to them.');
  const out: Line[] = [{ t: 'title', s: 'What you have taken on' }];
  for (const q of open) {
    const N = c.registry.require<NeedDef>('needs', q.need);
    let s = cap(N.word) + ', for ' + q.actorName + ' (' + where(c, c.key(), q.home) + ').';
    if (q.type === 'lost-animal') s += q.following ? ' It follows you; take it home.' : ' It strayed ' + where(c, q.home, q.target!) + ' of home.';
    if (q.type === 'cull') s += (q.progress ?? 0) >= 1 ? ' Done; go back and say so.' : ' The lair is ' + where(c, c.key(), q.target!) + '.';
    if (q.type === 'deliver') s += ' Take the letter to ' + q.targetName!.split('|')[0] + ' in ' + q.targetName!.split('|')[1] + ', ' + where(c, c.key(), q.target!) + '.';
    if (q.type === 'fetch') s += ' Give them ' + list(N.wants ?? []) + '.';
    out.push({ t: 'text', s });
  }
  return out;
}

/** Give something to the person here: a fetch, a delivery, or a gift. */
export function give(c: GameContext, i: Intent): Line[] {
  const [what] = i.text.toLowerCase().split(/\s+to\s+/);
  const words = (what ?? '').split(/\s+/).filter((w) => w && !c.parser.filler.has(w));
  const a = c.actorHere();
  // version 5: an offering at a shrine (`offer` is a word of `give`)
  if (c.version >= 5 && (!a || /^offer/i.test(i.raw))) { const off = powerHooks.offer?.(c, { ...i, object: words }); if (off) return off; }
  if (!a) return say('There is nobody here to give it to.');
  const r = c.resolve(words, c.inventory().map((o) => ({ o, where: 'inv' as const })));
  if ('err' in r) return say(words.length ? 'You aren\'t carrying ' + an(words.join(' ')) + '.' : 'Give what?');
  const o = r.list[0]!.o;
  if (!v3(c)) return say(a.name + ' shakes their head politely.');
  ensureLife(c);
  // a letter for this person
  const del = mine(c).find((q) => q.state === 'open' && q.type === 'deliver' && q.item === o.id);
  if (del) {
    if (del.target !== c.key()) return say(a.name + ' turns the letter over. "This isn\'t for me."');
    if (!c.transfer(o.id, c.invKey, 'actor:' + a.id)) return say('The letter is gone.');
    const out: Line[] = [{ t: 'npc', s: a.name + ' breaks the seal and reads. "Tell them I\'ll answer."' }];
    c.record({ op: 'set', id: a.id, prop: 'letters', value: ((c.store.prop(a.id, 'letters') as number | undefined) ?? 0) + 1 });
    like(c, a.id, 5);
    return out.concat(complete(c, del));
  }
  if (c.version >= 4 && o.tags.includes('cure')) {
    const tags = o.tags;
    const cured = giveCure(c, a, tags);
    if (cured) { if (!c.transfer(o.id, c.invKey, 'actor:' + a.id)) return say('It is gone.'); return cured; }
  }
  const fetch = openWith(c, a.id).find((q) => q.type === 'fetch');
  if (fetch) {
    const N = c.registry.require<NeedDef>('needs', fetch.need);
    if ((N.wants ?? []).every((t) => o.tags.includes(t))) {
      if (!c.transfer(o.id, c.invKey, 'actor:' + a.id)) return say('It is gone.');
      return [{ t: 'text', s: 'You give ' + a.name + ' the ' + o.name + '.' }, ...complete(c, fetch, Math.ceil(worth(c.registry, c.world.kindDef(o.kind), o.tags) / 2))];
    }
  }
  if (!c.transfer(o.id, c.invKey, 'actor:' + a.id)) return say('It is gone.');
  if (c.player.equipped?.wield === o.id) delete c.player.equipped.wield;
  like(c, a.id, Math.min(10, worth(c.registry, c.world.kindDef(o.kind), o.tags)));
  recordDeed(c, 'give', a.name);
  return say(a.name + ' takes the ' + o.name + '. "For me? Thank you."');
}

/** A creature died: a cull may be done. */
export function questKill(c: GameContext, lairId: string): Line[] {
  const out: Line[] = [];
  for (const q of mine(c)) {
    if (q.state !== 'open' || q.type !== 'cull' || !q.target) continue;
    const n = needOf(c, c.world.room(...xyz(q.home)).actor, Math.min(c.clock.now(), q.until - 1));
    if (!n || n.lair !== lairId) continue;
    const C = c.registry.require<CreatureDef>('creatures', q.creature!);
    if (c.creatures.individuals(lairId, C, c.clock.now()).length) continue;
    q.progress = 1;
    out.push({ t: 'hint', s: 'That was the lair ' + q.actorName + ' asked you to clear. Go back and tell them.' });
  }
  return out;
}

function tick(c: GameContext): Line[] {
  if (!v3(c) || !c.player.quests?.length) return [];
  const out: Line[] = [];
  const now = c.clock.now();
  for (const q of c.player.quests) {
    if (q.state !== 'open') continue;
    if (now >= q.until) {
      q.state = 'failed';
      const N = c.registry.require<NeedDef>('needs', q.need);
      if (!c.store.prop(q.actor, needProp(N, q.epoch))) c.record({ op: 'set', id: q.actor, prop: needProp(N, q.epoch), value: { failed: true } });
      out.push({ t: 'dim', s: 'Too late: ' + q.actorName + '\'s ' + N.word + ' is past helping.' });
      out.push(...journalAdd(c, 'failed', 'Let ' + q.actorName + ' down over ' + N.word + '.'));
      continue;
    }
    if (q.type === 'lost-animal') {
      if (!q.following && q.target === c.key()) {
        q.following = true;
        const C = c.registry.get<CreatureDef>('creatures', q.creature ?? '');
        out.push({ t: 'text', s: 'You take the ' + (C?.word ?? 'animal') + '\'s trailing rope. It comes along with you.' });
      } else if (q.following && q.home === c.key()) {
        const a = c.actorHere();
        if (a && a.id === q.actor) out.push(...complete(c, q));
      }
    }
  }
  return out;
}

/** What you see because of needs: the lost animal, the animal home again, one following you. */
function present(c: GameContext): Line[] {
  if (!v3(c)) return [];
  const out: Line[] = [];
  for (const q of c.player.quests ?? []) if (q.state === 'open' && q.following) {
    const C = c.registry.get<CreatureDef>('creatures', q.creature ?? '');
    out.push({ t: 'npc', s: 'The ' + (C?.word ?? 'animal') + ' plods behind you on its rope.' });
  }
  // a lost animal is out here for anyone to find, until someone brings it home
  const [x, y, z] = c.pos();
  if (z !== 0) return out;
  for (let dx = -6; dx <= 6; dx++) for (let dy = -6; dy <= 6; dy++) {
    const rm = c.world.room(x + dx, y + dy, 0);
    if (!rm.actor?.person) continue;
    const n = needOf(c, rm.actor, c.clock.now(), 'lost-animal');
    if (!n || c.clock.now() >= n.ends) continue;
    const C = c.registry.get<CreatureDef>('creatures', n.creature ?? '');
    if (n.met && dx === 0 && dy === 0) out.push({ t: 'dim', s: cap(an(C?.word ?? 'animal')) + ' grazes by the house, safe home.' });
    else if (!n.met && n.target === c.key() && !(c.player.quests ?? []).some((q) => q.following && q.need === n.N.id && q.actor === rm.actor!.id)) out.push({ t: 'npc', s: cap(an(C?.word ?? 'animal')) + ' stands here, trailing a frayed rope. Someone must be missing it.' });
  }
  return out;
}

export const questsSystem: System = {
  id: 'quests',
  description: 'Quests from people\'s real needs: lost animals, things to fetch, letters to carry, lairs to clear (stage 3).',
  actions: { accept: (c) => accept(c), quests: (c) => quests(c), give },
  tick,
  present,
};

/** A person with an open need is caught up in the world's events (engine/tiers.ts). */
tierHooks.push((c, a) => needOf(c, a) !== null);
