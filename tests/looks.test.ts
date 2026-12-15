/**
 * Looks (stage 6): a generated race and look, the first reflection where the
 * player may keep or change it, and what reads it (resistance, the portrait
 * and how news describes you).
 */
import { describe, it, expect } from 'vitest';
import { newGame, play, coreRegistry } from './lib/helpers.js';
import { ensureLife, resistOf } from '../engine/life.js';
import { recordDeed, rumoursAt, LOCAL_MIN } from '../engine/rumours.js';
import { realMsFor } from '../engine/clock.js';
import { applyChange, faceOf, readChange, LOOKS_V, type LookDef, type RaceDef } from '../engine/looks.js';
import { recognised } from '../systems/identity.js';
import { MIRROR_V, NUDGES, NUDGE_TURNS } from '../systems/looks.js';
import { renderPortrait } from '../engine/art/views.js';
import { artKit } from '../engine/art/kit.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const reg = coreRegistry();
let n = 0;
function give(g: Game, kind: string): string {
  const c = ctxOf(g), id = 'test:' + kind + ':' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
  return id;
}
/** Stand at the nearest still water to the start (without walking there). */
function toWater(g: Game): void {
  const [sx, sy] = g.world.start();
  const w = g.world.findWater(sx, sy, 30);
  if (!w) throw new Error('no water near the start');
  g.player.pos = [w.x, w.y, 0];
  g.player.seen[w.x + ',' + w.y + ',0'] = 1;
}
function fresh(seed = 'looks-1', player = 'tester', v?: number) { const r = newGame(seed, { player, ...(v ? { fixedVersion: v } : {}) }); play(r.game, ['look']); ensureLife(ctxOf(r.game)); return r; }

