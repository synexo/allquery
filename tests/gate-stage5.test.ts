/**
 * Stage 5 gate (design doc, staged roadmap):
 * 1. A portal from a fantasy region lands in a cyberpunk one, and both read as the same world.
 * 2. A wish follows the rules every time.
 * 3. A ruler's death opens a vacancy that someone fills.
 * Each runs on several seeds, so the promise holds for worlds, not for one lucky world.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { conservation } from '../engine/deltas.js';
import { POWERS_V } from '../engine/powers.js';
import { wishCost } from '../systems/powers.js';
import { rulerNow, courtHere } from '../systems/throne.js';
import { heartOf } from '../systems/lore.js';
import { VACANCY_DAYS } from '../engine/chronicle.js';
import { realMsFor } from '../engine/clock.js';
import { worldDay } from '../engine/calendar.js';
import type { GenreDef, KindDef } from '../engine/types.js';
import type { Realm } from '../engine/society.js';

const SEEDS = ['allquery-1', 'moss', 'x7'];
const FANTASY = ['high-fantasy', 'sword-sorcery', 'mythology'];
type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const at = (g: Game, x: number, y: number) => { g.player.pos = [x, y, 0]; g.player.seen[x + ',' + y + ',0'] = 1; };
function woke(seed: string) { const r = newGame(seed); play(r.game, ['look']); return r; }
let n = 0;
function give(g: Game, kind: string): string {
  const c = ctxOf(g), id = 'gate:' + kind + ':' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
  return id;
}

/** The nearest rift gate standing in a fantasy region whose far end is cyberpunk. */
function fantasyGate(g: Game) {
  const W = g.world, [sx, sy] = W.start(), [rx, ry] = W.regionCoords(sx, sy);
  for (let r = 0; r < 80; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const p = W.powers.portalIn(rx + dx, ry + dy, POWERS_V);
    if (!p || p.def.id !== 'rift-gate' || !FANTASY.includes(W.genres.blend(p.x, p.y, POWERS_V)!.top)) continue;
    const [fx, fy] = W.powers.farEnd(p.id, p.def);
    if (W.genres.blend(fx, fy, W.registry.latest)!.top === 'cyberpunk') return p;
  }
  return null;
}
/** Every god's name in a `gods` listing, in order. */
const godsIn = (text: string) => [...text.matchAll(/^([A-Z][a-z]+): /gm)].map((m) => m[1]);

