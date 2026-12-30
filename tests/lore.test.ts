/**
 * Lore (stage 5): named artifacts and the mysteries of where they lie, legends
 * and myths, first finders, planted rumours, art, feast days and titles.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play, coreRegistry, coreSystems, trialRegistry } from './lib/helpers.js';
import { createGame, newSave, manualClock, createSecrets, secretKeyFromHex } from '../engine/index.js';
import { conservation } from '../engine/deltas.js';
import { LORE_YEAR, type Artifact } from '../engine/lore.js';
import { restCell, restRegion, heartOf, feastsAt, isFeastOf, titlesIn, cluesFound } from '../systems/lore.js';
import { recordDeed } from '../engine/rumours.js';
import { checkPlayerText } from '../engine/moderation.js';
import { realMsFor } from '../engine/clock.js';
import { worldDay } from '../engine/calendar.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const at = (g: Game, x: number, y: number) => { g.player.pos = [x, y, 0]; g.player.seen[x + ',' + y + ',0'] = 1; };
function woke(seed: string) { const r = newGame(seed); play(r.game, ['look']); return r; }
/** Stand at the heart of the place an artifact was lost. */
function toHeart(g: Game, A: Artifact) { const c = ctxOf(g); const [rx, ry] = restRegion(c, A); const [hx, hy] = heartOf(c, rx, ry); at(g, hx, hy); return [hx, hy] as const; }
/** The nearest settlement square to the start. */
function town(g: Game, ok: (s: { x: number; y: number }) => boolean = () => true) {
  const W = g.world, [sx, sy] = W.start(), [rx, ry] = W.regionCoords(sx, sy);
  for (let r = 0; r < 8; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const s = W.places.settlement(rx + dx, ry + dy);
    if (s && ok(s)) return s;
  }
  throw new Error('no town');
}

