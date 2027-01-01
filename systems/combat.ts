/**
 * Combat (stage 3): melee, ranged, abilities with costs, and creatures that act.
 *
 * Every roll is a check on a named stream keyed by who, against whom and the
 * turn, so a fight resolves the same way whenever the same commands are
 * replayed from the same save. Damage carries a type (packs/damage); armour,
 * creatures and origins resist by type, so magic against tech plays out
 * through counters, not special cases.
 *
 * Creatures choose by need: predators hunt, territorial ones warn and then
 * fight, wary ones run, and anything badly hurt tries to save itself.
 */
import type { System, Line } from '../engine/systems.js';
import { GRAMMAR_V, moveHooks, type GameContext } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { AbilityDef, CreatureDef, DamageDef, PhraseDef } from '../engine/types.js';
import type { Thing } from '../engine/world.js';
import type { Creature } from '../engine/creatures.js';
import { HOSTILE, WILDS_V } from '../engine/creatures.js';
import { ensureLife, gear, hurt, heal, journalAdd, resistOf, stats, vowed, limits, REVIVE_V } from '../engine/life.js';
import { abilitiesOf, afterResist, check, practise, skillLevel } from '../engine/body.js';
import { realMsFor } from '../engine/clock.js';
import { draw, pick } from '../engine/streams.js';
import { cap, list, plural as wordsOf } from '../engine/text.js';
import { v3, closeWound, woundTaken, WOUND_V } from './survival.js';
import { blowOdds, creatureSwing, groupRate, playerSwing, winRate, type Fighter } from '../engine/power.js';
import { questKill } from './quests.js';
import { like } from '../engine/opinion.js';
import { recordDeed } from '../engine/rumours.js';
import { breakLaw, hoardProvenance, reveal, unnoticed } from './society.js';
import { countersAgainst, usePower } from '../engine/powerplay.js';
import { powerHooks } from '../engine/powers.js';
import { DIRE_V, FLOW_V, NEXT_V, SAFEST_V, TIDY_V, dangerHooks, nextHooks, perilHooks, PERIL_V, resizeHooks, riskHooks, unsafe, lastVerb } from '../engine/next.js';
import { ROUTE_V } from '../engine/route.js';

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const UNARMED = { damage: 1, type: 'kinetic', stat: 'body' };
/** How long a creature stays put once it is fighting (world minutes). */
const ENGAGED_MIN = 60;

export const creaturesHere = (c: GameContext): Creature[] => (v3(c) ? c.creatures.creaturesAt(...c.pos(), c.clock.now()) : []);

const nameOf = (C: CreatureDef) => C.word;
const plural = (C: CreatureDef) => C.plural ?? C.word + 's';

/** Find a creature here by any word of its name. */
export function findCreature(c: GameContext, words: string[], among?: Creature[]): Creature | null {
  const here = among ?? creaturesHere(c);
  if (!here.length) return null;
  if (!words.length) return here.find((k) => HOSTILE.has(k.def.behaviour) || c.store.prop(k.id, 'angry')) ?? here[0]!;
  const w = words.join(' ');
  return here.find((k) => k.def.word === w || plural(k.def) === w || k.def.id === w)
    ?? here.find((k) => words.some((x) => x.length > 2 && (k.def.word.split(' ').some((p) => p.startsWith(x)) || plural(k.def).split(' ').some((p) => p.startsWith(x)))))
    ?? null;
}

/** From version 28, walking out of a fight says so, so a fight never just stops with nothing said. */
export const BREAK_V = 28;
/** Version 48 (#180): a creature that never fights back (wary, tame) is not a fight to break off, even when it ran. */
export const BROKE_V = 48;
moveHooks.after.push((c, _d, from) => {
  if (c.version < BREAK_V) return [];
  const now = c.clock.now(), at = from.join(',');
  const left = c.creatures.creaturesAt(from[0], from[1], from[2], now).filter((k) => {
    const h = c.store.prop(k.id, 'held') as { at?: string; until?: number } | undefined;
    return h?.at === at && (h.until ?? 0) > now && c.store.prop(k.id, 'angry') === c.player.id && !c.store.prop(k.id, 'dead')
      && (c.version < BROKE_V || (k.def.behaviour !== 'wary' && k.def.behaviour !== 'tame'));
  });
  const ph = left.length ? c.registry.get<PhraseDef>('phrases', 'fight.leave')?.options : undefined;
  return ph ? [{ t: 'dim', s: pick(c.world.streamFor('fight', left[0]!.def.id, 'leave'), ph).replace('{it}', 'the ' + left[0]!.def.word) }] : [];
});

export function engage(c: GameContext, k: Creature): void {
  c.record({ op: 'set', id: k.id, prop: 'held', value: { at: c.key(), until: c.clock.now() + realMsFor(ENGAGED_MIN) } });
  if (c.store.prop(k.id, 'angry') !== c.player.id) c.record({ op: 'set', id: k.id, prop: 'angry', value: c.player.id });
}

/** Stage 12: a bonus to a player's swing at a creature (allies on it), and the chance to note the strike. */
export const swingHooks: ((c: GameContext, k: Creature) => { bonus: number; lines: Line[] })[] = [];
/** Stage 12: a creature here fights this player though its anger is someone else's (a party it is fighting). */
export const angerHooks: ((c: GameContext, k: Creature) => boolean)[] = [];
/** Stage 12: a creature's attack on this player taken by someone else (a guard); the lines, or null. */
export const hitHooks: ((c: GameContext, k: Creature, when: string) => Line[] | null)[] = [];
/** Stage 12: what a share of a kill gives a player who fought it but didn't strike the last blow (bounties). */
export const shareHooks: ((c: GameContext, k: Creature) => Line[])[] = [];

/** Version 5: what else follows a kill (ecology counts the prey). */
export const killHooks: ((c: GameContext, k: Creature) => Line[])[] = [];

/** A creature dies: it leaves what it yields, and if its lair is empty the lair rests until it recovers. */
export function kill(c: GameContext, k: Creature): Line[] {
  const out: Line[] = [{ t: 'text', s: k.def.lines.dies }];
  c.record({ op: 'set', id: k.id, prop: 'dead', value: true });
  if (c.version >= SHOWN_V) shownOf(c).fell.set(k.def.word, c.player.turn);
  (k.def.yields ?? []).forEach((kind, n) => {
    const id = 'kill:' + k.id + ':' + n;
    if (!c.store.spawn(id)) c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'kill:' + k.def.id });
  });
  recordDeed(c, k.def.boss ? 'slay-boss' : 'kill-creature', k.def.word);
  if (k.def.yields?.length) out.push({ t: 'dim', s: 'It leaves ' + list(k.def.yields.map((y) => (c.world.kindDef(y).mass ? 'some ' + y : an(y)))) + '.' });
  const rest = c.creatures.individuals(k.lair, k.def, c.clock.now());
  if (!rest.length) {
    const gen = ((c.store.prop(k.lair, 'gen') as number | undefined) ?? 0) + 1;
    c.record({ op: 'set', id: k.lair, prop: 'gen', value: gen });
    c.record({ op: 'set', id: k.lair, prop: 'cleared', value: c.clock.now() });
  }
  if (k.def.boss && k.def.yields?.length) out.push(...hoardProvenance(c, k.def.yields.map((_, n) => 'kill:' + k.id + ':' + n)));
  out.push(...journalAdd(c, 'kill', 'Killed ' + an(k.def.word) + '.', k.def.danger));
  out.push(...questKill(c, k.lair, k));
  if (c.version >= 5) for (const h of killHooks) out.push(...h(c, k));
  return out;
}
const an = (w: string) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;

