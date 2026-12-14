/**
 * Machines and power networks (stage 6, version 6 games).
 *
 * A machine is a built structure (packs/structures/v6-machines.json) whose kind
 * carries a `machine` entry: a generator `gives` power under a condition
 * (`when`: water in the room, wind in the weather, the sun, a ley line under the
 * ground), and a consumer `needs` power to do one thing (`does`: light the room,
 * pump water). Machines in neighbouring rooms are joined by a cord laid between
 * them (`connect north`); the cord moves into the machine, and the link is a
 * `links` set on both ends, so disconnecting gives the cord back.
 *
 * Whether a network has power is a pure function of the links and the moment:
 * the sum of what its generators give now against the sum of what its machines
 * need. Nothing ticks; a windmill on a still day simply gives less.
 *
 * Effects reach older systems through hooks: `lightHooks` (engine/game.ts) for a
 * lit lamp post, `waterHooks` (systems/survival.ts) for a working pump.
 */
import type { System, Line } from '../engine/systems.js';
import type { GameContext } from '../engine/game.js';
import { lightHooks } from '../engine/game.js';
import type { Intent } from '../engine/grammar.js';
import type { Thing } from '../engine/world.js';
import type { Art4 } from '../engine/art/scene.js';
import { waterHooks } from './survival.js';
import { recordDeed } from '../engine/rumours.js';
import { list } from '../engine/text.js';

export const MACHINES_V = 6;
/** The most machines one network walks (a guard on very large networks). */
export const NETWORK_MAX = 64;

export interface MachineSpec { gives?: number; when?: 'water' | 'wind' | 'sun' | 'ley' | 'always'; needs?: number; does?: 'light' | 'water' }

const say = (s: string, t: Line['t'] = 'text'): Line[] => [{ t, s }];
const on = (c: GameContext) => c.version >= MACHINES_V;
const DIR: Record<string, [number, number, number]> = { n: [0, 1, 0], s: [0, -1, 0], e: [1, 0, 0], w: [-1, 0, 0], u: [0, 0, 1], d: [0, 0, -1] };
const WORD: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west', u: 'above', d: 'below' };

/** The machine spec of a thing, or null. */
export function machineOf(c: GameContext, o: Thing | null | undefined): MachineSpec | null {
  if (!o) return null;
  return (c.world.kindDef(o.kind) as unknown as { machine?: MachineSpec }).machine ?? null;
}
/** Where a built thing stands now (a room key), or null once it is pulled down. */
function standsAt(c: GameContext, id: string): string | null {
  const at = c.store.moved(id) ? c.store.locationOf(id) : c.store.spawn(id)?.at;
  return at && /^-?\d+,-?\d+,-?\d+$/.test(at) ? at : null;
}
const linksOf = (c: GameContext, id: string) => (c.store.prop(id, 'links') as string[] | undefined) ?? [];

/** The machines standing here. */
export function machinesHere(c: GameContext, k = c.key()): Thing[] {
  return c.roomThings(k).filter((o) => o.id.startsWith('build:') && machineOf(c, o));
}

/** What a generator gives at this moment, where it stands. */
export function output(c: GameContext, o: Thing, at: string): number {
  const M = machineOf(c, o);
  if (!M?.gives) return 0;
  const [x, y, z] = at.split(',').map(Number) as [number, number, number];
  const now = c.clock.now();
  switch (M.when ?? 'always') {
    case 'water': return z === 0 && (c.world.biomeDef(c.world.room(x, y, z).biome).water || c.world.findWater(x, y, 0)) ? M.gives : 0;
    case 'wind': {
      const [rx, ry] = c.world.regionCoords(x, y);
      const w = c.calendar.weather(rx, ry, now)?.id ?? 'clear';
      if (/storm|gale|squall|wind/.test(w)) return M.gives + 1;
      if (/mist|fog|heat|calm/.test(w)) return 0;
      return Math.max(1, M.gives - 1);
    }
    case 'sun': return z === 0 && c.calendar.light(x, y, z, now, false) === 'bright' ? M.gives : 0;
    case 'ley': {
      const m = (c.world.genres.axes(x, y) as unknown as Record<string, number>).magic ?? 0;
      return m >= 1 ? M.gives : m >= 0 ? Math.ceil(M.gives / 2) : 0;
    }
    default: return M.gives;
  }
}

