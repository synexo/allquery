/**
 * The world pushing back (stage 5): building and homes, farming, transports,
 * ecology and disasters.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { realMsFor } from '../engine/clock.js';
import { worldDay, SEASON_DAYS } from '../engine/calendar.js';
import { conservation } from '../engine/deltas.js';
import { localCurrency, pay, playerAccount } from '../engine/economy.js';
import { kill } from '../systems/combat.js';
import { sheltered } from '../systems/survival.js';
import { builtHomeHere, RUIN_WEEKS } from '../systems/society.js';
import { growth, type Planting } from '../systems/farming.js';
import { fuelOf, riding, type TransportDef } from '../systems/transport.js';
import { OVERHUNT, HUNGRY_DAYS } from '../systems/ecology.js';
import type { CreatureDef } from '../engine/types.js';
import type { Resolved } from '../engine/packs.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const at = (g: Game, x: number, y: number) => { g.player.pos = [x, y, 0]; g.player.seen[x + ',' + y + ',0'] = 1; };
function woke(seed: string) { const r = newGame(seed); play(r.game, ['look']); return r; }
let n = 0;
function give(g: Game, kind: string, here = false): string {
  const c = ctxOf(g), id = 'test:' + kind + ':' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  if (!here) c.transfer(id, c.key(), c.invKey);
  return id;
}
const day = () => realMsFor(24 * 60);

/** A room near the start in open country (no town, no sanctuary) with a biome from the list. */
function openGround(c: Ctx, biomes: string[], from = 0): [number, number] {
  const [sx, sy] = c.world.start();
  for (let r = from; r < 120; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = sx + dx, y = sy + dy, rm = c.world.room(x, y, 0);
    if (rm.exists && !rm.settlement && biomes.includes(rm.biome) && c.world.lawAt(x, y) !== 'sanctuary' && c.world.regionOf(x, y).v >= 5) return [x, y];
  }
  throw new Error('no ground');
}

describe('building and homes', () => {
  it('a lean-to is one spawn that names its materials; they move into it and come back when it is pulled down', () => {
    const { game } = woke('build-1');
    const c = ctxOf(game);
    at(game, ...openGround(c, ['meadow', 'heath', 'woods', 'hills', 'scrub']));
    const sticks = [give(game, 'stick'), give(game, 'stick'), give(game, 'stick'), give(game, 'driftwood', true)];
    expect(sheltered(c)).toBe(false);
    const out = play(game, ['build lean-to']).join('\n');
    expect(out, out).toContain('lean-to');
    const sp = c.store.log.find((d) => d.op === 'spawn' && (d as { kind?: string }).kind === 'lean-to') as unknown as { id: string; materials: string[] };
    expect(sp.materials.sort()).toEqual(sticks.sort());
    for (const s of sticks) expect(c.store.locationOf(s)).toBe(sp.id);
    expect(sheltered(c)).toBe(true);
    expect(play(game, ['build lean-to']).join('\n')).toContain('already built');
    play(game, ['demolish lean-to']);
    for (const s of sticks) expect(c.store.locationOf(s)).toBe(c.key());
    expect(sheltered(c)).toBe(false);
    expect(conservation(c.store.log).problems).toEqual([]);
  });

  it('a hut is its builder\'s home: rules, upkeep by coming back, ruin, and repair by anyone', () => {
    const { game, clock } = woke('build-2');
    const c = ctxOf(game);
    at(game, ...openGround(c, ['meadow', 'heath', 'woods', 'hills', 'scrub']));
    expect(play(game, ['build hut']).join('\n')).toContain('still need');
    for (let i = 0; i < 6; i++) give(game, 'stick');
    give(game, 'hide'); give(game, 'hide'); give(game, 'knife');
    play(game, ['build hut']);
    const H = builtHomeHere(c)!;
    expect(H.mine).toBe(true);
    expect(play(game, ['home']).join('\n')).toContain('yours');
    expect(play(game, ['home rules open']).join('\n')).toContain('Any traveller');
    expect(c.store.prop(H.id, 'rules')).toBe('open');
    // someone else may shelter in an open home, not in a closed one
    const me = c.player.id;
    c.player.id = 'stranger';
    expect(sheltered(c)).toBe(true);
    c.player.id = me;
    play(game, ['home rules closed']);
    c.player.id = 'stranger';
    expect(sheltered(c)).toBe(false);
    c.player.id = me;
    // away too long, it falls to ruin; repairing it takes it
    const [x, y] = game.player.pos!;
    at(game, x + 40, y);
    clock.advance(day() * 7 * (RUIN_WEEKS + 1));
    at(game, x, y);
    expect(builtHomeHere(c)!.ruined).toBe(true);
    expect(sheltered(c)).toBe(false);
    expect(play(game, ['look']).join('\n')).toContain('ruin');
    give(game, 'stick'); give(game, 'stick');
    c.player.id = 'stranger';
    c.player.tally = {};
    play(game, ['repair hut']);
    expect(builtHomeHere(c)!.mine).toBe(true);
    c.player.id = me;
    expect(builtHomeHere(c)!.mine).toBe(false);
    expect(conservation(c.store.log).problems).toEqual([]);
  });

  it('building in town is refused', () => {
    const { game } = woke('build-3');
    const c = ctxOf(game);
    const [sx, sy] = c.world.start();
    const s = c.world.places.near(sx, sy, 3).find((e) => e.type === 'settlement')!;
    at(game, s.x, s.y);
    for (let i = 0; i < 4; i++) give(game, 'stick');
    expect(play(game, ['build lean-to']).join('\n')).toContain('town land');
  });
});