describe('named artifacts', () => {
  it('come out of deep history: a pure function of the seed, fixed whatever packs land later', () => {
    const a = newGame('lore-1').game.world.lore.artifacts(5);
    expect(a.length).toBeGreaterThanOrEqual(6);
    expect(newGame('lore-1').game.world.lore.artifacts(5)).toEqual(a);
    expect(newGame('lore-1', { registry: trialRegistry() }).game.world.lore.artifacts(5).map((x) => x.name)).toEqual(a.map((x) => x.name));
    expect(newGame('lore-2').game.world.lore.artifacts(5).map((x) => x.name)).not.toEqual(a.map((x) => x.name));
    for (const A of a) {
      expect(A.def.genres).toContain(A.event.genre);
      expect(A.lostAgo).toBeLessThan(A.event.years);
      expect(newGame('lore-1').game.world.kindDef(A.def.kind).tags).toContain('artifact');
    }
  });

  it('lie where only the server key says, with clues at real addresses, and SEARCH finds each once', () => {
    const { game } = woke('lore-1');
    const c = ctxOf(game), A = game.world.lore.artifacts(5)[0]!;
    const [hx, hy] = toHeart(game, A);
    const heart = play(game, ['look']).join('\n');
    const cell = restCell(c, A)!;
    expect(cell).not.toBeNull();
    const d = Math.max(Math.abs(cell[0] - hx), Math.abs(cell[1] - hy));
    expect(heart).toContain(A.name.replace(/^the /, 'The ') + ' ');
    expect(heart).toContain(d + ' paces');
    // the mark tells the truth: walking that far that way reaches the turned earth
    at(game, cell[0], cell[1]);
    const there = play(game, ['look']).join('\n');
    expect(there).toMatch(/turned over|hollow|hum/);
    expect(cluesFound(c, A)).toBe(2);
    const dug = play(game, ['search']).join('\n');
    expect(dug).toContain('uncover ' + A.name);
    expect(c.store.spawn(A.thing)?.source).toBe('secret:artifact');
    expect(play(game, ['search']).join('\n')).not.toContain('uncover');
    expect(play(game, ['take ' + A.noun.toLowerCase()]).join('\n')).toContain('You take ' + A.name);
    expect(play(game, ['legends ' + A.noun.toLowerCase()]).join('\n')).toContain('You carry it now.');
    expect(c.store.prop('legend:' + A.id, 'provenBy')).toBe(c.player.id);
    expect(conservation(c.store.log).problems).toEqual([]);
  });

  it('need the key: offline the mark is worn and nothing turns up, and another key hides it elsewhere', () => {
    const A0 = newGame('lore-1').game.world.lore.artifacts(5)[0]!;
    const off = createGame(newSave('lore-1', 'tester'), { registry: coreRegistry(), systems: coreSystems, clock: manualClock() });
    play(off, ['look']);
    toHeart(off, A0);
    const seen = play(off, ['look']).join('\n');
    expect(seen).toMatch(/worn|weathered|rubbed/);
    expect(seen).not.toContain('paces');
    const other = createGame(newSave('lore-1', 'tester'), { registry: coreRegistry(), systems: coreSystems, clock: manualClock(), secrets: createSecrets(secretKeyFromHex('b2'.repeat(32)), 'lore-1') });
    play(other, ['look']);
    const { game } = woke('lore-1');
    const cells = game.world.lore.artifacts(5).slice(0, 6).map((A) => { toHeart(game, A); toHeart(other, A); return [restCell(ctxOf(game), A), restCell(ctxOf(other), A)]; });
    expect(cells.some(([p, q]) => p![0] !== q![0] || p![1] !== q![1])).toBe(true);
  });

  it('never lie in a place seen before version 5', () => {
    const { game } = woke('lore-1');
    const c = ctxOf(game), A = game.world.lore.artifacts(5)[1]!;
    expect(restRegion(c, A)).toEqual([A.event.rx, A.event.ry]);
    c.record({ op: 'pin', region: A.event.rx + ',' + A.event.ry, v: 4 }, 'world');
    const moved = restRegion(c, A);
    expect(moved).not.toEqual([A.event.rx, A.event.ry]);
    expect(Math.max(Math.abs(moved[0] - A.event.rx), Math.abs(moved[1] - A.event.ry))).toBe(1);
  });

  it('the star compass points toward the nearest one still lost', () => {
    const { game } = woke('lore-1');
    const c = ctxOf(game), id = 'test:compass';
    c.record({ op: 'spawn', id, kind: 'star compass', at: c.key(), v: c.version, source: 'faucet:test' });
    c.transfer(id, c.key(), c.invKey);
    expect(play(game, ['look']).join('\n')).toMatch(/compass needle (swings to the|points straight down)/);
  });
});

describe('legends and myths', () => {
  it('are told truest where they happened and drift with distance and age', () => {
    const { game } = newGame('lore-1');
    const L = game.world.lore;
    const h = game.world.places.history(5)[0]!;
    const home = L.legendAt(h, h.rx, h.ry)!;
    expect(home.truth).toBe(1);
    expect(home.place).toBe(h.place);
    expect(L.legendAt(h, h.rx + 9, h.ry)).toBeNull();
    let drifted = 0;
    for (const e of game.world.places.history(5)) for (let k = 1; k <= 8; k++) { const l = L.legendAt(e, e.rx + k, e.ry); if (l && l.drifts > 0) drifted++; }
    expect(drifted).toBeGreaterThan(0);
  });
  it('are told in towns, with the patron god\'s myth, and the first finder is remembered', () => {
    const { game } = woke('lore-1');
    const s = town(game);
    at(game, s.x, s.y);
    const told = play(game, ['legends']).join('\n');
    expect(told).toContain('What people tell here');
    expect(told).toContain('Of the gods they say');
    // stand where the old story happened: the first to do so is recorded and told
    const c = ctxOf(game), h = game.world.places.history(5)[0]!;
    const [hx, hy] = heartOf(c, h.rx, h.ry);
    at(game, hx, hy);
    expect(play(game, ['look']).join('\n')).toContain('first in living memory');
    expect(c.store.prop('site:hist:' + h.id, 'firstBy')).toBe(c.player.id);
    expect(play(game, ['look']).join('\n')).not.toContain('You are the first');
  });
});