export interface Network { ids: string[]; gives: number; needs: number; powered: boolean }

/** The network a machine belongs to, and whether it has power now. Pure: links, the clock and the place. */
export function network(c: GameContext, id: string): Network {
  const seen = new Set<string>([id]), queue = [id];
  let gives = 0, needs = 0;
  while (queue.length && seen.size <= NETWORK_MAX) {
    const cur = queue.shift()!, at = standsAt(c, cur), o = at ? c.thing(cur) : null, M = machineOf(c, o);
    if (!at || !o || !M) continue;
    gives += output(c, o, at);
    needs += M.needs ?? 0;
    for (const n of linksOf(c, cur)) if (!seen.has(n) && linksOf(c, n).includes(cur)) { seen.add(n); queue.push(n); }
  }
  const ids = [...seen].filter((i) => standsAt(c, i));
  return { ids, gives, needs, powered: needs > 0 ? gives >= needs : gives > 0 };
}

/** Whether a consumer here that does this has power now. */
export function workingHere(c: GameContext, does: MachineSpec['does'], k = c.key()): boolean {
  if (!on(c)) return false;
  return machinesHere(c, k).some((o) => machineOf(c, o)!.does === does && network(c, o.id).powered);
}

/** Whether any machine network here has power now (constructs recharge from it). */
export function poweredHere(c: GameContext, k = c.key()): boolean {
  return on(c) && machinesHere(c, k).some((o) => network(c, o.id).powered);
}

function pick(c: GameContext, words: string[]): Thing | undefined {
  const here = machinesHere(c);
  if (!words.length) return here[0];
  return here.find((o) => words.every((w) => o.name.toLowerCase().split(/[\s-]+/).some((p) => p.startsWith(w))));
}

function connect(c: GameContext, i: Intent): Line[] {
  if (!on(c)) return say('There is nothing here to connect.');
  const a = machinesHere(c)[0];
  if (!a) return say('There is no machine here to connect. Build one first: a water wheel, a windmill, a lamp post...');
  const d = i.dir;
  if (!d || !DIR[d]) return say('Connect it which way? Lay a cord to a machine next door: connect north, connect east...');
  const [x, y, z] = c.pos(), [dx, dy, dz] = DIR[d]!;
  const k2 = [x + dx, y + dy, z + dz].join(',');
  const b = machinesHere(c, k2)[0];
  if (!b) return say('There is no machine ' + (d === 'u' || d === 'd' ? WORD[d] : 'to the ' + WORD[d]) + ' to connect to.');
  if (linksOf(c, a.id).includes(b.id)) return say('The ' + a.name + ' is already joined to the ' + b.name + '.');
  const cord = c.inventory().find((o) => o.tags.includes('cord') && c.player.equipped?.wield !== o.id);
  if (!cord) return say('You need a cord, a rope or a wire to lay between them.');
  c.transfer(cord.id, c.invKey, a.id);
  c.record({ op: 'set', id: a.id, prop: 'links', value: [...linksOf(c, a.id), b.id] });
  c.record({ op: 'set', id: b.id, prop: 'links', value: [...linksOf(c, b.id), a.id] });
  c.record({ op: 'set', id: a.id, prop: 'cord:' + b.id, value: cord.id });
  recordDeed(c, 'connect', 'a ' + a.name);
  const N = network(c, a.id);
  return [{ t: 'text', s: 'You lay the ' + cord.name + ' from the ' + a.name + ' to the ' + b.name + (d === 'u' || d === 'd' ? ' ' + WORD[d] : ' to the ' + WORD[d]) + '.' }, ...status(c, N)];
}

