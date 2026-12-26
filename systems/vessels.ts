/**
 * Vehicle and ship combat (stage 6, version 6 games).
 *
 * A vehicle (a transport that isn't a living mount) has parts (packs/hulls): a
 * hull that keeps it whole, something that moves it (sails, an engine, a weave)
 * and sometimes guns. Damage to a part is a `hull` set on the vehicle, one
 * number per part, so it lasts until mended. A broken hull or a broken mover
 * keeps the vehicle from crossing or travelling (`fitHooks` in transport.ts);
 * broken guns can't fire.
 *
 * Out of town in version 6 regions, a vehicle on the move may meet raiders of
 * its own kind (packs/raiders: pirates on water, raiders on land, in the air,
 * in the void), drawn fresh on the player's own stream each time. A raid is a
 * short fight: `fire` the guns, or move on and take one parting shot. The
 * raider is in-fight state on the player (its damage), and a raider beaten
 * leaves salvage once (`faucet:salvage`). Nothing about a raid touches any other
 * hostile, and no raider remembers anyone (the actor rules in CLAUDE.md).
 *
 * `repair` mends one part a time with a piece of the right stuff, which goes
 * into the vehicle (systems/building.ts repairHooks).
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { moveHooks } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Entry } from '../engine/packs.js';
import type { Thing } from '../engine/world.js';
import type { Art4 } from '../engine/art/scene.js';
import { draw, stream, int } from '../engine/streams.js';
import { recordDeed } from '../engine/rumours.js';
import { localCurrency, money, pay, playerAccount } from '../engine/economy.js';
import { list } from '../engine/text.js';
import { riding, fitHooks, type TransportDef } from './transport.js';
import { repairHooks } from './building.js';
import { TIDY_V } from '../engine/next.js';

export const VESSELS_V = 6;
/** How much one piece of the right stuff mends. */
export const MEND = 4;

export interface HullPart { id: string; word: string; hp: number; mend: string[]; moves?: boolean; damage?: number }
export interface HullDef extends Entry { parts: HullPart[] }
export interface RaiderDef extends Entry { word: string; ability: string; hp: number; damage: number; chance: number; salvage: number; arrive: string }
export interface Raid { raider: string; hurt: number; n: number }

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const on = (c: GameContext) => c.version >= VESSELS_V;

export const hullOf = (c: GameContext, o: Thing) => c.registry.get<HullDef>('hulls', o.kind) ?? null;
/** Damage to each part of a vehicle. */
export function damageOf(c: GameContext, o: Thing): Record<string, number> { return (c.store.prop(o.id, 'hull') as Record<string, number> | undefined) ?? {}; }
const left = (c: GameContext, o: Thing, P: HullPart) => Math.max(0, P.hp - (damageOf(c, o)[P.id] ?? 0));
const broken = (c: GameContext, o: Thing, P: HullPart) => left(c, o, P) <= 0;

/** The vehicle being ridden, with its hull, if it is a vehicle (not a living mount). */
function vessel(c: GameContext): { o: Thing; T: TransportDef; H: HullDef } | null {
  const r = riding(c);
  if (!r || r.o.tags.includes('mount')) return null;
  const H = hullOf(c, r.o);
  return H ? { ...r, H } : null;
}

function harm(c: GameContext, o: Thing, part: string, n: number): void {
  const d = { ...damageOf(c, o) };
  d[part] = (d[part] ?? 0) + n;
  c.record({ op: 'set', id: o.id, prop: 'hull', value: d });
}

/** The raider kinds that hunt what this vehicle does. */
function raidersFor(c: GameContext, T: TransportDef): RaiderDef[] {
  return c.registry.all<RaiderDef>('raiders').filter((R) => T.ability.includes(R.ability as TransportDef['ability'][number]));
}