/** Strike a creature: a hit check, damage after resistance, death or flight. */
export function strike(c: GameContext, k: Creature, dmgBase: number, type: string, stat: string, skill: string, purpose: string, bonus = 0): Line[] {
  const st = stats(c);
  // version 5: blessed silver against the dead, cold iron against the fey
  dmgBase += countersAgainst(c, k.def).bane;
  const before: Line[] = [];
  for (const h of swingHooks) { const r = h(c, k); bonus += r.bonus; before.push(...r.lines); }
  const sw = playerSwing(c.world.S, c.player.id, k.id, c.player.turn, purpose, skillLevel(c.registry, c.player, skill) + bonus, st[stat] ?? 2, k.def.defence, dmgBase, type, k.def.resist ?? {});
  engage(c, k);
  const rose = practise(c.registry, c.player, skill);
  const out: Line[] = [...before];
  if (!sw.hit) out.push({ t: 'text', s: 'You miss the ' + nameOf(k.def) + '.' });
  else {
    const dmg = sw.dmg;
    const hp = k.hp - dmg;
    const D = c.registry.get<DamageDef>('damage', type);
    if (dmg <= 0) out.push({ t: 'text', s: 'You hit the ' + nameOf(k.def) + ', but the ' + (D?.word ?? type) + ' does nothing to it.' });
    else out.push({ t: 'text', s: 'You hit the ' + nameOf(k.def) + (sw.hard ? ' hard' : '') + '.' });
    c.record({ op: 'set', id: k.id, prop: 'hp', value: Math.max(0, hp) });
    if (hp <= 0) { out.push(...kill(c, k)); return out; }
    // safety: badly hurt, it tries to get away
    if (hp <= k.def.hp * 0.3 && k.def.behaviour !== 'territorial') {
      const lairKey = k.lair.slice(3).split(':')[0]!;
      if (lairKey !== c.key()) {
        c.record({ op: 'set', id: k.id, prop: 'held', value: { at: lairKey, until: c.clock.now() + realMsFor(ENGAGED_MIN * 3) } });
        out.push({ t: 'text', s: k.def.lines.flee });
        return c.version >= FIGHT_V ? [...out, ...(rose ? [improved(c, skill)] : [])] : out;
      }
    }
    // version 27: the player can tell how a fight is going
    if (c.version >= FIGHT_V && dmg > 0) out.push({ t: 'dim', s: woundLine(c, k, hp) });
  }
  // version 27: a wary creature does what its sizing-up said: struck at and still standing, it runs, and the
  // player sees which way, so they can follow
  if (c.version >= FIGHT_V && k.def.behaviour === 'wary') out.push(...bolt(c, k));
  if (rose) out.push(improved(c, skill));
  return out;
}

/** From version 27, a fight says how the creature is after each blow, and a wary creature runs as it was said to. */
export const FIGHT_V = 27;

const improved = (c: GameContext, skill: string): Line => ({ t: 'dim', s: 'Your ' + c.registry.require<{ id: string; word: string } & import('../engine/packs.js').Entry>('skills', skill).word + ' improves.' });

/** How hurt a creature is after a blow that didn't kill it. */
export function woundLine(c: GameContext, k: Creature, hp: number): string {
  const f = hp / k.def.hp;
  const id = f <= 0.4 ? 'wound.bad' : f <= 0.75 ? 'wound.some' : 'wound.little', kind = c.version >= SHOWN_V ? bloodless(k.def) : undefined;
  const ph = (kind && c.registry.get<PhraseDef>('phrases', id + '.' + kind)) || c.registry.get<PhraseDef>('phrases', id);
  return pick(c.world.streamFor('wound', k.id, 'hp:' + hp), ph?.options ?? ['{it} is hurt.']).replace('{it}', 'The ' + nameOf(k.def));
}

/** A wary creature struck at runs to a neighbouring room, and the player is told which way. */
function bolt(c: GameContext, k: Creature): Line[] {
  const [x, y, z] = c.pos();
  const dirs = c.registry.all<import('../engine/types.js').DirectionDef>('directions');
  const ex = c.world.exits(x, y, z);
  const ways = Object.keys(ex).filter((d) => { const to = ex[d]!.to; return to && to[2] === z && !c.world.room(...to).settlement; });
  if (!ways.length) return [];
  const d = pick(c.world.streamFor('bolt', k.id, 'turn:' + c.player.turn), ways);
  const to = ex[d]!.to!;
  c.record({ op: 'set', id: k.id, prop: 'held', value: { at: to.join(','), until: c.clock.now() + realMsFor(ENGAGED_MIN * 3) } });
  const ph = c.registry.get<PhraseDef>('phrases', 'wound.bolt');
  return [{ t: 'text', s: k.def.lines.flee + ' ' + pick(c.world.streamFor('bolt', k.id, 'line'), ph?.options ?? ['It is gone to the {dir}.']).replace('{dir}', dirs.find((x) => x.id === d)?.name ?? d) }];
}

/** What you fight with: the wielded weapon, or (for shooting) any ranged weapon you carry. */
function weaponFor(c: GameContext, ranged: boolean): { o: Thing | null; w: { damage: number; type: string; stat?: string; ranged?: boolean } } | null {
  const wielded = gear(c).weapon;
  const wk = wielded ? c.world.kindDef(wielded.kind).weapon : undefined;
  if (!ranged) return wk && !wk.ranged ? { o: wielded, w: wk } : { o: null, w: UNARMED };
  if (wk?.ranged) return { o: wielded, w: wk };
  const any = c.inventory().find((o) => c.world.kindDef(o.kind).weapon?.ranged);
  return any ? { o: any, w: c.world.kindDef(any.kind).weapon! } : null;
}

/** Stage 7: a later system may take an attack aimed at someone who isn't a creature (another player). */
export const fightHooks: ((c: GameContext, words: string[], ranged: boolean) => Line[] | null)[] = [];
/** The weapon a player fights with, for systems that resolve fights of their own. */
export function weaponOf(c: GameContext, ranged: boolean) { return weaponFor(c, ranged); }

/** Version 30: world minutes a creature seen here can still be struck after it would have roamed on. */
export const CAUGHT_MIN = 15;
function caught(c: GameContext, words: string[]): Creature | null {
  const [x, y, z] = c.pos(), then = c.clock.now() - realMsFor(CAUGHT_MIN);
  const k = findCreature(c, words, c.creatures.creaturesAt(x, y, z, then));
  if (!k) return null;
  const h = c.store.prop(k.id, 'held') as { at?: string; until?: number } | undefined;
  if (h && h.at !== c.key() && c.clock.now() < (h.until ?? 0)) return null;
  return { ...k, at: c.key(), hp: (c.store.prop(k.id, 'hp') as number | undefined) ?? k.def.hp };
}

function attack(c: GameContext, i: Intent, ranged: boolean): Line[] {
  if (!v3(c)) return say('You think better of it.');
  ensureLife(c);
  const v = vowed(c, ranged ? 'shoot' : 'attack');
  if (v) return say('You swore a ' + v.word + '\'s vow: ' + v.text);
  const words = i.text.toLowerCase().split(/\s+(?:with|using)\s+/)[0]!.split(/\s+/).filter((w) => w && !c.parser.filler.has(w));
  if (c.version >= 7) for (const h of fightHooks) { const r = h(c, words, ranged); if (r) return r; }
  // version 30: one you saw here as you struck (it was here a few minutes ago and is held nowhere else) is still here
  // to strike: roaming moves on the hour, and it shouldn't slip away between seeing it and swinging
  const k = findCreature(c, words) ?? (c.version >= 30 && words.length ? caught(c, words) : null);
  if (!k) {
    const a = c.actorHere();
    if (a && words.some((w) => a.name.toLowerCase().startsWith(w) || a.role.includes(w))) return attackPerson(c, a);
    if (words.some((w) => w === 'me' || w === 'myself' || w === 'self')) return say('You can\'t fight yourself.');
    const o = words.length ? c.roomThings(c.key()).concat(c.inventory()).find((t) => words.some((w) => t.name.toLowerCase().split(/\s+/).includes(w))) : undefined;
    if (o) return say('The ' + o.name + ' is not something you can fight.');
    // version 30: one that was here a moment ago has moved on: say where, so it doesn't just vanish
    if (c.version >= 30 && words.length) {
      const [x, y, z] = c.pos(), ex = c.world.exits(x, y, z), now = c.clock.now();
      for (const d of Object.keys(ex)) {
        const to = ex[d]?.to;
        const k2 = to && c.creatures.creaturesAt(to[0], to[1], to[2], now).find((k) => words.some((w) => k.def.word.split(/\s+/).includes(w)));
        if (k2) {
          const dn = c.registry.require<{ name: string } & import('../engine/packs.js').Entry>('directions', d).name;
          return [{ t: 'text', s: 'The ' + k2.def.word + ' has moved off ' + (dn === 'up' || dn === 'down' ? dn : 'to the ' + dn) + '.' }, { t: 'suggest', s: 'You could follow it: go ' + d + '.', opts: ['go ' + d] }];
        }
      }
    }
    return say(words.length ? 'There is no ' + words.join(' ') + ' here to fight.' : 'There is nothing here to fight.');
  }
  const wpn = weaponFor(c, ranged);
  if (!wpn) return say('You have nothing to shoot with.');
  reveal(c);
  if (c.lightHere() === 'dark' && !ranged) return [{ t: 'text', s: 'You lash out blindly in the dark.' }, ...strike(c, k, wpn.w.damage, wpn.w.type, wpn.w.stat ?? 'body', 'melee', 'hit', -3)];
  return strike(c, k, wpn.w.damage, wpn.w.type, wpn.w.stat ?? (ranged ? 'reflex' : 'body'), ranged ? 'ranged' : 'melee', ranged ? 'shoot' : 'hit', ranged ? 1 : 0);
}

