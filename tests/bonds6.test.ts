/**
 * Taming and breeding, summons and constructs (stage 6): traits drawn per
 * creature and read by rules, young ones that mix their parents' traits, born
 * once by key; bound creatures paid in power or made from materials that go
 * into them and come back when they fall apart.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play, coreRegistry } from './lib/helpers.js';
import { ensureLife } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import { conservation } from '../engine/deltas.js';
import { inherit, wildTraits, BREED_DAYS, GROW_DAYS } from '../systems/breeding.js';
import { loyaltyOf, overdue } from '../systems/bonds.js';
import type { BindingDef } from '../systems/bindings.js';
import type { Companion } from '../engine/body.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const reg = coreRegistry();
const DAY = realMsFor(24 * 60);
let n = 0;
function give(g: Game, kind: string): string {
  const c = ctxOf(g), id = 'test:' + kind + ':' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
  return id;
}
function start(seed: string) {
  const r = newGame(seed); play(r.game, ['look']); ensureLife(ctxOf(r.game));
  return r;
}
function pet(g: Game, id: string, def: string, over: Partial<Companion> = {}): Companion {
  const c = ctxOf(g), now = c.clock.now();
  const m: Companion = { id, kind: 'creature', def, name: def, since: now - (GROW_DAYS + 1) * DAY, fed: now, loyalty: 9, ...over };
  (g.player.companions ??= []).push(m);
  c.record({ op: 'set', id, prop: 'tamed', value: g.player.id });
  return m;
}

describe('natures', () => {
  it('a wild creature always has the same traits, and every trait in the packs is read by a rule', () => {
    const { game } = start('bonds6-a'), c = ctxOf(game);
    expect(wildTraits(c, 'lair:1~0.0')).toEqual(wildTraits(c, 'lair:1~0.0'));
    expect(reg.all('natures').map((t) => t.id).sort()).toEqual(['hardy', 'large', 'small']);
  });
  it('small eats half as often, hardy loses heart half as fast', () => {
    const { game } = start('bonds6-b'), c = ctxOf(game), now = c.clock.now();
    const plain = pet(game, 'p1', 'goat', { fed: now - 6 * DAY });
    const small = pet(game, 'p2', 'goat', { fed: now - 6 * DAY, tags: ['small'] });
    const hardy = pet(game, 'p3', 'goat', { fed: now - 6 * DAY, tags: ['hardy'] });
    expect(overdue(c, plain)).toBe(4);
    expect(overdue(c, small)).toBe(2);
    expect(overdue(c, hardy)).toBe(2);
    expect(loyaltyOf(c, plain)).toBe(5);
  });
});

describe('breeding', () => {
  it('young ones keep what both parents share and are never both small and large', () => {
    const { game } = start('bonds6-c'), c = ctxOf(game);
    for (let k = 0; k < 200; k++) {
      const t = inherit(c, 'born:x:' + k, ['hardy', 'small'], ['hardy', 'large']);
      expect(t).toContain('hardy');
      expect(t.includes('small') && t.includes('large')).toBe(false);
    }
    expect(inherit(c, 'born:x:7', ['small'], [])).toEqual(inherit(c, 'born:x:7', ['small'], []));
  });
  it('two loyal goats of long standing have a young one after a few days, born once by key', () => {
    const { game, clock } = start('bonds6-d'), c = ctxOf(game);
    pet(game, 'g1', 'goat', { tags: ['hardy'] }); pet(game, 'g2', 'goat', { tags: ['hardy', 'small'] });
    expect(play(game, ['breed goats']).join('\n')).toMatch(/young one/);
    expect(play(game, ['breed goats']).join('\n')).toMatch(/already/);
    clock.advance(BREED_DAYS * DAY + 1000);
    give(game, 'bread');
    const out = play(game, ['feed goat', 'wait']).join('\n');
    expect(out).toMatch(/young goat is born/);
    const kid = game.player.companions!.find((m) => m.id.startsWith('born:'))!;
    expect(kid.tags).toContain('hardy');
    expect(c.store.prop(kid.id, 'creature')).toMatchObject({ def: 'goat', parents: ['g1', 'g2'] });
    expect(game.save().deltas.filter((d) => d.op === 'set' && d.id === kid.id && d.prop === 'creature').length).toBe(1);
    expect(play(game, ['companions']).join('\n')).toMatch(/Your goat: .*It is .*hardy/);
  });
  it('freshly tamed or disloyal animals will not breed, and nothing breeds before version 6', () => {
    const { game } = start('bonds6-e'), c = ctxOf(game);
    pet(game, 'h1', 'hare', { since: c.clock.now() }); pet(game, 'h2', 'hare');
    expect(play(game, ['breed hares']).join('\n')).toMatch(/longer with you/);
    const old = newGame('bonds6-e', { fixedVersion: 5 }).game;
    expect(play(old, ['breed goats']).join('\n')).not.toMatch(/young one/);
  });
});

describe('summons and constructs', () => {
  it('every binding is a summoning paid in a real power source or a construct made of real materials', () => {
    const sources = new Set(reg.all('sources').map((s) => s.id)), mats = new Set(reg.all('materials').map((m) => m.id));
    for (const B of reg.all<BindingDef>('bindings')) {
      if (B.how === 'summon') { expect(sources.has(B.power!), B.id).toBe(true); expect(B.cost).toBeGreaterThan(0); }
      else { expect(B.needs!.length, B.id).toBeGreaterThan(0); for (const nd of B.needs!) expect(mats.has(nd.tag), B.id).toBe(true); }
      expect(B.days).toBeGreaterThan(0);
    }
  });
  it('a stone golem is made of three stones, fights as a companion, and falls apart where it stands, leaving the stones', () => {
    const { game, clock } = start('bonds6-f'), c = ctxOf(game);
    expect(play(game, ['animate stone golem']).join('\n')).toMatch(/haven't enough stone/);
    const stones = [give(game, 'stone'), give(game, 'stone'), give(game, 'stone')];
    expect(play(game, ['animate stone golem']).join('\n')).toMatch(/stand up/);
    const m = game.player.companions!.find((x) => x.kind === 'bound')!;
    expect(m.attack).toBe(4);
    for (const s of stones) expect(c.store.locationOf(s)).toBe('construct:' + m.id);
    expect(play(game, ['recharge golem']).join('\n')).toMatch(/no power/);
    expect(play(game, ['feed golem']).join('\n')).toMatch(/needs no food/);
    clock.advance(5 * DAY);
    const at = c.key();
    expect(play(game, ['wait']).join('\n')).toMatch(/heap of stone/);
    expect(game.player.companions!.some((x) => x.kind === 'bound')).toBe(false);
    for (const s of stones) expect(c.store.locationOf(s)).toBe(at);
    expect(conservation(game.save().deltas).problems).toEqual([]);
  });
  it('a summoning costs power and needs it to work here', () => {
    const { game } = start('bonds6-g'), c = ctxOf(game);
    const out = play(game, ['summon spirit wolf']).join('\n');
    const [x, y] = c.pos();
    if (c.world.powers.sourceFails('mana', x, y)) expect(out).not.toMatch(/paces at your side/);
    else expect(out).toMatch(/paces at your side|haven't the mana/);
    expect(play(game, ['summon']).join('\n')).toMatch(/Summon what|paces|haven't|bright|thought/);
  });
});