/** After a move on a vehicle: maybe raiders, or a parting shot from the ones left behind. */
function afterMove(c: GameContext, from: [number, number, number]): Line[] {
  const out: Line[] = [];
  const p = c.player as typeof c.player & { raid?: Raid };
  const v = vessel(c);
  if (p.raid) {
    const R = c.registry.get<RaiderDef>('raiders', p.raid.raider);
    delete p.raid;
    if (R && v) out.push(...strike(c, v, R, 'parting'));
    if (R) out.push({ t: 'dim', s: 'You leave the ' + R.word + ' behind.' });
    return out;
  }
  const [x, y, z] = c.pos();
  if (!v || z !== 0 || c.world.room(x, y, z).settlement || c.world.regionOf(x, y).v < VESSELS_V) return out;
  if (from[0] === x && from[1] === y) return out;
  // version 41: a boat dragged over land meets no pirates; only a crossing of the water does
  if (c.version >= TIDY_V && !v.T.ability.some((a) => a !== 'water') && Math.abs(x - from[0]) + Math.abs(y - from[1]) <= 1) return out;
  const kinds = raidersFor(c, v.T);
  const roll = draw(c.world.S, 'raid', c.player.id, 'turn:' + c.player.turn);
  const R = kinds.find((k, i) => roll < k.chance * (i + 1) / kinds.length && roll >= k.chance * i / kinds.length);
  if (!R) return out;
  p.raid = { raider: R.id, hurt: 0, n: (p.tally?.raids ?? 0) + 1 };
  (p.tally ??= {}).raids = p.raid.n;
  out.push({ t: 'event', s: R.arrive.replace('{vehicle}', v.o.name) });
  // version 41: with no guns aboard, the only choice is to press on
  // version 51 (#355): pressing on is going on your way, so the turn's own step is its tap, never 'look' (which did nothing)
  const on = c.version >= RAID_TAP_V ? [] : ['look'];
  if (c.version >= TIDY_V && !v.H.parts.some((x) => x.damage)) out.push(c.version >= RAID_TAP_V ? { t: 'text', s: 'You have no guns aboard. Press on and take your chances.' } : { t: 'suggest', s: 'You have no guns aboard. Press on and take your chances.', opts: on });
  else out.push({ t: 'suggest', s: 'Fire your guns, or press on and take your chances.', opts: ['fire', ...on] });
  return out;
}

/** The raider shoots at one of the vehicle's parts. */
function strike(c: GameContext, v: { o: Thing; H: HullDef }, R: RaiderDef, why: string): Line[] {
  const rng = stream(c.world.S, 'raid', c.player.id, why + ':' + c.player.turn);
  const P = v.H.parts[int(rng, 0, v.H.parts.length - 1)]!;
  const n = int(rng, 1, R.damage);
  harm(c, v.o, P.id, n);
  return [{ t: 'npc', s: 'The ' + R.word + ' fires. Your ' + v.o.name + '\'s ' + P.word + (broken(c, v.o, P) ? ' is wrecked.' : ' takes a hit.') }];
}

function fire(c: GameContext, _i: Intent): Line[] {
  if (!on(c)) return say('There is nothing to fire.');
  const p = c.player as typeof c.player & { raid?: Raid };
  const v = vessel(c);
  if (!p.raid) return say(v ? 'There is nothing to shoot at.' : 'You have no guns to fire.');
  const R = c.registry.get<RaiderDef>('raiders', p.raid.raider)!;
  const G = v?.H.parts.find((x) => x.damage);
  if (!v || !G) return say('Your ' + (v?.o.name ?? 'mount') + ' carries no guns. Press on and hope.');
  if (broken(c, v.o, G)) return say('Your ' + G.word + ' are wrecked. You can only press on.');
  const n = int(stream(c.world.S, 'raid', c.player.id, 'fire:' + c.player.turn), 1, G.damage!);
  p.raid.hurt += n;
  const out: Line[] = [{ t: 'text', s: 'Your ' + G.word + ' fire. The ' + R.word + (p.raid.hurt >= R.hp ? ' breaks apart and falls away.' : ' is hit.') }];
  if (p.raid.hurt >= R.hp) {
    const cur = localCurrency(c), why = 'raid:' + c.player.id + ':' + p.raid.n;
    if (!c.store.paidOnce('faucet:salvage', playerAccount(c.player.id), why)) {
      pay(c, 'faucet:salvage', playerAccount(c.player.id), R.salvage, cur, why, 'world');
      out.push({ t: 'dim', s: 'You pick ' + money(R.salvage, cur) + ' of salvage from the wreck.' });
    }
    recordDeed(c, 'beat-raiders', 'a ' + R.word);
    delete p.raid;
    return out;
  }
  return [...out, ...strike(c, v, R, 'answer')];
}

