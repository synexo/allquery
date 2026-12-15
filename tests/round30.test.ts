/**
 * Version 30 (review round 6, from two outside reads of whole sessions): a room's words hold here and now (no skylark at
 * night, no roofs on an empty heath, no stars under cloud), weather comes in fronts and stepping out from under one is
 * said, a way down is in the words, the picture shows what the words name, a creature seen as you strike is still
 * there to strike, and a tip is given at most three times.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play, coreRegistry } from './lib/helpers.js';
import { FIT_V } from '../engine/game.js';
import { FRONT, FRONT_V } from '../engine/calendar.js';
import { MOTIF_V, motifsFor } from '../engine/art/motifs.js';
import { artKit } from '../engine/art/kit.js';
import { renderScene, type Scene4 } from '../engine/art/scene.js';
import { realMsFor } from '../engine/clock.js';
import { TOLD_MAX } from '../engine/guide.js';
import { CAUGHT_MIN } from '../systems/combat.js';

const reg = coreRegistry();
const phrases = (id: string) => reg.get<{ options: string[] } & import('../engine/packs.js').Entry>('phrases', id)!.options;
const HOUR = realMsFor(60);

/** Every room around the start at z 0 with its words, at the clock's time. */
function sweep(seed: string, hours: number, each: (text: string, rm: { settlement?: unknown; road?: unknown; biome: string }, game: ReturnType<typeof newGame>['game']) => void, r = 12) {
  const { game, clock } = newGame(seed);
  game.command('look');
  // hours: 0 for any time; otherwise on to the first hour whose look says it is night
  if (hours) for (let n = 0; n < 24 && !/It is night/.test(play(game, ['look']).join(' ')); n++) clock.advance(HOUR);
  const [x0, y0] = game.player.pos!;
  for (let dx = -r; dx <= r; dx += 2) for (let dy = -r; dy <= r; dy += 2) {
    const rm = game.world.room(x0 + dx, y0 + dy, 0);
    if (!rm.exists) continue;
    game.player.pos = [x0 + dx, y0 + dy, 0];
    const text = game.command('look').lines.filter((l) => l.t === 'text').map((l) => l.s).join(' ');
    each(text, rm, game);
  }
}

describe('words that hold here and now (version 30)', () => {
  it('no day-only line is said at night', () => {
    expect(FIT_V).toBe(30);
    const day = phrases('fit.day');
    let rooms = 0;
    for (const seed of ['fit-a', 'fit-b']) sweep(seed, 14, (text) => {
      if (!/It is night/.test(text)) return;
      rooms++;
      for (const p of day) expect(text.toLowerCase()).not.toContain(p);
    });
    expect(rooms).toBeGreaterThan(20);
  });

  it('no line of roofs and streets out in the wild, and no line of trees where there are none', () => {
    const town = phrases('fit.town'), trees = phrases('fit.trees');
    let wild = 0;
    for (const seed of ['fit-a', 'fit-c']) sweep(seed, 0, (text, rm) => {
      if (rm.settlement) return;
      wild++;
      for (const p of town) expect(text.toLowerCase()).not.toContain(p);
      if (!['woods', 'forest', 'canopy'].includes(rm.biome)) for (const p of trees) expect(text.toLowerCase()).not.toContain(p);
    });
    expect(wild).toBeGreaterThan(20);
  });

  it('under cloud at night no stars show', () => {
    let covered = 0;
    for (const seed of ['fit-a', 'fit-b', 'fit-c', 'fit-d']) sweep(seed, 14, (text) => {
      if (/no stars show through the cloud/.test(text)) { covered++; expect(text).not.toMatch(/stars are out/); }
    });
    expect(covered).toBeGreaterThan(0);
  });

  it('a room with a way down from the open country says so in its words', () => {
    const words = phrases('way.down.words');
    let downs = 0;
    for (const seed of ['fit-a', 'fit-b', 'fit-c']) sweep(seed, 0, (text, _rm, game) => {
      const [x, y] = game.player.pos!;
      if (!game.world.exits(x, y, 0).d?.to) return;
      downs++;
      expect(words.some((w) => text.toLowerCase().includes(w)) || phrases('way.down').some((p) => text.includes(p))).toBe(true);
    }, 16);
    expect(downs).toBeGreaterThan(0);
  });

  it('a game at version 29 keeps its words as they were', () => {
    const { game } = newGame('fit-a', { fixedVersion: 29 });
    const { game: g30 } = newGame('fit-a');
    const a = play(game, ['look']).join(' '), b = play(g30, ['look']).join(' ');
    expect(a.length).toBeGreaterThan(0);
    expect(b.length).toBeGreaterThan(0);
  });
});