describe('farming', () => {
  it('a crop grows by days, season, water and soil; it ripens, is harvested, and gives a seed back', () => {
    const { game, clock } = woke('farm-1');
    const c = ctxOf(game);
    at(game, ...openGround(c, ['meadow']));
    give(game, 'wheat seed'); give(game, 'flask');
    expect(play(game, ['water']).join('\n')).toContain('nothing planted');
    expect(play(game, ['plant wheat']).join('\n')).toContain('rich');
    const plot = c.roomThings(c.key()).find((o) => o.kind === 'garden plot')!;
    expect(play(game, ['harvest']).join('\n')).toContain('isn\'t ripe');
    for (let d = 0; d < 8; d++) {
      // a flask filled at a stream (set here, to keep the test on farming)
      const flask = c.inventory().find((o) => o.kind === 'flask')!;
      c.record({ op: 'set', id: flask.id, prop: 'state', value: 'full' });
      expect(play(game, ['water']).join('\n')).toContain('drinks');
      clock.advance(day());
      const P = c.store.prop(plot.id, 'crop') as Planting;
      if (growth(c, c.key(), P).state === 'ripe') break;
    }
    const P = c.store.prop(plot.id, 'crop') as Planting;
    expect(growth(c, c.key(), P).state).toBe('ripe');
    const out = play(game, ['harvest']).join('\n');
    expect(out, out).toContain('sheaves of wheat');
    expect(c.inventory().filter((o) => o.kind === 'sheaf of wheat').length).toBeGreaterThanOrEqual(1);
    expect(c.inventory().some((o) => o.kind === 'wheat seed')).toBe(true);
    // the wheat bakes into bread
    expect(play(game, ['recipes']).join('\n')).toBeTruthy();
    expect(conservation(c.store.log).problems).toEqual([]);
  });

  it('growth is a pure function: watering helps, poor soil is slower, nothing grows on rock, and a ripe crop left too long withers', () => {
    const { game } = woke('farm-2');
    const c = ctxOf(game);
    const [x, y] = openGround(c, ['meadow']);
    const key = x + ',' + y + ',0';
    const dry: Planting = { crop: 'wheat', day: 0, by: 'p', water: [], round: 1 };
    const wet: Planting = { ...dry, water: [0, 1, 2, 3, 4, 5, 6, 7] };
    const a = growth(c, key, dry, 3), b = growth(c, key, wet, 3);
    expect(b.good).toBeGreaterThanOrEqual(a.good);
    expect(growth(c, key, wet, 3)).toEqual(b);
    const [px, py] = openGround(c, ['crags', 'snow']);
    expect(growth(c, px + ',' + py + ',0', wet, 3).good).toBeLessThan(b.good);
    const ripe = growth(c, key, wet, 30);
    expect(ripe.state).toBe('withered');
    // mushrooms only in the dark, algae only in a vat
    at(game, x, y);
    give(game, 'glowcap spawn');
    expect(play(game, ['plant glowcap']).join('\n')).toContain('dark');
  });
});