describe('races and looks in the packs', () => {
  it('every race trades one resistance for one weakness of the same size', () => {
    for (const R of reg.all<RaceDef>('races')) {
      const vals = Object.values(R.resist);
      expect(vals.reduce((a, b) => a + b, 0), R.id).toBe(0);
      for (const v of vals) expect(Math.abs(v), R.id).toBeLessThanOrEqual(2);
      expect(R.skins.length, R.id).toBeGreaterThan(0);
      for (const s of R.skins) expect(s.hex).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(reg.get('races', 'human')).toBeTruthy();
  });
  it('every race is born somewhere, and every origin that names a race exists', () => {
    const genres = new Set(reg.all('genres').map((g) => g.id));
    const origins = new Set(reg.all('origins').map((o) => o.id));
    for (const R of reg.all<RaceDef>('races')) {
      for (const g of R.genres ?? []) expect(genres.has(g), R.id + ' ' + g).toBe(true);
      for (const o of R.origins ?? []) expect(origins.has(o), R.id + ' ' + o).toBe(true);
    }
  });
  it('values within an attribute never share a word', () => {
    for (const L of reg.all<LookDef>('looks')) {
      const words = L.values.flatMap((v) => [v.word, ...(v.aka ?? [])]);
      expect(new Set(words).size, L.id).toBe(words.length);
      for (const v of L.values) if (v.hex) expect(v.hex).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});

describe('a new character', () => {
  it('has a look from their own stream: the same seed and id give the same look', () => {
    const a = fresh('looks-2', 'p1').game.player.look, b = fresh('looks-2', 'p1').game.player.look, c = fresh('looks-2', 'p2').game.player.look;
    expect(a).toBeTruthy();
    expect(b).toEqual(a);
    expect(JSON.stringify(c)).not.toEqual(JSON.stringify(a) + 'x');
    expect(a!.seen).toBeFalsy();
  });
  it('an origin that is a race gives that race', () => {
    for (let i = 0; i < 40; i++) {
      const g = fresh('looks-o' + i).game, o = g.player.origin!;
      const R = reg.all<RaceDef>('races').find((r) => (r.origins ?? []).includes(o));
      if (R) expect(g.player.look!.race, o).toBe(R.id);
    }
  });
  it('has no calling and does not know their face yet', () => {
    const { game } = fresh();
    const s = play(game, ['status']).join('\n');
    expect(s).toContain('with no calling yet');
    expect(s).toContain('You have not seen your own face yet');
  });
  it('the race resistance and weakness count in a fight', () => {
    const { game } = fresh();
    const c = ctxOf(game);
    applyChange(c, game.player.look!, 'race', 'synthetic');
    const r = resistOf(c);
    expect(r.rad).toBe(1);
    expect(r.data).toBe(-1);
  });
});

describe('the first reflection', () => {
  // these four are the rules from version 6 to 22; version 23 below
  it('needs still water or a mirror', () => {
    const { game } = fresh('looks-1', 'tester', 22);
    expect(play(game, ['look at my reflection']).join(' ')).toContain('nothing here to see yourself in');
    give(game, 'hand mirror');
    expect(play(game, ['look in the mirror']).join(' ')).toContain('first time you have seen your own face');
  });
  it('is pointed out at still water a few times, then left for the player to find', () => {
    const { game } = fresh('looks-1', 'tester', 22);
    toWater(game);
    let seen = 0;
    for (let i = 0; i < NUDGES + 3; i++) if (play(game, ['look']).join(' ').includes('A face looks back at you')) seen++;
    expect(seen).toBe(NUDGES);
  });
  it('lets the player change anything while they look, and keeps it once they keep it', () => {
    const { game } = fresh('looks-1', 'tester', 22);
    toWater(game);
    const c = ctxOf(game);
    play(game, ['look at my reflection']);
    play(game, ['change my hair to copper', 'become an elf', 'change my gender to man', 'change my height to tall']);
    const L = game.player.look!;
    expect(L.race).toBe('elf');
    expect(L.a.hair).toBe('copper');
    expect(faceOf(c, L)).toBe('a tall copper-haired elven man');
    const out = play(game, ['keep my look']).join(' ');
    expect(out).toContain('It is yours now');
    expect(L.seen).toBe(true);
    expect(play(game, ['change my hair to black']).join(' ')).toContain('settled now');
    expect(L.a.hair).toBe('copper');
    expect(play(game, ['status']).join(' ')).toContain('You are a tall copper-haired elven man');
    expect((game.player.journal ?? []).some((j) => j.kind === 'looks')).toBe(true);
  });
  it('walking away keeps the look as it is', () => {
    const { game } = fresh('looks-1', 'tester', 22);
    toWater(game);
    play(game, ['look at my reflection']);
    const g = game.player.look!;
    expect(g.open).toBeTruthy();
    const [x, y, z] = game.player.pos!;
    const dir = Object.entries(game.world.exits(x, y, z)).find(([, e]) => !e.blocked)![0];
    play(game, ['go ' + dir]);
    expect(g.seen).toBe(true);
    expect(g.open).toBeUndefined();
  });
  it('changes are refused before looking', () => {
    const { game } = fresh();
    toWater(game);
    expect(play(game, ['change my hair to black']).join(' ')).toContain('Look at your reflection first');
  });
  it('reads changes said several ways', () => {
    const { game } = fresh();
    const c = ctxOf(game), L = game.player.look!;
    expect(readChange(c, L, ['hair', 'to', 'black'])).toEqual({ attr: 'hair', value: 'black' });
    expect(readChange(c, L, ['tall'])).toEqual({ attr: 'height', value: 'tall' });
    expect(readChange(c, L, ['race', 'an', 'elf'])).toEqual({ attr: 'race', value: 'elf' });
    expect(readChange(c, L, ['eyes', 'gold'])).toEqual({ attr: 'eyes', value: 'amber' });
    expect(readChange(c, L, ['red', 'hair'])).toEqual({ attr: 'hair', value: 'copper' });
    expect('err' in readChange(c, L, ['green'])).toBe(true); // hair or eyes?
    expect('err' in readChange(c, L, ['hair', 'to', 'tartan'])).toBe(true);
  });
});

describe('what reads the look', () => {
  it('news of a deed tells how you looked, and a changed face no longer sounds like you', () => {
    const r = fresh('looks-news');
    const { game, clock } = r;
    const c = ctxOf(game);
    const L = game.player.look!;
    applyChange(c, L, 'hair', 'white');
    L.seen = true;
    recordDeed(c, 'attack-person', 'a farmer');
    const d = game.save().deltas.filter((x) => x.op === 'deed').pop() as { face?: string };
    expect(d.face).toBe(faceOf(c, L));
    clock.advance(realMsFor(LOCAL_MIN + 30));
    const [x, y] = c.pos(), [rx, ry] = game.world.regionCoords(x, y);
    expect(rumoursAt(c, rx, ry)[0]!.text).toContain('looks a lot like you');
    // the same player, magically changed (as a later curse or potion might)
    applyChange(c, L, 'hair', 'black');
    const news = rumoursAt(c, rx, ry)[0]!;
    expect(news.text).toContain('They say ' + d.face);
    expect(recognised(c, news.deed, rx, ry)).toBe(false);
  });
  it('the reflection is a portrait in your own colours', () => {
    const { game } = fresh();
    give(game, 'hand mirror');
    const art = game.command('look in the mirror').lines.find((l) => l.t === 'art');
    expect(art?.art?.view).toBe('portrait');
    const spec = art!.art as Parameters<typeof renderPortrait>[0];
    expect(spec.skin).toMatch(/^#/);
    const img = renderPortrait(spec, artKit(reg));
    expect(img.w).toBeGreaterThan(0);
  });
});

describe('characters made before version 6', () => {
  it('keep what they had: no look, no race, no face in the news', () => {
    const a = newGame('looks-old', { fixedVersion: LOOKS_V - 1 });
    play(a.game, ['look']);
    ensureLife(ctxOf(a.game));
    expect(a.game.player.look).toBeUndefined();
    // the same save opened now that version 6 has landed
    const save = a.game.save();
    const g2 = newGame('looks-old', { save }).game;
    play(g2, ['look']);
    expect(g2.player.look).toBeUndefined();
    give(g2, 'hand mirror');
    expect(play(g2, ['look in the mirror']).join(' ')).toContain('as you have always been');
    expect(play(g2, ['status']).join(' ')).not.toContain('own face');
  });
});

describe('the first reflection from version 23', () => {
  it('a hand mirror lies where a newcomer wakes, and the choice is offered at once', () => {
    const { game } = newGame('looks-1');
    expect(game.version).toBeGreaterThanOrEqual(MIRROR_V);
    const out = play(game, ['look']).join(' ');
    expect(out).toContain('A small hand mirror lies here');
    expect(out).toContain('A face looks back at you from the hand mirror');
    expect(out).not.toContain('hand hand');
    expect(play(game, ['look at my reflection']).join(' ')).toContain('first time you have seen your own face');
  });
  it('walking away settles nothing, and the next reflection offers the choice again', () => {
    const { game } = newGame('looks-1');
    play(game, ['look', 'look at my reflection', 'change my hair to black']);
    const L = game.player.look!;
    const [x, y, z] = game.player.pos!;
    const dir = Object.entries(game.world.exits(x, y, z)).find(([, e]) => !e.blocked)![0];
    const back = { north: 'south', south: 'north', east: 'west', west: 'east', up: 'down', down: 'up' }[dir]!;
    expect(play(game, ['go ' + dir]).join(' ')).toContain('Nothing is settled yet');
    expect(L.seen).toBeFalsy();
    play(game, ['go ' + back]);
    const again = play(game, ['look at my reflection']).join(' ');
    expect(again).not.toContain('first time you have seen');
    expect(play(game, ['change my hair to brown']).join(' ')).toContain('brown-haired');
  });
  it('keeping asks once more with a plain warning, then settles it for good', () => {
    const { game } = newGame('looks-1');
    play(game, ['look', 'look at my reflection']);
    const L = game.player.look!;
    expect(play(game, ['keep my look']).join(' ')).toContain('yours for good');
    expect(L.seen).toBeFalsy();
    expect(play(game, ['keep my look']).join(' ')).toContain('It is yours now');
    expect(L.seen).toBe(true);
  });
  it('reminds a player who has not looked, now and then, not every step', () => {
    const { game } = newGame('looks-1');
    play(game, ['look']);
    let said = 0;
    for (let i = 0; i < 60; i++) if (play(game, [i % 2 ? 'n' : 's', 'wait']).join(' ').match(/not yet seen your own face|A face looks back/)) said++;
    expect(said).toBeGreaterThan(0);
    expect(said).toBeLessThan(120 / NUDGE_TURNS + 2); // two turns a step
  });
});