/** People fight back; in a sanctuary, no one may harm another. */
function attackPerson(c: GameContext, a: { id: string; name: string }): Line[] {
  const [x, y] = c.pos();
  if (c.world.lawAt(x, y) === 'sanctuary') return say('This is sanctuary ground. You cannot bring yourself to raise a hand here.');
  like(c, a.id, -40);
  reveal(c);
  recordDeed(c, 'attack-person', a.name);
  const rm = c.world.room(...c.pos());
  const law = breakLaw(c, 'attack-person', 'the peace');
  if (law.length) return say(a.name + ' steps back and calls for help.').concat(law);
  if (rm.settlement) return say(a.name + ' steps back and calls out, and faces turn your way. Not here, not among their own people.');
  return say(a.name + ' backs away from you, hands up. "Whatever you want, it isn\'t worth it."');
}

function useThing(c: GameContext, words: string[]): Line[] | null {
  const r = c.resolve(words, c.inventory().map((o) => ({ o, where: 'inv' as const })));
  if ('err' in r) return null;
  const o = r.list[0]!.o, K = c.world.kindDef(o.kind);
  const power = usePower(c, o);
  if (power) return power;
  if (!K.nourish?.heal || !o.tags.includes('medicine')) return say('You can\'t think how to use the ' + o.name + ' here.');
  if (!c.transfer(o.id, c.invKey, 'used')) return say('The ' + o.name + ' is gone.');
  const n = heal(c, K.nourish.heal + Math.floor(skillLevel(c.registry, c.player, 'healing') / 2));
  practise(c.registry, c.player, 'healing');
  // (round 34: medicine closes a wound, and so is never "little" while one is open)
  const shut = closeWound(c, 'cure');
  if (shut.length) return [{ t: 'text', s: 'You use the ' + o.name + '.' + (n ? ' You feel better.' : '') }, ...shut];
  return say('You use the ' + o.name + '. ' + (n ? 'You feel better.' : 'It does little; you are not badly hurt.'));
}

function useAbility(c: GameContext, i: Intent): Line[] {
  if (!v3(c)) return say('You can\'t do that yet.');
  const b = ensureLife(c);
  const text = i.text.toLowerCase().trim();
  const mine = abilitiesOf(c.registry, c.player);
  let A: AbilityDef | undefined, rest = '';
  for (const a of mine) for (const w of [a.word, ...a.words]) if (text === w || text.startsWith(w + ' ')) { if (!A || w.length > rest.length) { A = a; rest = text.slice(w.length).trim(); } }
  if (!A) {
    // version 5: `cast` and `invoke` are words of `use`, so a spell is tried before a thing
    const spell = c.version >= 5 ? powerHooks.cast?.(c, i) : null;
    if (spell) return spell;
    const thing = useThing(c, i.object);
    if (thing) return thing;
    return say((text ? 'You don\'t know how to ' + text + '. ' : '') + (mine.length ? 'What you know how to use: ' + list(mine.map((a) => a.word)) + '.' : 'You have no abilities yet. Train with someone whose trade can teach one.'));
  }
  const ready = c.player.cool?.[A.id] ?? 0;
  if (ready > c.player.turn) return say('You need a moment before you can ' + A.word + ' again.');
  const pool = A.cost.resource;
  if (b[pool] < A.cost.amount) return say('You haven\'t the ' + pool + ' for that just now.');
  const e = A.effect;
  const words = rest.split(/\s+/).filter((w) => w && !c.parser.filler.has(w) && w !== 'on' && w !== 'at');
  let k: Creature | null = null;
  if (e.damage) {
    k = findCreature(c, words);
    if (!k) return say('There is nothing here to ' + A.word + '.');
    const v = vowed(c, 'attack');
    if (v) return say('You swore a ' + v.word + '\'s vow: ' + v.text);
  }
  b[pool] -= A.cost.amount;
  (c.player.cool ??= {})[A.id] = c.player.turn + A.cooldown;
  const out: Line[] = [{ t: 'text', s: A.text }];
  // spells (focus) are what a realm's no-magic law forbids
  if (pool === 'focus') { recordDeed(c, 'use-magic', A.word); out.push(...breakLaw(c, 'use-magic', 'the law against spells')); }
  if (e.heal) { const shut = closeWound(c, 'cure'); const n = heal(c, e.heal + Math.floor((stats(c)[A.stat] ?? 2) / 2)); out.push({ t: 'text', s: n ? 'You feel better.' : 'You were not hurt.' }, ...shut); practise(c.registry, c.player, pool === 'focus' ? 'power' : 'healing'); }
  if (e.grants) { (c.player.buffs ??= {})[e.grants] = c.player.turn + (e.turns ?? 10); practise(c.registry, c.player, 'power'); }
  if (k && e.damage) out.push(...strike(c, k, e.damage, e.type ?? 'kinetic', A.stat, pool === 'focus' ? 'power' : e.ranged ? 'ranged' : 'melee', 'ability:' + A.id, 1));
  return out;
}

function flee(c: GameContext): Line[] {
  const ex = c.world.exits(...c.pos());
  let open = Object.keys(ex).filter((d) => ex[d]!.to && d !== 'u' && d !== 'd'), unlocked = open;
  // version 38: never run at a locked door (round 14 fled into one four times while bats bit), and away from a hazard
  // when there is another way
  if (c.version >= DIRE_V) {
    open = open.filter((d) => { let e = ex[d]; for (const h of moveHooks.exit) e = h(c, d, e) ?? e; return !!e?.to && !e.blocked; });
    unlocked = open;
    const safe = open.filter((d) => !c.calendar.hazardAt(...ex[d]!.to!));
    if (safe.length) open = safe;
  }
  // version 44: not into something worse, nor back where you just fled from, while another way is open
  if (c.version >= ROUTE_V) { const safe = open.filter((d) => !unsafe(c, ex[d]!.to! as [number, number, number])); if (safe.length) open = safe; }
  if (!open.length) return say('There is nowhere to run.');
  const angry = creaturesHere(c).filter((k) => c.store.prop(k.id, 'angry') === c.player.id || k.def.behaviour === 'predator');
  if (!creaturesHere(c).length) return say('There is nothing here to run from.');
  // version 44: run where nothing that fights waits, the way you came if that is clear, and rather into a hazard than
  // into something that fights (round 17 fled into a raider that would surely kill, and died)
  if (c.version >= STAND_V) { const clear = open.filter((d) => clearOf(c, ex[d]!.to!)), trail = c.player.trail ?? [], back = clear.find((d) => ex[d]!.to!.join(',') === trail[trail.length - 2]); if (back) open = [back]; else if (clear.length) open = clear; else { const safe = unlocked.filter((d) => clearOf(c, ex[d]!.to!, true)); if (safe.length) open = safe; } }
  const d = pick(c.world.streamFor('flee', c.player.id, 'turn:' + c.player.turn), open);
  const out: Line[] = [];
  const st = stats(c);
  for (const k of angry.slice(0, 2)) {
    // version 51 (#432): while it circles, or is left open, you back off without a blow
    if (c.version >= GROUND_V && calmFor(c, k)) { out.push({ t: 'dim', s: tellWord(c, 'fight.backoff', k) }); continue; }
    const r = check(c.world.S, c.player.id, 'flee:' + k.id, c.player.turn, st.reflex ?? 2, 4 + Math.floor(k.def.attack / 2));
    if (!r.ok) out.push(...creatureHits(c, k, 'as you turn to run'));
    if (c.diedNow()) return out;
  }
  if (c.player.ended) return out;
  return out.concat(c.move(d));
}