function disconnect(c: GameContext, i: Intent): Line[] {
  if (!on(c)) return say('There is nothing here to disconnect.');
  const a = pick(c, i.object.filter((w) => !c.parser.filler.has(w) && !/^(north|south|east|west|up|down|n|s|e|w|u|d|cord|wire|rope)$/.test(w)));
  if (!a || !linksOf(c, a.id).length) return say('Nothing here is connected to anything.');
  const d = i.dir && DIR[i.dir] ? DIR[i.dir]! : null, [x, y, z] = c.pos();
  const target = d ? machinesHere(c, [x + d[0], y + d[1], z + d[2]].join(','))[0]?.id : linksOf(c, a.id)[0];
  if (!target || !linksOf(c, a.id).includes(target)) return say('The ' + a.name + ' isn\'t joined to anything that way.');
  c.record({ op: 'set', id: a.id, prop: 'links', value: linksOf(c, a.id).filter((n) => n !== target) });
  c.record({ op: 'set', id: target, prop: 'links', value: linksOf(c, target).filter((n) => n !== a.id) });
  // the cord comes back to whoever unplugs it, from whichever end holds it
  const cord = (c.store.prop(a.id, 'cord:' + target) ?? c.store.prop(target, 'cord:' + a.id)) as string | undefined;
  const holder = c.store.prop(a.id, 'cord:' + target) ? a.id : target;
  if (cord && c.store.locationOf(cord) === holder) c.transfer(cord, holder, c.invKey);
  c.record({ op: 'set', id: holder, prop: 'cord:' + (holder === a.id ? target : a.id), value: null });
  return say(cord ? 'You unhook the cord and coil it up.' : 'You pull the two apart.');
}

function status(c: GameContext, N: Network): Line[] {
  const names = N.ids.map((id) => c.thing(id)?.name).filter(Boolean) as string[];
  const s = names.length > 1 ? 'The network joins ' + list(names) + '. ' : '';
  if (!N.needs) return say(s + (N.gives ? 'It makes ' + N.gives + ' power now, with nothing to use it.' : 'It makes no power just now.'), 'dim');
  return say(s + 'It makes ' + N.gives + ' power and needs ' + N.needs + (N.powered ? ': everything on it runs.' : ': not enough, so nothing on it runs.'), 'dim');
}

function power(c: GameContext): Line[] {
  if (!on(c)) return say('There is no machine here.');
  const here = machinesHere(c);
  if (!here.length) return say('There is no machine here. Machines are built (make a water wheel) and joined by cords (connect north).');
  return status(c, network(c, here[0]!.id));
}

const WHY: Record<string, string> = { water: 'it needs running water beside it', wind: 'it turns with the wind', sun: 'it drinks bright daylight', ley: 'it draws on the magic under the ground', always: 'it runs by itself' };

export const machinesSystem: System = {
  id: 'machines',
  description: 'Machines and power networks: generators by place and weather, consumers, cords between neighbours (stage 6).',
  actions: { connect, disconnect, power: (c) => power(c) },
  describe(c) {
    if (!on(c)) return [];
    const o = machinesHere(c)[0];
    if (!o) return [];
    const M = machineOf(c, o)!, N = network(c, o.id);
    if (M.gives) return ['The ' + o.name + ' stands here; ' + WHY[M.when ?? 'always'] + (output(c, o, c.key()) ? ', and it is turning now.' : ', and it is still now.')];
    return ['The ' + o.name + ' stands here, ' + (N.powered ? 'humming with power.' : 'dead for want of power.')];
  },
  picture(c, art: Art4) {
    if (!on(c)) return;
    const o = machinesHere(c)[0];
    if (o && network(c, o.id).powered) art.marks.push('machine:powered');
  },
};

lightHooks.push((c) => workingHere(c, 'light'));
waterHooks.push((c) => workingHere(c, 'water'));