describe.each(SEEDS)('stage 5 gate, seed %s', (seed) => {
  it('a portal from a fantasy region lands in a cyberpunk one, and both read as the same world', () => {
    const { game } = woke(seed);
    const c = ctxOf(game), W = game.world;
    const p = fantasyGate(game);
    expect(p, 'a rift gate from fantasy to cyberpunk').not.toBeNull();
    at(game, p!.x, p!.y);
    game.player.role = 'witch';
    const carried = give(game, 'brass lamp');
    const here = W.room(p!.x, p!.y, 0);
    expect(FANTASY).toContain(here.genre);
    const godsHere = play(game, ['gods']).join('\n');
    const dayHere = worldDay(c.clock.now());

    const step = play(game, ['step through rift gate']).join('\n');
    const [x, y] = game.player.pos!;
    const far = W.room(x, y, 0);
    expect(far.genre).toBe('cyberpunk');
    // the far place reads as itself the moment you land: its genre's own air
    // (from version 44, a genre whose own lines need houses has lines for the open country too)
    const air = [...c.registry.require<GenreDef>('genres', 'cyberpunk').air, ...(c.registry.get<{ options: string[] } & import('../engine/packs.js').Entry>('phrases', 'air.wild.cyberpunk')?.options ?? [])];
    expect(air.some((a) => step.includes(a)) || (!!far.air && step.includes(far.air)), 'cyberpunk air on arrival').toBe(true);
    // ...and its realm keeps a cyberpunk court
    const Rfar = W.society.realmOf(...W.regionCoords(x, y));
    expect(play(game, ['history']).join('\n')).toContain('rules as ' + rulerNow(c, Rfar).title);

    // the same world: the same gods, the same day, your own things and your own memory
    expect(godsIn(play(game, ['gods']).join('\n'))).toEqual(godsIn(godsHere));
    expect(godsIn(godsHere)).toEqual(W.powers.pantheon().map((d) => d.name));
    expect(worldDay(c.clock.now())).toBe(dayHere);
    expect(c.inventory().map((o) => o.id)).toContain(carried);
    expect(play(game, ['journal']).join('\n')).toContain(W.regionOf(x, y).name);
    // the way home stands where you landed, and takes you back to where you began
    expect(c.roomThings(c.key()).some((o) => o.tags.includes('portal'))).toBe(true);
    game.player.pools!.mana = 20;
    play(game, ['step through rift gate']);
    expect(game.player.pos).toEqual([p!.x, p!.y, 0]);
    // the far end is a fact of the seed, the same for everyone
    expect(newGame(seed).game.world.powers.farEnd(p!.id, p!.def)).toEqual([x, y]);
    expect(conservation(c.store.log).problems).toEqual([]);
  });

  it('a wish follows the rules every time', () => {
    const { game } = woke(seed);
    const c = ctxOf(game);
    const lamp = give(game, 'brass lamp');
    // forbidden things are always refused, and refusing costs nothing
    const full = c.world.kindDef('brass lamp').wishes!;
    for (const [w, why] of [['gold', /will not make money/], ['more wishes', /will not grant more wishes/], ['a wishing well', /only make things you could carry/], ['a moonbeam sandwich', /does not know/]] as const) {
      expect(play(game, ['wish for ' + w])[0]).toMatch(why);
      expect(c.store.prop(lamp, 'power') ?? full).toBe(full);
    }
    // every other wish costs exactly what the place says, never more than is left, and never goes below zero
    const [x, y] = c.pos();
    const kinds = c.registry.at<KindDef>('kinds', c.version).filter((k) => k.portable && !(k.tags ?? []).some((t) => ['currency', 'coin', 'unique', 'artifact'].includes(t)));
    let left = full, granted = 0;
    for (const K of kinds) {
      const cost = wishCost(c, K, x, y);
      const had = c.inventory().length;
      const out = play(game, ['wish for ' + K.id]).join(' ');
      if (left === 0) { expect(out).toMatch(/is spent/); break; }
      if (cost > left) { expect(out).toMatch(/beyond what it has left/); expect(c.inventory().length).toBe(had); continue; }
      expect(out).toMatch(/in your hands/);
      expect(c.inventory().length).toBe(had + 1);
      left -= cost; granted++;
      expect(c.store.prop(lamp, 'power')).toBe(left);
    }
    expect(granted).toBeGreaterThan(0);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(conservation(c.store.log).problems).toEqual([]);
  });

  it('a ruler\'s death opens a vacancy that someone fills', () => {
    const { game, clock } = woke(seed);
    const c = ctxOf(game);
    const R = toCourt(game);
    const before = rulerNow(c, R);
    expect(before.vacant).toBeUndefined();
    slay(game);
    const v = rulerNow(c, R);
    expect(v.vacant?.fallen).toBe(before.name);
    expect(play(game, ['court']).join('\n')).toContain('stands empty');
    clock.advance(VACANCY_DAYS * realMsFor(24 * 60));
    const next = rulerNow(c, R);
    expect(next.vacant).toBeUndefined();
    expect(next.name).toBe(v.vacant!.heir);
    expect(next.n).toBe(before.n + 1);
    expect(conservation(c.store.log).problems).toEqual([]);
  });
});

/** A version 5 realm near the start whose court is not sanctuary ground: stand at its court. */
function toCourt(g: Game): Realm {
  const c = ctxOf(g), W = g.world, [sx, sy] = W.start(), [rx, ry] = W.regionCoords(sx, sy);
  const R0 = W.society.realmOf(rx, ry);
  for (let r = 0; r < 6; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const R = W.society.realmAt(R0.bx + dx, R0.by + dy);
    const [hx, hy] = heartOf(c, ...R.seat);
    if (W.lawAt(hx, hy) === 'sanctuary') continue;
    at(g, hx, hy);
    if (courtHere(c)?.id === R.id && R.v >= 5) return R;
  }
  throw new Error('no court');
}
/** Keep trying until the guards are got past. */
function slay(g: Game): string {
  for (let i = 0; i < 40; i++) {
    const b = ctxOf(g).player.body; if (b) b.hp = 30;
    const out = play(g, ['assassinate the ruler']).join('\n');
    if (out.includes('You get past the guards')) return out;
  }
  throw new Error('never got past the guards');
}