/** A creature attacks the player. */
export function creatureHits(c: GameContext, k: Creature, when = '', another = false): Line[] {
  const st = stats(c);
  // version 47: a blow that was shown coming is met by how the player answered it
  if (c.version >= TELL_V && !when && !countersAgainst(c, k.def).shy) { const r = answered(c, k, st.reflex ?? 2, another); if (r) return r; }
  // version 5: some things a creature will not come near
  const shy = countersAgainst(c, k.def).shy;
  if (shy) return [{ t: 'dim', s: shy.line.replace('{creature}', nameOf(k.def)) }];
  for (const h of hitHooks) { const r = h(c, k, when); if (r) return r; }
  const sw = creatureSwing(c.world.S, k.id, c.player.id, c.player.turn, k.def, st.reflex ?? 2, resistOf(c));
  if (!sw.hit) return [{ t: 'dim', s: (another ? 'Another ' : 'The ') + nameOf(k.def) + ' lunges' + (when ? ' ' + when : '') + ', but you twist away.' }];
  const dmg = sw.dmg;
  const out: Line[] = [{ t: 'text', s: (another ? k.def.lines.attack.replace(/^The /, 'Another ') : k.def.lines.attack) + (dmg <= 0 ? ' Your armour turns it.' : '') }];
  out.push(...hurt(c, dmg, 'to ' + an(k.def.word)));
  return out;
}

/** After each turn, creatures here act on their needs. */
function tick(c: GameContext): Line[] {
  if (!v3(c) || c.player.ended) return [];
  const here = creaturesHere(c);
  if (!here.length) { const b = c.player.body as unknown as { linger?: { at: string; n: number } }; if (b) b.linger = undefined; return []; }
  const b = ensureLife(c) as unknown as { linger?: { at: string; n: number }; spared?: { turn: number; ids: string[] } };
  if (b.spared?.turn !== c.player.turn) b.spared = { turn: c.player.turn, ids: [] };
  const spare = b.spared!;
  const linger = b.linger && b.linger.at === c.key() ? b.linger.n + 1 : 0;
  b.linger = { at: c.key(), n: linger };
  const out: Line[] = [];
  let attacks = 0;
  // version 42: just brought back from death, nothing falls on you unprovoked for a few turns
  const graced = c.version >= REVIVE_V && (c.player.grace ?? 0) > c.player.turn;
  const S = c.version >= SHOWN_V ? shownOf(c) : null, struck = new Set<string>([...(S?.fell ?? [])].filter(([, t]) => t >= c.player.turn - 1).map(([w]) => w));
  for (const k of here) {
    // version 42: a death ends the turn: the others in the room where you fell don't go on striking the one brought back
    if (c.player.ended || attacks >= 3 || c.diedNow()) break;
    const angry = c.store.prop(k.id, 'angry') === c.player.id;
    const beh = k.def.behaviour;
    let fights = false;
    if (unnoticed(c, k.id)) continue;
    if (graced && !(c.player.recent ?? []).slice(-1)[0]?.startsWith('attack')) continue;
    // (version 48: spared this turn on coming in badly hurt, by every pass of the tick this turn)
    if (c.version >= ARRIVE_V && spare.turn === c.player.turn && spare.ids.includes(k.id)) continue;
    // version 5: calmed by a spell, or shut down by a hacker, for a while
    if (c.version >= 5 && Math.max(Number(c.store.prop(k.id, 'off') ?? 0), Number(c.store.prop(k.id, 'calm') ?? 0)) > c.clock.now()) continue;
    if ((angry || angerHooks.some((h) => h(c, k))) && beh !== 'wary' && beh !== 'tame') fights = true;
    else if (beh === 'predator') fights = draw(c.world.S, 'notice', k.id, 'turn:' + c.player.turn) < (c.lightHere() === 'bright' ? 0.5 : 0.7);
    else if (beh === 'territorial') fights = linger >= 1;
    if (!fights) continue;
    attacks++;
    // version 38: a creature that falls on you unprovoked is fighting you, so getting away and the fight come first
    // (in-fight state on the one that attacked, nothing else: Nemesis rule 1)
    // version 48 (#171): and stays here for the fight, as one you struck does, so the flee or fight offered next turn has
    // something to answer (round 27: a boar fell on a player, roamed off on the hour, and "flee" was refused)
    if (c.version >= HOLD_V && !angry) engage(c, k);
    else if (c.version >= DIRE_V && !angry) c.record({ op: 'set', id: k.id, prop: 'angry', value: c.player.id });
    // version 39: one plain line says a fight has started, before the blow
    // version 44: one never shown is shown before it acts, and a second of a kind is "another"
    if (S && !S.ids.has(k.id) && c.lightHere() !== 'dark') { out.push({ t: 'npc', s: hereLine(c, k.def.lines.here) }); S.ids.add(k.id); }
    const another = !!S && struck.has(k.def.word);
    if (S) struck.add(k.def.word);
    if (c.version >= WILDS_V && !angry) { const s = c.world.phrases('fight.ambush')[0]; if (s) out.push({ t: 'text', s: s.replace('{it}', (another ? 'Another ' : 'The ') + nameOf(k.def)) }); }
    // version 48 (#144): badly hurt and just come into the room, the first blow waits a turn, so there is a chance to get
    // away or stand (round 18 and 27: a foe fell on a player at 3 of 25 the turn they stepped in, and killed them)
    if (c.version >= ARRIVE_V && !angry && linger === 0 && c.player.body && c.player.body.hp * 3 <= limits(c).hp) { spare.ids.push(k.id); continue; }
    out.push(...creatureHits(c, k, '', another));
  }
  // round 34 (danger with teeth): blows that leave you a third hurt or worse leave a wound (systems/survival.ts)
  if (attacks && c.version >= WOUND_V && !c.player.ended && !c.diedNow()) out.push(...woundTaken(c));
  return out;
}

/** Version 48 (#171): a creature that falls on you unprovoked is held here for the fight, as one you strike is. */
export const HOLD_V = 48;
/** Version 48 (#144): badly hurt, a creature that turns on you as you come in strikes from the next turn. */
export const ARRIVE_V = 48;

// version 49 (#143): a size-up said earlier in the turn is said again as it stands now (after the turn's blows)
resizeHooks.push((c, line) => {
  const ids = ['size.easy', 'size.fair', 'size.hard', 'size.deadly'];
  const opts = ids.flatMap((id) => c.registry.get<PhraseDef>('phrases', id)?.options ?? []);
  for (const k of c.creatures.creaturesAt(...c.pos(), c.clock.now())) {
    if (c.store.prop(k.id, 'dead')) continue;
    const it = 'The ' + k.def.word;
    if (!line.startsWith(it + ' ') || !opts.some((o) => line.startsWith(o.replace('{it}', it)))) continue;
    const live = { ...k, hp: (c.store.prop(k.id, 'hp') as number | undefined) ?? k.def.hp };
    const now = sizeUp(c, live);
    return now && now !== line ? now : null;
  }
  return null;
});

/** From version 26, each kind of creature in view gets a line on how a fight with it would go. */
export const SIZE_V = 26;