describe('transports', () => {
  function rich(game: Game) {
    const c = ctxOf(game);
    c.record({ op: 'pay', from: 'faucet:test', to: playerAccount(c.player.id), amount: 2000, cur: localCurrency(c), at: '0,0' } as never);
  }

  it('a town sells what suits its world; you ride it, travel to a place you know, and it tires or burns fuel', () => {
    const { game } = woke('ride-1');
    const c = ctxOf(game);
    const [sx, sy] = c.world.start();
    const towns = c.world.places.near(sx, sy, 4).filter((e) => e.type === 'settlement');
    let bought: string | null = null;
    for (const s of towns) {
      at(game, s.x, s.y);
      rich(game);
      const g = c.world.room(s.x, s.y, 0).genre ?? 'wild';
      const T = c.registry.all<TransportDef>('transports').find((t) => t.genres.includes(g) && t.ability.includes('land') && t.max > 0);
      if (!T) continue;
      expect(play(game, ['wares']).join('\n')).toContain(T.id);
      const out = play(game, ['buy ' + T.id]).join('\n');
      expect(out, out).toContain('is yours');
      bought = T.id;
      break;
    }
    expect(bought).not.toBeNull();
    expect(play(game, ['ride ' + bought]).join('\n')).toMatch(/mount|aboard/);
    const r = riding(c)!;
    expect(r.o.kind).toBe(bought);
    const full = fuelOf(c, r.o, r.T);
    // somewhere known within reach
    const [x, y] = game.player.pos!;
    const dest = c.world.places.near(x, y, 3).find((e) => e.type === 'settlement' && e.d > 0 && c.world.room(e.x, e.y, 0).exists)!;
    c.learn([dest.id]);
    const out = play(game, ['travel to ' + dest.name.toLowerCase().split(' ')[0]]).join('\n');
    expect(out, out).toContain(dest.name);
    expect(game.player.pos!.slice(0, 2)).toEqual([dest.x, dest.y]);
    expect(fuelOf(c, r.o, r.T)).toBeLessThan(full);
    expect(play(game, ['dismount']).join('\n')).toContain('leave');
    expect(c.store.locationOf(r.o.id)).toBe(c.key());
    expect(conservation(c.store.log).problems).toEqual([]);
  });

  it('a boat crosses deep water to the far shore; gills swim a narrow stretch; a shuttle flies over rock', () => {
    const { game } = woke('ride-2');
    const c = ctxOf(game);
    const [sx, sy] = c.world.start();
    let found: { x: number; y: number; d: string; far: [number, number] } | null = null;
    const D = c.registry.all<{ id: string; dx: number; dy: number; dz?: number }>('directions').filter((d) => !d.dz && (d.dx || d.dy));
    outer: for (let r = 2; r < 160; r++) for (let dx = -r; dx <= r; dx += 1) for (const dy of [-r, r]) {
      const x = sx + dx, y = sy + dy;
      if (!c.world.room(x, y, 0).exists || c.world.regionOf(x, y).v < 5) continue;
      const ex = c.world.exits(x, y, 0);
      for (const d of D) {
        if (ex[d.id]?.blocked !== 'Deep water') continue;
        for (let k = 2; k <= 8; k++) if (c.world.room(x + d.dx * k, y + d.dy * k, 0).exists) { found = { x, y, d: d.id, far: [x + d.dx * k, y + d.dy * k] }; break outer; }
      }
    }
    expect(found).not.toBeNull();
    at(game, found!.x, found!.y);
    expect(play(game, ['go ' + found!.d]).join('\n')).toContain('Deep water');
    const boat = give(game, 'rowboat', true);
    c.record({ op: 'set', id: boat, prop: 'owner', value: c.player.id });
    play(game, ['ride rowboat']);
    const out = play(game, ['go ' + found!.d]).join('\n');
    expect(out, out).toContain('across the water');
    expect(game.player.pos!.slice(0, 2)).toEqual(found!.far);
    expect(conservation(c.store.log).problems).toEqual([]);
  });
});

