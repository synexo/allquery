/**
 * Making (stage 5): alchemy by properties, recipe discovery, side effects and
 * habits, recipe cards, cures by brew, prayer and patch, quarantine, changed
 * bodies, building, farming, homes, transports, ecology and disasters.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { realMsFor } from '../engine/clock.js';
import { worldDay } from '../engine/calendar.js';
import { conservation } from '../engine/deltas.js';
import { statsOf } from '../engine/body.js';
import { ensureLife } from '../engine/life.js';
import { brewFor, propsOf, styleHere, quarantineAt, HABIT_AT, CRAVE_DAYS, QUARANTINE_AFTER, type BrewDef } from '../systems/alchemy.js';
import { mutate } from '../systems/changes.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const at = (g: Game, x: number, y: number) => { g.player.pos = [x, y, 0]; g.player.seen[x + ',' + y + ',0'] = 1; };
function woke(seed: string, opts: Parameters<typeof newGame>[1] = {}) { const r = newGame(seed, opts); play(r.game, ['look']); return r; }
let n = 0;
function give(g: Game, kind: string): string {
  const c = ctxOf(g), id = 'test:' + kind + ':' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
  return id;
}
const day = () => realMsFor(24 * 60);

describe('alchemy', () => {
  it('any ingredients whose properties cover a rule make its brew; recipes are found by trying and go in the journal', () => {
    const { game } = woke('alch-1');
    const c = ctxOf(game);
    give(game, 'emberroot'); give(game, 'glue-moss'); give(game, 'flask');
    expect(propsOf(c, c.thing(c.inventory().find((o) => o.kind === 'emberroot')!.id)!)).toContain('warming');
    const out = play(game, ['brew emberroot and glue-moss']).join('\n');
    const B = c.registry.require<BrewDef>('brews', 'salve');
    const name = B.makes[styleHere(c)]!;
    expect(out, out).toContain(name);
    expect(c.inventory().some((o) => o.kind === name)).toBe(true);
    expect(c.player.brews).toContain('salve');
    expect((c.player.journal ?? []).some((j) => j.kind === 'recipe' && j.text.includes('warming and binding'))).toBe(true);
    // once known, the brew can be asked for by name and the ingredients are found for you
    give(game, 'emberroot'); give(game, 'glue-moss');
    expect(play(game, ['brew salve']).join('\n')).toContain(name);
    // nothing that fits: sludge, and the ingredients are spent
    give(game, 'dreamleaf'); give(game, 'emberroot');
    expect(play(game, ['brew dreamleaf and emberroot']).join('\n')).toContain('sludge');
    expect(conservation(c.store.log).problems).toEqual([]);
  });

  it('the most demanding rule wins and leftover properties become side effects', () => {
    const { game } = woke('alch-2');
    const c = ctxOf(game);
    expect(brewFor(c, ['calming', 'volatile'])?.id).toBe('sleep');
    expect(brewFor(c, ['corrosive', 'luminous', 'volatile'])).not.toBeNull();
    give(game, 'flask'); give(game, 'emberroot'); give(game, 'glue-moss'); give(game, 'puffball');
    play(game, ['brew emberroot and glue-moss and puffball']);
    const made = c.inventory().find((o) => o.tags.includes('brew'))!;
    const meta = c.store.prop(made.id, 'brew') as { sides: string[] };
    expect(made).toBeTruthy();
    expect(meta.sides.length).toBeGreaterThan(0);
    const b = ensureLife(c);
    b.hp = 5;
    const out = play(game, ['drink ' + made.name]).join('\n');
    expect(out).toContain('You drink');
    expect(out.length).toBeGreaterThan(20);
  });

  it('habit-forming brews are needed after a few doses, and a purge clears the craving', () => {
    const { game, clock } = woke('alch-3');
    const c = ctxOf(game);
    const B = c.registry.require<BrewDef>('brews', 'tonic');
    for (let i = 0; i < HABIT_AT; i++) { give(game, B.makes[styleHere(c)]!); play(game, ['drink ' + B.makes[styleHere(c)]!]); }
    expect(c.player.habits?.tonic?.n).toBe(HABIT_AT);
    clock.advance(day() * (CRAVE_DAYS + 0.5));
    const b = ensureLife(c);
    play(game, ['wait']);
    expect(b.stamina).toBeLessThanOrEqual(Math.ceil(statsOf(c.registry, c.player).body * 2 + 10));
    const P = c.registry.require<BrewDef>('brews', 'purge');
    give(game, P.makes[styleHere(c)]!);
    expect(play(game, ['drink ' + P.makes[styleHere(c)]!]).join('\n')).toContain('craving');
    expect(Object.keys(c.player.habits ?? {})).toEqual([]);
  });

  it('a recipe card shares a brew: written by one who knows it, studied by one who doesn\'t', () => {
    const { game } = woke('alch-4');
    const c = ctxOf(game);
    c.player.brews = ['remedy'];
    give(game, 'note');
    expect(play(game, ['scribe remedy']).join('\n')).toContain('write out');
    const card = c.inventory().find((o) => o.kind === 'recipe card')!;
    expect(c.store.prop(card.id, 'teaches-brew')).toBe('remedy');
    c.player.brews = [];
    expect(play(game, ['learn from card']).join('\n')).toContain('by heart');
    expect(c.player.brews).toContain('remedy');
  });

  it('thrown brews do their work: a flash drives a creature off', () => {
    const { game } = woke('alch-5');
    const c = ctxOf(game);
    // find a room with a creature
    const [sx, sy] = game.world.start();
    let found = false;
    for (let r = 3; r < 40 && !found; r++) for (let dx = -r; dx <= r && !found; dx++) for (const dy of [-r, r]) {
      const k = c.creatures.creaturesAt(sx + dx, sy + dy, 0, c.clock.now());
      if (k.length) { at(game, sx + dx, sy + dy); found = true; break; }
    }
    expect(found).toBe(true);
    const B = c.registry.require<BrewDef>('brews', 'flash');
    give(game, B.makes[styleHere(c)]!);
    const k = c.creatures.creaturesAt(...c.pos(), c.clock.now())[0]!;
    const out = play(game, ['throw ' + B.makes[styleHere(c)]! + ' at ' + k.def.word]).join('\n');
    expect(out).toContain('bolts');
    expect(c.store.prop(k.id, 'held')).toBeTruthy();
  });
});

describe('cures and quarantine', () => {
  it('a remedy cures an illness and the cure goes in the journal', () => {
    const { game } = woke('cure-1');
    const c = ctxOf(game);
    c.player.sick = { disease: 'grey-cough', since: c.clock.now(), until: c.clock.now() + day() * 5 };
    const B = c.registry.require<BrewDef>('brews', 'remedy');
    give(game, B.makes[styleHere(c)]!);
    expect(play(game, ['drink ' + B.makes[styleHere(c)]!]).join('\n')).toContain('lifts');
    expect(c.player.sick).toBeUndefined();
    expect((c.player.journal ?? []).some((j) => j.kind === 'cure')).toBe(true);
  });

  it('a realm shuts its towns to the sick while an epidemic it started rages at its seat', () => {
    // search realms near the start for a version 5 outbreak, then stand outside one of its towns
    let hit: { seed: string; rx: number; ry: number; d: number } | null = null;
    for (let s = 0; s < 6 && !hit; s++) {
      const { game } = woke('quarantine-' + s);
      const c = ctxOf(game), W = game.world, [sx, sy] = W.start(), [srx, sry] = W.regionCoords(sx, sy);
      for (let d = 0; d < 400 && !hit; d += 3) for (let dx = -6; dx <= 6 && !hit; dx++) for (let dy = -6; dy <= 6 && !hit; dy++) {
        const rx = srx + dx, ry = sry + dy;
        if (W.places.settlement(rx, ry) && quarantineAt(c, rx, ry, d)) hit = { seed: 'quarantine-' + s, rx, ry, d };
      }
    }
    expect(hit).not.toBeNull();
    const { game, clock } = woke(hit!.seed);
    const c = ctxOf(game);
    clock.advance(day() * (hit!.d - worldDay(c.clock.now())) + realMsFor(60));
    const q = quarantineAt(c, hit!.rx, hit!.ry, worldDay(c.clock.now()))!;
    expect(worldDay(c.clock.now())).toBeGreaterThanOrEqual(q.since + QUARANTINE_AFTER);
    const S = game.world.places.settlement(hit!.rx, hit!.ry)!;
    // stand just outside a town cell, sick, and try to walk in
    let tried = false;
    for (const cell of S.cells) {
      const [x, y] = cell.split(',').map(Number) as [number, number];
      for (const [ox, oy] of [[x, y - 1], [x, y + 1], [x - 1, y], [x + 1, y]] as [number, number][]) {
        if (S.cells.includes(ox + ',' + oy) || !game.world.room(ox, oy, 0).exists) continue;
        const ex = game.world.exits(ox, oy, 0);
        const d = Object.keys(ex).find((k) => ex[k]!.to && ex[k]!.to![0] === x && ex[k]!.to![1] === y);
        if (!d) continue;
        at(game, ox, oy);
        c.player.sick = { disease: q.outbreak.disease.id, since: c.clock.now(), until: c.clock.now() + day() * 5 };
        const out = play(game, ['go ' + d]).join('\n');
        expect(out).toContain('turns you back');
        expect(game.player.pos!.slice(0, 2)).toEqual([ox, oy]);
        // sneaking, you may slip in (or be fined for it)
        c.player.sneaking = true;
        const sneak = play(game, ['go ' + d]).join('\n');
        expect(game.player.pos!.slice(0, 2)).toEqual([x, y]);
        expect(sneak).toMatch(/unseen|against the law/);
        tried = true; break;
      }
      if (tried) break;
    }
    expect(tried).toBe(true);
    expect(play(game, ['laws']).join('\n')).toBeTruthy();
  });
});

describe('changed bodies', () => {
  it('a mutation changes stats or tags, and never pushes out a part someone paid for', () => {
    const { game } = woke('body-1');
    const c = ctxOf(game);
    ensureLife(c);
    const before = JSON.stringify(statsOf(c.registry, c.player));
    const out = mutate(c, 'brew').map((l) => l.s).join('\n');
    expect(Object.keys(c.player.parts ?? {}).length).toBe(1);
    expect(out.length).toBeGreaterThan(0);
    expect(play(game, ['body']).join('\n')).toContain('You have');
    c.player.parts = { arm: 'cyber-arm', eyes: 'optic-implant', skin: 'dermal-plating', legs: 'sprint-legs', lungs: 'filter-lungs', mind: 'lingo-chip' };
    mutate(c, 'brew');
    expect(c.player.parts.arm).toBe('cyber-arm');
    expect(statsOf(c.registry, c.player).body).toBeGreaterThanOrEqual(JSON.parse(before).body);
  });
});