/** The chance the player as they are now would win a fight with this kind of creature (null for a tame one or no body).
 * The same duel arithmetic every fight uses; it reads only the player and the creature's kind, never its past. */
export function odds(c: GameContext, k: Creature): number | null {
  const b = c.player.body;
  if (!b || k.def.behaviour === 'tame') return null;
  const st = stats(c), wpn = weaponFor(c, false)!;
  const f: Fighter = { body: st.body ?? 2, reflex: st.reflex ?? 2, hp: b.hp, melee: skillLevel(c.registry, c.player, 'melee'), weapon: wpn.w, armour: resistOf(c) };
  // round 36: something that would fall on you, not at you yet, strikes first as you come in ("comes at you!"), so the
  // odds are of the fight after that blow (a cave spider was "no match for you" at 9 of 25, and killed in three turns)
  if (c.version >= FIRST_BLOW_V && HOSTILE.has(k.def.behaviour) && c.store.prop(k.id, 'angry') !== c.player.id) f.hp = Math.max(1, f.hp - blowLikely(c, k));
  // version 40: what is left of the creature's health, not a fresh one of its kind (round 15: a wolf nearly dead was
  // "too much for you" the turn after "you should win", and the player fled a fight that was won)
  const live = (o: Creature) => (c.version >= FLOW_V ? { ...o.def, hp: Math.max(1, o.hp ?? o.def.hp) } : o.def);
  const one = () => winRate(c.world.S, f, live(k), 40);
  // version 37: the others of its kind and other hostile things in the same room fight too, so the odds are of beating
  // them all (round 12: three rogue drones were sized up as easy prey, one at a time, and the third one killed)
  if (c.version < PACK_V || !HOSTILE.has(k.def.behaviour) || !k.at) return one();
  const [x, y, z] = k.at.split(',').map(Number) as [number, number, number];
  const rest = c.creatures.creaturesAt(x, y, z, c.clock.now()).filter((o) => o.id !== k.id && HOSTILE.has(o.def.behaviour) && !c.store.prop(o.id, 'dead')).slice(0, 4);
  // version 44: all of them at once, as a fight goes, every one still standing striking each round (round 17: a room of
  // drones each "no match for you", weighed one after another from full health, killed in a turn)
  if (c.version >= STAND_V) return groupRate(c.world.S, f, [live(k), ...rest.map(live)], 40);
  return rest.reduce((w, o) => w * winRate(c.world.S, f, live(o), 40), one());
}
/** Round 36 (generator v51): the odds of something not yet at you count the blow it strikes first as you come in; a
 * strike back after a dodge waits while a big move shown would land hard enough to leave you badly hurt. */
export const FIRST_BLOW_V = 51;
/** The most one blow of this creature could do to the player as they stand (half again when it is a big move that lands
 * full). The same arithmetic as `creatureSwing`, at its best roll. */
export function blowMax(c: GameContext, k: Creature, full: boolean): number {
  const raw = 2 + Math.floor((k.def.attack * 3) / 4), d = afterResist(raw, k.def.damage, resistOf(c));
  return full ? Math.ceil(d * 1.5) : d;
}
/** The blow a creature would likely strike first, rounded: its chance of each amount, weighed (`blowOdds`). */
export function blowLikely(c: GameContext, k: Creature): number {
  const st = stats(c);
  return Math.round(blowOdds(k.def, st.reflex ?? 2, resistOf(c)).reduce((s, p, d) => s + p * d, 0));
}
/** Version 40: badly hurt, a fight is kept at only while it would likely still be won. */
export const HOLD_ON = 0.75;
/** Version 37: a fight is weighed against everything hostile in the room, not one creature of it. */
export const PACK_V = 37;

/** How a fight with this creature would likely go for the player as they are now: the same duel arithmetic every
 * fight uses (engine/power.ts), run a few times. It reads only the player and the creature's kind, never its past. */
/** Version 32: easy, wary prey is said to be quick to run; its 'here' line keeps no trees where there are none. */
export const QUICK_V = 32;

/** Toward a 10, second plan, item 4: the same size-up of a kind of creature not at you is said once in SIZE_AGAIN turns
 * ("The wild boar looks easy prey for you", 409 times in a 5,000-turn run). Notes what it says on the player. */
export const SIZE_QUIET_V = 51, SIZE_AGAIN = 150;
function sizeSaidLately(c: GameContext, k: Creature, line: string): boolean {
  if (c.version < SIZE_QUIET_V || c.store.prop(k.id, 'angry') === c.player.id || (c as { looking?: boolean }).looking) return false;
  const m = ((c.player as { sizeSaid?: Record<string, [string, number]> }).sizeSaid ??= {}), t = c.player.turn ?? 0, was = m[k.def.id];
  if (was && was[0] === line && t - was[1] < SIZE_AGAIN) return true;
  m[k.def.id] = [line, t];
  return false;
}
export function sizeUp(c: GameContext, k: Creature): string | null {
  const w = odds(c, k);
  if (w === null) return null;
  const ph = c.registry.get<PhraseDef>('phrases', w >= 0.9 ? 'size.easy' : w >= 0.6 ? 'size.fair' : w >= 0.3 ? 'size.hard' : 'size.deadly');
  if (!ph) return null;
  const line = pick(c.world.streamFor('size', k.def.id, 'line'), ph.options).replace('{it}', 'The ' + k.def.word);
  // version 32: easy prey that always runs is not easy to catch, so the line says what would do
  if (c.version >= QUICK_V && k.def.behaviour === 'wary' && w >= 0.9) {
    const q = c.registry.get<PhraseDef>('phrases', 'hunt.quick')?.options[0];
    if (q) return q.replace(/\{It\}/g, 'The ' + k.def.word).replace(/\{it\}/g, 'it');
  }
  // round 34: with no weapon in hand, the size-up says so (the odds above are already of bare hands)
  const bare = c.version >= BARE_V && !weaponFor(c, false)!.o && k.def.behaviour !== 'wary' ? ' ' + (c.world.phrases('size.bare')[0] ?? '') : '';
  return line + (k.def.behaviour === 'wary' ? ' ' + (c.registry.get<PhraseDef>('phrases', 'size.wary')?.options[0] ?? '') : '') + bare;
}
/** Round 34 (generator v51), danger with teeth: a size-up says when you have no weapon in hand. */
export const BARE_V = 51;

// version 33: a creature that would stand and fight, and that the player would likely beat, is a next move, said with
// how it would go (never wary prey, which runs, and never a tame one; never another player: those are not creatures)
// version 33: something is fighting you and you are losing, or badly hurt: the offer is to get away
dangerHooks.push((c) => {
  if (c.version < NEXT_V || !c.player.body) return null;
  const hurt = c.player.body.hp * 3 <= limits(c).hp;
  for (const k of creaturesHere(c)) {
    // only something at you now: a predator that hasn't turned on you yet is weighed by the offer to fight, not fled
    const at = c.store.prop(k.id, 'angry') === c.player.id;
    if (!at && !(hurt && k.def.behaviour === 'predator')) continue;
    const w = odds(c, k);
    // version 40: badly hurt but still likely to win, the fight goes on (fleeing a fight nearly won only lets it heal
    // and follow); a fight that has turned says so
    const losing = c.version >= FLOW_V ? (w !== null && (w < 0.45 || (hurt && w < HOLD_ON))) || (w === null && hurt) : hurt || (w !== null && w < (c.version >= EVEN_V ? 0.45 : 0.6));
    // version 44: when turning to run would more likely kill than fighting on (it is nearly beaten, or a free blow
    // would finish you), the tap is to fight on, and says why (round 17: most deaths came on a flee the game offered)
    if (losing && c.version >= STAND_V && at && w !== null && fleeRisk(c) > 1 - w) return { cmd: 'attack ' + k.def.word, keep: true, note: c.world.phrases('fight.stand')[0] ?? 'running would give it a free blow' };
    if (losing) {
      const turned = c.version >= FLOW_V && at && (c.player.recent ?? []).slice(-1)[0]?.startsWith('attack');
      const ph = turned ? c.world.phrases('fight.turned')[0] : undefined;
      return { cmd: 'flee', keep: true, say: ph ? ph.replace('{it}', 'The ' + nameOf(k.def)) : 'The ' + nameOf(k.def) + ' is too much for you as you are. You could try: flee.' };
    }
    // a fight you can win, still going: the tap is to keep at it, not to look at the flowers
    // version 47: answering what it is about to do
    const ans = at && w !== null ? answerFor(c, k) : null;
    // (the risk said first, then what it is about to do)
    if (ans) return { cmd: ans.cmd, keep: true, note: (c.version >= STAND_V && hurt ? hurtNote(c, k) : oddsNote(c, w!)) + '; ' + ans.note };
    if (at && w !== null) return { cmd: 'attack ' + k.def.word, keep: true, note: c.version >= STAND_V && hurt ? hurtNote(c, k) : oddsNote(c, w) };
  }
  return null;
});