function hull(c: GameContext): Line[] {
  if (!on(c)) return say('You have no vehicle.');
  const v = vessel(c) ?? (() => { const o = c.roomThings(c.key()).find((t) => t.tags.includes('transport') && !t.tags.includes('mount') && hullOf(c, t)); return o ? { o, H: hullOf(c, o)! } : null; })();
  if (!v) return say('You have no vehicle here.');
  return say('Your ' + v.o.name + ': ' + list(v.H.parts.map((P) => P.word + ' ' + (broken(c, v.o, P) ? 'wrecked' : left(c, v.o, P) < P.hp ? 'damaged (' + left(c, v.o, P) + ' of ' + P.hp + ')' : 'sound'))) + '.');
}

repairHooks.push((c, i) => {
  if (!on(c)) return null;
  const v = vessel(c) ?? (() => { const o = c.roomThings(c.key()).find((t) => t.tags.includes('transport') && !t.tags.includes('mount') && hullOf(c, t)); return o ? { o, H: hullOf(c, o)! } : null; })();
  if (!v) return null;
  const words = i.text.toLowerCase().split(/\s+/).filter((w) => w && !c.parser.filler.has(w));
  if (words.length && !words.some((w) => v.o.name.toLowerCase().includes(w) || v.H.parts.some((P) => P.word.includes(w) || P.id === w))) return null;
  const dmg = damageOf(c, v.o);
  const P = v.H.parts.find((x) => words.some((w) => x.word.includes(w) || x.id === w) && dmg[x.id]) ?? v.H.parts.find((x) => dmg[x.id]);
  if (!P) return say('Your ' + v.o.name + ' is sound.');
  const piece = c.inventory().find((o) => P.mend.some((t) => o.tags.includes(t)) && c.player.equipped?.wield !== o.id);
  if (!piece) return say('To mend the ' + P.word + ' you need ' + list(P.mend.map((t) => 'something ' + t)) + '.');
  c.transfer(piece.id, c.invKey, v.o.id);
  const d = { ...dmg, [P.id]: Math.max(0, (dmg[P.id] ?? 0) - MEND) };
  c.record({ op: 'set', id: v.o.id, prop: 'hull', value: d });
  return say('You work the ' + piece.name + ' into the ' + P.word + '. ' + (d[P.id] ? 'It is better, not yet whole.' : 'It is sound again.'));
});

fitHooks.push((c, o) => {
  const H = hullOf(c, o);
  if (!H || o.tags.includes('mount')) return null;
  const P = H.parts.find((x) => (x.id === 'hull' || x.moves) && broken(c, o, x));
  return P ? 'the ' + o.name + '\'s ' + P.word + ' ' + (P.id === 'hull' ? 'is holed' : 'is wrecked') : null;
});
moveHooks.after.push((c, _d, from) => (on(c) ? afterMove(c, from) : []));

export const vesselsSystem: System = {
  id: 'vessels',
  description: 'Vehicle and ship combat: hulls and parts, raiders on the move, guns, damage and repair (stage 6).',
  actions: { fire, hull: (c) => hull(c) },
  picture(c, art: Art4) {
    const p = c.player as typeof c.player & { raid?: Raid };
    if (on(c) && p.raid) art.marks.push('raiders');
  },
};

/** Version 51 (#355): a raider's arrival offers no 'look' for pressing on; the turn's own step is the way on. */
export const RAID_TAP_V = 51;