describe('rumours, art, feasts and titles', () => {
  it('a planted rumour spreads by the rules of news, unsigned and unproven', () => {
    const { game, clock } = woke('lore-1');
    const s = town(game);
    at(game, s.x, s.y);
    expect(play(game, ['spread a rumour that the well is cursed']).join('\n')).toContain('let it slip');
    expect(play(game, ['news']).join('\n')).not.toContain('the well is cursed');
    clock.advance(realMsFor(3 * 60));
    expect(play(game, ['news']).join('\n')).toContain('They say the well is cursed.');
    expect(checkPlayerText('x'.repeat(200), 'rumour', coreRegistry()).ok).toBe(false);
  });
  it('works of art are about real things, and players make and spoil them', () => {
    const { game } = woke('lore-1');
    const s = town(game);
    at(game, s.x, s.y);
    expect(play(game, ['compose a song about the long road']).join('\n')).toContain('You make a song about the long road');
    expect(play(game, ['look']).join('\n')).toMatch(/You made an? (?:(?:rough|fine) )?song here about the long road/);
    play(game, ['deface song']);
    expect(play(game, ['look']).join('\n')).toContain('Someone has spoiled a song here');
    const c = ctxOf(game);
    expect(c.store.log.filter((d) => d.op === 'deed').map((d) => (d as unknown as { act: string }).act)).toEqual(expect.arrayContaining(['compose', 'deface']));
  });
  it('feast days fall on fixed days; on a god\'s feast prayer counts double', () => {
    const { game, clock } = woke('lore-1');
    const s = town(game, (t) => !game.world.powers.sourceFails('faith', t.x, t.y));
    at(game, s.x, s.y);
    const c = ctxOf(game), [rx, ry] = game.world.regionCoords(s.x, s.y);
    const fs = feastsAt(c, rx, ry);
    expect(fs.length).toBeGreaterThan(0);
    const g = game.world.powers.patronAt(rx, ry);
    expect(g).not.toBeNull();
    const f = fs.find((x) => x.god === g!.id)!;
    while (worldDay(clock.now()) % LORE_YEAR !== f.day) clock.advance(realMsFor(24 * 60));
    expect(isFeastOf(c, g!)).toBe(true);
    expect(play(game, ['look']).join('\n')).toContain('Today is ' + f.name);
    expect(play(game, ['pray to ' + g!.name.toLowerCase()]).join('\n')).toContain('feast day');
  });
  it('titles come from the news of your deeds that has reached a place', () => {
    const { game, clock } = woke('lore-1');
    const c = ctxOf(game), [rx, ry] = game.world.regionCoords(...(c.pos().slice(0, 2) as [number, number]));
    expect(titlesIn(c, rx, ry)).toEqual([]);
    recordDeed(c, 'discover', 'a far place');
    recordDeed(c, 'discover', 'another far place');
    clock.advance(realMsFor(3 * 60));
    expect(titlesIn(c, rx, ry).map((t) => t.id)).toContain('pathfinder');
    expect(play(game, ['titles']).join('\n')).toContain('the Pathfinder');
  });
  it('a version 4 game has none of it', () => {
    const { game } = newGame('lore-1', { fixedVersion: 4 });
    play(game, ['look']);
    expect(play(game, ['legends']).join('\n')).toContain('I don\'t know the word');
    expect(game.world.lore.artifacts(5).length).toBeGreaterThan(0);
    expect(play(game, ['search']).join('\n')).not.toContain('uncover');
  });
});