/** Version 50 (#348): having stepped in to face what a journey stopped for, the fight is the offer (round 29 tapped "go east
 * to face it", met the clockwork hound, and was offered the way on past it). */
export const FACE_V = 50;
dangerHooks.push((c) => {
  const j = c.player.journey;
  if (c.version < FACE_V || !c.player.body || !j || j.avoid !== c.key() || (c.player.turn ?? 0) - j.turn > 2 || !/^go /.test((c.player.recent ?? []).slice(-1)[0] ?? '')) return null;
  if (c.player.body.hp * 3 <= limits(c).hp) return null;
  for (const k of creaturesHere(c)) {
    if (k.def.behaviour !== 'predator' && k.def.behaviour !== 'territorial') continue;
    const w = odds(c, k);
    if (w === null || w < 0.3) continue;
    const cmd = 'attack ' + k.def.word;
    return { cmd, keep: true, note: oddsNote(c, w), say: (c.world.phrases('walk.faced')[0] ?? 'You could try: {cmd}.').replace('{it}', 'the ' + nameOf(k.def)).replace('{cmd}', cmd + ' (' + oddsNote(c, w) + ')') };
  }
  return null;
});

// version 38: something here that would turn on you and likely win, not at you yet: the offer is to step back out the
// way you came (round 14 stopped to pick up a pinecone beside a boar, and a key beside a goblin, and was hurt each time)
dangerHooks.push((c) => {
  if (c.version < DIRE_V || !c.player.body || c.pos()[2] < 0 && c.lightHere() === 'dark') return null;
  const k = creaturesHere(c).find((k) => (k.def.behaviour === 'predator' || k.def.behaviour === 'territorial') && c.store.prop(k.id, 'angry') !== c.player.id && (odds(c, k) ?? 1) < 0.45);
  if (!k) return null;
  const ex = c.world.exits(...c.pos()), trail = c.player.trail ?? [], back = trail[trail.length - 2];
  const safe = (d: string) => { const to = ex[d]?.to; if (!to || ex[d]!.blocked || c.calendar.hazardAt(...to)) return false;
    return !c.creatures.creaturesAt(to[0], to[1], to[2], c.clock.now()).some((o) => HOSTILE.has(o.def.behaviour) && !c.store.prop(o.id, 'dead')); };
  const dirs = Object.keys(ex).filter(safe);
  const d = dirs.find((d) => ex[d]!.to!.join(',') === back) ?? dirs[0];
  if (!d) return null;
  const dname = c.registry.require<{ id: string; name: string }>('directions', d).name, cmd = 'go ' + dname;
  return { cmd, keep: true, soon: c.player.body.hp * 2, say: (c.world.phrases('fight.stepback')[0] ?? 'You could try: {cmd}.').replace('{it}', 'The ' + nameOf(k.def)).replace('{cmd}', cmd) };
});

// version 36: a room with a creature in it that would turn on you and likely kill you is no place to step into
perilHooks.push((c, to) => {
  if (c.version < PERIL_V || !c.player.body) return false;
  return c.creatures.creaturesAt(to[0], to[1], to[2], c.clock.now()).some((k) => (k.def.behaviour === 'predator' || k.def.behaviour === 'territorial') && (odds(c, k) ?? 1) < 0.3);
});

// version 44: the worst odds of a fight a room would bring, for the offers' safety check (engine/next.ts unsafe)
riskHooks.push((c, to) => {
  if (!c.player.body) return null;
  let worst: number | null = null;
  for (const k of c.creatures.creaturesAt(to[0], to[1], to[2], c.clock.now())) {
    if (k.def.behaviour !== 'predator' && k.def.behaviour !== 'territorial') continue;
    const w = odds(c, k) ?? 1;
    if (worst === null || w < worst) worst = w;
  }
  return worst;
});

nextHooks.push((c) => {
  if (c.version < NEXT_V || c.lightHere() === 'dark') return null;
  for (const k of creaturesHere(c)) {
    if (k.def.behaviour === 'tame' || k.def.behaviour === 'curious') continue;
    const w = odds(c, k);
    // game that runs from you is a hunt, offered only when it is surely yours (food, and a hide to sell)
    if (k.def.behaviour === 'wary') { if (c.version >= TIDY_V && c.player.body && c.player.body.hp * 3 <= limits(c).hp) continue; if (w !== null && w >= (c.version >= EVEN_V ? 0.7 : 0.9)) return { cmd: 'attack ' + k.def.word, note: (w >= 0.9 ? 'you should win' : 'a fair match') + ', if it doesn\'t run' }; continue; }
    // a creature a trouble you took on is about (a cull, someone taken, a thing to recover) is worth a harder fight, said plainly
    const held = (c.player.quests ?? []).some((q) => q.state === 'open' && !q.following && q.creature === k.def.id);
    // too hard even for a trouble taken on: leave it be for a while, rather than be led back to it again and again
    if (held && w !== null && w < 0.3) c.player.parked = [c.key(), c.player.turn];
    // version 41: badly hurt, no new fight is picked (round 16 offered "you should win" at 2 health of 25, and died)
    if (c.version >= TIDY_V && c.player.body && c.player.body.hp * 3 <= limits(c).hp) continue;
    // version 34: a fight about even is offered too (Joseph: "suggest if not worse than 50/50"), and says so
    if (w === null || w < (held ? 0.3 : c.version >= EVEN_V ? 0.5 : 0.6)) continue;
    return { cmd: 'attack ' + k.def.word, keep: held, note: oddsNote(c, w) };
  }
  return null;
});

/** Version 44: fights weighed against everything in the room at once and the health you have now; badly hurt, a fight
 * is never said to be sure; a flight goes where nothing that fights waits; fighting on is offered over fleeing when
 * the free blow of turning to run is the greater risk. */
export const STAND_V = 44;
/** Version 44 (round 17, #93): fight text names who is fighting. A creature that strikes without having been shown is
 * shown first; a second of the same kind (or one after its fellow fell this turn) is "another"; machines and spirits
 * don't bleed. In memory only (per game): the creatures shown in this room, and the kinds that fell this command. */
export const SHOWN_V = 44;
const shown = new WeakMap<object, { at: string; ids: Set<string>; fell: Map<string, number> }>();
function shownOf(c: GameContext) {
  let s = shown.get(c.player);
  if (!s || s.at !== c.key()) shown.set(c.player, (s = { at: c.key(), ids: new Set(), fell: new Map() }));
  return s;
}
const bloodless = (d: CreatureDef) => (d.tags ?? []).find((t) => t === 'machine' || t === 'spirit');
/** Version 44: nothing that fights (and no hazard, and nothing the game warns would kill) in this room. */
function clearOf(c: GameContext, to: [number, number, number], hazards = false): boolean {
  if (!hazards && c.calendar.hazardAt(...to)) return false;
  // version 50 (#297): nor a room the game warned of a trap in (round 28 fled into one it had just named)
  if (c.version >= SAFEST_V && c.player.signs?.[to.join(',')]) return false;
  if (c.creatures.creaturesAt(to[0], to[1], to[2], c.clock.now()).some((o) => HOSTILE.has(o.def.behaviour) && !c.store.prop(o.id, 'dead'))) return false;
  return !perilHooks.some((h) => h(c, to));
}
/** Version 44: the chance that turning to run now kills you: each of the (at most two) at you may get a free blow, as
 * `flee` rolls it; every roll is counted. With nowhere to run but to something that fights, the run is no escape:
 * counted as sure. */