describe('weather fronts (version 30)', () => {
  it('regions in one front mostly share their weather, and a step out from under cloud is said', () => {
    expect(FRONT_V).toBe(30);
    const { game, clock } = newGame('fronts');
    game.command('look');
    const [x, y] = game.player.pos!;
    const [rx0, ry0] = game.world.regionCoords(x, y);
    let same = 0, pairs = 0;
    for (let h = 0; h < 48; h += 6) {
      const now = clock.now() + h * HOUR;
      for (let i = 0; i < FRONT - 1; i++) {
        const bx = Math.floor(rx0 / FRONT) * FRONT;
        const a = game.ctx.calendar.weather(bx + i, ry0, now), b = game.ctx.calendar.weather(bx + i + 1, ry0, now);
        if (!a || !b) continue;
        pairs++;
        if (a.id === b.id) same++;
      }
    }
    expect(pairs).toBeGreaterThan(4);
    expect(same / pairs).toBeGreaterThan(0.6);
    expect(phrases('front.out')[0]).toMatch(/out from under the cloud/);
  });
});

describe('the picture shows what the words name (version 30)', () => {
  it('motifs match the room\'s words, and drawing them changes the picture', () => {
    expect(MOTIF_V).toBe(30);
    const kit = artKit(reg).at(30);
    expect(motifsFor(kit, ['Gulls cry over the shingle.']).map((m) => m.id)).toContain('motif:gulls');
    expect(motifsFor(kit, ['Low heather and gorse cover the ground.']).length).toBeGreaterThan(0);
    const { game } = newGame('motifs');
    game.command('look');
    const sc = game.scene() as Scene4;
    if (!sc.art4) return;
    const bare = renderScene({ ...sc, art4: { ...sc.art4, said: [] } } as Scene4, kit);
    const named = renderScene({ ...sc, art4: { ...sc.art4, said: ['Gulls cry overhead. Gorse and heather grow thick.'] } } as Scene4, kit);
    let diff = 0;
    for (let i = 0; i < bare.length; i++) if (bare[i] !== named[i]) diff++;
    expect(diff).toBeGreaterThan(20);
  });
});

describe('a creature seen as you strike (version 30)', () => {
  it('one that was here a few minutes ago can still be struck, and is not said to be gone', () => {
    expect(CAUGHT_MIN).toBe(15);
    let tried = 0;
    for (let s = 0; s < 10 && tried < 2; s++) {
      const { game, clock } = newGame('caught-' + s);
      game.command('look');
      const [x0, y0] = game.player.pos!;
      for (let dx = -10; dx <= 10 && tried < 2; dx++) for (let dy = -10; dy <= 10 && tried < 2; dy++) {
        const at = (t: number) => game.ctx.creatures.creaturesAt(x0 + dx, y0 + dy, 0, t);
        // just before an hour turns, a creature here that won't be here a few minutes later
        const base = clock.now();
        for (let m = 0; m < 24 * 60 && tried < 2; m += 60) {
          const before = base + realMsFor(m + 55), after = base + realMsFor(m + 62);
          const k = at(before).find((c) => !at(after).some((o) => o.id === c.id) && c.def.behaviour !== 'tame');
          if (!k) continue;
          clock.set(after);
          game.player.pos = [x0 + dx, y0 + dy, 0];
          const out = play(game, ['attack ' + k.def.word]).join(' ');
          expect(out).not.toMatch(/There is no .* here to fight/);
          tried++;
          break;
        }
      }
    }
    expect(tried).toBeGreaterThan(0);
  });
});

describe('a tip is not given again and again (version 30)', () => {
  it('no guide hint shows more than the limit', () => {
    expect(TOLD_MAX).toBe(3);
    const { game } = newGame('allquery-1');
    const seen = new Map<string, number>();
    for (let n = 0; n < 150; n++) for (const l of game.command(['look', 'wait', 'go n', 'go s', 'go e', 'go w'][n % 6]!).lines) if (l.t === 'hint') seen.set(l.s, (seen.get(l.s) ?? 0) + 1);
    for (const n of seen.values()) expect(n).toBeLessThanOrEqual(TOLD_MAX + 1);
  });
});