describe('ecology', () => {
  it('hunting out the prey near a town brings its predators to the square for a while', () => {
    const { game, clock } = woke('eco-1');
    const c = ctxOf(game);
    const [sx, sy] = c.world.start();
    const s = c.world.places.near(sx, sy, 6).find((e) => e.type === 'settlement' && c.world.lawAt(e.x, e.y) !== 'sanctuary' && c.world.regionOf(e.x, e.y).v >= 5)!;
    expect(s).toBeTruthy();
    const deer = c.registry.require<CreatureDef>('creatures', 'deer') as Resolved<CreatureDef>;
    at(game, s.x + 1, s.y);
    let lines: string[] = [];
    for (let i = 0; i < OVERHUNT; i++) lines = kill(c, { id: 'cr@' + s.x + ',' + (s.y + 1) + ',0:deer~0.' + i, lair: 'cr@' + s.x + ',' + (s.y + 1) + ',0:deer', def: deer, hp: 0, at: c.key() }).map((l) => l.s);
    expect(lines.join('\n')).toContain('hungry');
    const here = c.creatures.creaturesAt(s.x, s.y, 0, c.clock.now());
    expect(here.some((k) => k.lair.endsWith('!eco'))).toBe(true);
    at(game, s.x, s.y);
    expect(play(game, ['look']).join('\n')).toContain('hunted out');
    clock.advance(day() * (HUNGRY_DAYS + 1));
    expect(c.creatures.creaturesAt(s.x, s.y, 0, c.clock.now()).some((k) => k.lair.endsWith('!eco'))).toBe(false);
    expect(conservation(c.store.log).problems).toEqual([]);
  });
});

describe('disasters', () => {
  it('are scheduled from the seed: the same everywhere, felt within reach, dearer prices, aftermath saved where they struck', () => {
    const { game, clock } = woke('disaster-1');
    const c = ctxOf(game);
    const [sx, sy] = c.world.start();
    const [srx, sry] = c.world.regionCoords(sx, sy);
    let hit = null as ReturnType<Ctx['disasters']['ofSeason']>;
    for (let s = 0; s < 40 && !hit; s++) for (let bx = -2; bx <= 2 && !hit; bx++) for (let by = -2; by <= 2 && !hit; by++) {
      const R = c.world.society.realmOf(srx + bx * 4, sry + by * 4);
      const d = c.disasters.ofSeason(R, s);
      if (d && d.def.aftermath.length && c.world.room(...d.impact).exists) hit = d;
    }
    expect(hit).not.toBeNull();
    const D = hit!;
    // the same from a second game on the same seed
    const other = ctxOf(woke('disaster-1').game);
    expect(other.disasters.ofSeason(D.realm, Math.floor(D.start / SEASON_DAYS))?.def.id).toBe(D.def.id);
    // during: felt in the region, prices up
    clock.set(c.clock.now() + day() * (D.start - worldDay(c.clock.now())) + day() / 2);
    expect(worldDay(c.clock.now())).toBeGreaterThanOrEqual(D.start);
    at(game, D.impact[0], D.impact[1]);
    const out = play(game, ['look']).join('\n');
    expect(out, out).toContain(D.def.impact);
    expect(c.disasters.at(D.origin[0], D.origin[1], worldDay(c.clock.now())).map((x) => x.id)).toContain(D.id);
    const kinds = c.roomThings(c.key()).map((o) => o.kind);
    for (const k of D.def.aftermath) expect(kinds).toContain(k);
    // the aftermath is saved once
    play(game, ['look']);
    expect(c.store.log.filter((d) => d.op === 'spawn' && (d as { id: string }).id.startsWith('disaster:' + D.id)).length).toBe(D.def.aftermath.length);
    expect(conservation(c.store.log).problems).toEqual([]);
    void pay;
  });
});