export function fleeRisk(c: GameContext): number {
  const hp = c.player.body?.hp ?? 0, st = stats(c), reflex = st.reflex ?? 2, armour = resistOf(c);
  const ex = c.world.exits(...c.pos());
  // (a hazard hurts over time, not in one blow: ground to run to, if nothing waits there)
  if (!Object.values(ex).some((e) => e.to && !e.blocked && clearOf(c, e.to, true))) return 1;
  let dist = [1];
  for (const k of creaturesHere(c).filter((k) => c.store.prop(k.id, 'angry') === c.player.id || k.def.behaviour === 'predator').slice(0, 2)) {
    const fail = Math.min(10, Math.max(0, 4 + Math.floor(k.def.attack / 2) - reflex - 1)) / 10;
    const blow = blowOdds(k.def, reflex, armour), per = blow.map((p, d) => (d === 0 ? 1 - fail + fail * p : fail * p));
    const next: number[] = [];
    for (let a = 0; a < dist.length; a++) for (let b = 0; b < per.length; b++) next[a + b] = (next[a + b] ?? 0) + dist[a]! * per[b]!;
    dist = next.map((p) => p ?? 0);
  }
  return dist.reduce((sum, p, d) => (d >= hp ? sum + p : sum), 0);
}
/** Version 44: what is said with the offer to fight on, badly hurt: never that you should win. */
function hurtNote(c: GameContext, k: Creature): string {
  const near = (k.hp ?? k.def.hp) * 3 <= k.def.hp;
  return c.world.phrases(near ? 'fight.hurt.near' : 'fight.hurt.risk')[0] ?? (near ? 'it is nearly beaten, but so are you' : 'a risk, badly hurt as you are');
}

/** Version 34: fights about even are offered as taps too, and the player flees only when the odds are worse than that. */
export const EVEN_V = 34;

/** The risk said with an offer to fight, from the odds. */
export function oddsNote(c: GameContext, w: number): string {
  if (w >= 0.9) return 'you should win';
  if (w >= 0.6) return 'a fair match, it could hurt you';
  if (c.version >= EVEN_V && w >= 0.45) return c.world.phrases('fight.even')[0] ?? 'about even, it could go either way';
  return 'a hard fight, it could kill you';
}

/** Version 32: "watches you from between the trees" out on open ground loses the trees. */
function hereLine(c: GameContext, s: string): string {
  if (c.version < QUICK_V) return s;
  const rm = c.world.room(...c.pos());
  if (c.world.biomeDef(rm.biome).tags?.includes('trees')) return s;
  return s.replace(/,? (?:from )?(?:between|among|under|through|in) the (?:trees|branches|undergrowth|leaves)/i, '');
}

/** Creatures here, after the room's description. */
function present(c: GameContext): Line[] {
  const here = creaturesHere(c);
  const out: Line[] = [];
  if (here.length) {
    if (c.lightHere() === 'dark') out.push({ t: 'npc', s: 'Something moves in the dark, close by.' });
    else {
      const byDef = new Map<string, Creature[]>();
      for (const k of here) byDef.set(k.def.id, [...(byDef.get(k.def.id) ?? []), k]);
      if (c.version >= SHOWN_V) { const S = shownOf(c); for (const k of here) S.ids.add(k.id); }
      for (const ks of byDef.values()) {
        // (version 44, issue #116: "3 glow roaches", not "3 glow roachs")
        out.push({ t: 'npc', s: hereLine(c, ks[0]!.def.lines.here) + (ks.length > 1 ? ' There are ' + ks.length + ' ' + (c.version >= GRAMMAR_V ? ks[0]!.def.plural ?? wordsOf(ks[0]!.def.word) : plural(ks[0]!.def)) + '.' : '') });
        // version 26: the player can tell at a glance whether a fight is one they could win
        const size = c.version >= SIZE_V ? sizeUp(c, ks[0]!) : null;
        if (size && !sizeSaidLately(c, ks[0]!, size)) out.push({ t: 'dim', s: size });
      }
    }
  }
  const d = v3(c) ? c.creatures.dangerAt(...c.pos()) : 0;
  if (d >= 3) {
    const ph = c.registry.get<PhraseDef>('phrases', 'danger.' + Math.min(5, d));
    if (ph) out.push({ t: 'dim', s: pick(c.world.streamFor('danger', c.key(), 'line'), ph.options) });
  }
  return out;
}

/** Version 47 (#224): fights as small puzzles. Each round a creature in a fight with the player shows its next move, read
 * from its kind alone (Nemesis rule 1: nothing about its past): a spring, charge or shot (BIG: dodge it and it is left
 * open, brace and it is halved, stand in it and it lands half again), circling (no blow, and it is open to a strike) or a
 * quick snap (brace halves it). The draw is pure (the `tell` stream, by creature and turn); what was shown is kept on
 * the player (`told`), with the answer they readied (`stance`) and a creature left open (`opening`). */
export const TELL_V = 47, OPEN_BONUS = 2;
type Move = 'spring' | 'charge' | 'aim' | 'circle' | 'snap';
const BIG = new Set<Move>(['spring', 'charge', 'aim']);
/** Version 51 (#432, from #224): richer fights. The ground: a dodge where there is cover (a tree, a boulder, a doorway, a
 * wall) leaves the creature wider open (COVER_BONUS more on the next strike). An item: something small thrown at the
 * creature at you as it gathers for a big move spoils the move as a dodge would, and lands in the room. Backing off:
 * while it circles, or is left open, getting clear (`back off`, or flee) costs no free blow. All of it is the player's
 * own in-fight state (`cover`, `stance`); nothing about the creature changes (Nemesis rule 1). */
export const GROUND_V = 51, COVER_BONUS = 1;
type Covered = { cover?: [string, number] };
const COVER: Record<string, string> = { woods: 'tree', forest: 'tree', canopy: 'tree', hills: 'boulder', crags: 'boulder', peak: 'boulder', scrub: 'thorn', cave: 'pillar', grotto: 'pillar', mine: 'pillar', crypt: 'pillar', tomb: 'pillar', barrow: 'pillar', vault: 'pillar', sewer: 'pillar', foundry: 'machine', derelict: 'machine', bunker: 'machine', undercity: 'wall' };
/** The cover to hand here, in words ("the trunk of a tree"), if any. */
export function coverHere(c: GameContext): string | null {
  const [x, y, z] = c.pos(), rm = c.world.room(x, y, z);
  const k = rm.settlement ? 'doorway' : rm.site && ['tower', 'cabin', 'shrine'].includes(rm.site.id) ? 'wall' : COVER[rm.biome];
  return k ? c.world.phrases('cover.' + k)[0] ?? null : null;
}
/** Whether the creature at you lets you back off now: it is about to circle, or is left open. */
function calmFor(c: GameContext, k: Creature): boolean {
  const o = c.player.opening;
  return (told(c, k, c.player.turn + 1) && moveOf(c, k, c.player.turn + 1) === 'circle') || (!!o && o[0] === k.id && o[1] >= c.player.turn - 1);
}
/** Version 51: throw something carried at the creature at you (`throw <thing> at <creature>`, for what isn't a brew made
 * for throwing). Null when nothing here is fighting you. */
export function throwAt(c: GameContext, o: Thing): Line[] | null {
  if (c.version < GROUND_V) return null;
  const k = foeAtYou(c);
  if (!k) return null;
  const eq = c.player.equipped;
  if (eq?.wield === o.id || eq?.worn?.includes(o.id) || o.tags.includes('large')) return say(c.world.phrases('throw.not')[0] ?? 'That is no thing to throw.');
  if (!c.transfer(o.id, c.invKey, c.key())) return say('The ' + o.name + ' is gone.');
  c.player.stance = ['throw', c.player.turn];
  return say(tellWord(c, 'throw.at', k).replace('{thing}', o.name.replace(/^(?:an?|the) /, '')));
}
/** The move a creature makes on a turn of a fight: from its kind and a pure draw. */
export function moveOf(c: GameContext, k: Creature, turn: number): Move {
  const big: Move = (k.def.tags ?? []).includes('machine') ? 'aim' : k.def.behaviour === 'territorial' ? 'charge' : 'spring';
  const r = draw(c.world.S, 'tell', k.id, 'turn:' + turn);
  return r < 0.35 ? big : r < 0.65 ? 'circle' : 'snap';
}
const told = (c: GameContext, k: Creature, turn: number) => !!c.player.told && c.player.told[0] === k.id && c.player.told[1] === turn;
const tellWord = (c: GameContext, id: string, k: Creature) => (c.world.phrases(id)[0] ?? '').replace('{it}', 'The ' + nameOf(k.def)).replace('{the}', 'the ' + nameOf(k.def));
function answered(c: GameContext, k: Creature, reflex: number, another: boolean): Line[] | null {
  const turn = c.player.turn;
  if (!told(c, k, turn)) return null;
  const m = moveOf(c, k, turn), st = c.player.stance, did = st && st[1] === turn - 1 ? st[0] : '';
  if (m === 'circle') return [{ t: 'dim', s: tellWord(c, 'answer.circled', k) }];
  if (BIG.has(m) && did === 'dodge') {
    c.player.opening = [k.id, turn];
    // version 51 (#432): with cover to hand, it meets that instead, and is left wider open
    const cv = c.version >= GROUND_V ? coverHere(c) : null;
    if (cv) { (c.player as Covered).cover = [k.id, turn]; return [{ t: 'text', s: tellWord(c, 'answer.cover', k).replace('{cover}', cv) }]; }
    return [{ t: 'text', s: tellWord(c, 'answer.dodged', k) }];
  }
  // version 51 (#432): something thrown as it gathered itself spoils the move, as a dodge would
  if (BIG.has(m) && did === 'throw') { c.player.opening = [k.id, turn]; return [{ t: 'text', s: tellWord(c, 'answer.thrown', k) }]; }
  const sw = creatureSwing(c.world.S, k.id, c.player.id, turn, k.def, reflex, resistOf(c));
  if (!sw.hit) return [{ t: 'dim', s: (another ? 'Another ' : 'The ') + nameOf(k.def) + ' lunges, but you twist away.' }];
  let dmg = sw.dmg, how = '';
  if (did === 'brace') { dmg = Math.floor(dmg / 2); how = tellWord(c, 'answer.braced', k); }
  else if (BIG.has(m)) { dmg = Math.ceil(dmg * 1.5); how = tellWord(c, 'answer.full', k); }
  const out: Line[] = [{ t: 'text', s: (another ? k.def.lines.attack.replace(/^The /, 'Another ') : k.def.lines.attack) + (how ? ' ' + how : '') + (dmg <= 0 ? ' Your armour turns it.' : '') }];
  return [...out, ...hurt(c, dmg, 'to ' + an(k.def.word))];
}
/** The one creature in a fight with the player here, if any (the first that is at them and alive). */
function foeAtYou(c: GameContext): Creature | undefined {
  return creaturesHere(c).find((k) => c.store.prop(k.id, 'angry') === c.player.id && !c.store.prop(k.id, 'dead'));
}
// a strike at one circling (shown last turn) or left open by a dodge lands easier
swingHooks.push((c, k) => {
  if (c.version < TELL_V) return { bonus: 0, lines: [] };
  const o = c.player.opening, open = !!o && o[0] === k.id && o[1] >= c.player.turn - 1;
  const circling = told(c, k, c.player.turn + 1) && moveOf(c, k, c.player.turn + 1) === 'circle';
  if (o && open) delete c.player.opening;
  const cv = (c.player as Covered).cover, wide = open && !!cv && cv[0] === k.id && cv[1] >= c.player.turn - 1;
  if (cv) delete (c.player as Covered).cover;
  return open || circling ? { bonus: OPEN_BONUS + (wide ? COVER_BONUS : 0), lines: [{ t: 'dim', s: c.world.phrases('answer.open')[0] ?? 'You catch it open.' }] } : { bonus: 0, lines: [] };
});
/** Version 47: shows what the creature at the player will do next, after the turn's blows. */
function tellNext(c: GameContext): Line[] {
  if (c.version < TELL_V || c.player.ended || c.diedNow() || c.lightHere() === 'dark') return [];
  const k = foeAtYou(c);
  if (!k) return [];
  const next = c.player.turn + 1;
  c.player.told = [k.id, next];
  return [{ t: 'text', s: tellWord(c, 'tell.' + moveOf(c, k, next), k) }];
}
/** Version 47: the offer in a fight that is going your way answers what was shown. */
export const STRIKE_BACK_V = 51;
export function answerFor(c: GameContext, k: Creature): { cmd: string; note: string } | null {
  if (c.version < TELL_V || !told(c, k, c.player.turn + 1)) return null;
  const m = moveOf(c, k, c.player.turn + 1);
  // version 51: one answer readied, the next turn is a blow struck (dodging or bracing turn after turn only wears you down)
  // (but after a brace, a big move shown is still dodged: round 30 struck back into an aimed bite and died of it)
  // (round 36: and not after a dodge either, when a big move shown would land hard enough to leave you a third hurt or
  // worse: a bog lurker and a cave spider were struck back at, open, as they sprang, and each landed full and killed)
  const hard = BIG.has(m) && c.version >= FIRST_BLOW_V && !!c.player.body && (c.player.body.hp - blowMax(c, k, true)) * 3 <= limits(c).hp;
  if (c.version >= STRIKE_BACK_V && !hard) { const l = lastVerb(c); if (l === 'dodge' || (l === 'brace' && !BIG.has(m))) return { cmd: 'attack ' + k.def.word, note: c.world.phrases(l === 'dodge' ? 'note.open' : 'note.back')[0] ?? 'strike back while you can' }; }
  const cv = c.version >= GROUND_V ? coverHere(c) : null;
  if (BIG.has(m)) return { cmd: 'dodge', note: (c.world.phrases(cv ? 'note.cover' : 'note.dodge')[0] ?? 'it is about to {move}').replace('{move}', m).replace('{cover}', cv ?? '') };
  // version 51 (#432): badly hurt, while it circles, you can get clear without a blow
  if (m === 'circle' && c.version >= GROUND_V && c.player.body && c.player.body.hp * 3 <= limits(c).hp) return { cmd: 'back off', note: c.world.phrases('note.backoff')[0] ?? 'it is circling: you can get clear without a blow' };
  if (m === 'circle') return { cmd: 'attack ' + k.def.word, note: c.world.phrases('note.open')[0] ?? 'it has left itself open' };
  if (c.player.body && c.player.body.hp * 3 <= limits(c).hp) return { cmd: 'brace', note: c.world.phrases('note.brace')[0] ?? 'it is coming in close' };
  return null;
}
function ready(c: GameContext, how: 'dodge' | 'brace'): Line[] {
  if (!foeAtYou(c)) return say(c.world.phrases('nothing.near')[0] ?? 'Nothing here is fighting you.');
  c.player.stance = [how, c.player.turn];
  return say(c.world.phrases(how + '.ready')[0] ?? 'You get ready.');
}

export const combatSystem: System = {
  id: 'combat',
  description: 'Melee and ranged fighting, abilities with costs, and creatures that hunt, warn, flee or bargain (stage 3).',
  actions: {
    attack: (c, i) => attack(c, i, false),
    shoot: (c, i) => attack(c, i, true),
    use: (c, i) => useAbility(c, i),
    flee: (c) => flee(c),
    dodge: (c) => ready(c, 'dodge'),
    backoff: (c) => (foeAtYou(c) ? flee(c) : say(c.world.phrases('nothing.near')[0] ?? 'Nothing here is fighting you.')),
    brace: (c) => ready(c, 'brace'),
  },
  tick: (c) => { const out = tick(c); return [...out, ...tellNext(c)]; },
  present,
};

export { limits };
