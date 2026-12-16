/**
 * Version 39 (round 14, Joseph: "increase encounters so there are more fights"): the wild holds more creatures that
 * fight, on a stream of their own, never in a sanctuary; one that turns on you says so plainly; and a badly hurt
 * player where something that fights lives close by is offered the way to a nearby town to mend.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { HOSTILE, WILDS, WILDS_V } from '../engine/creatures.js';
import { exposed } from '../systems/survival.js';
import type { GameContext } from '../engine/game.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
const fighters = (c: GameContext) => {
  let n = 0, safe = 0;
  for (let x = -40; x <= 40; x++) for (let y = -40; y <= 40; y++) for (const L of c.creatures.lairsAt(x, y, 0)) {
    if (!HOSTILE.has(L.def.behaviour)) continue;
    n++;
    if (c.world.lawAt(x, y) === 'sanctuary') safe++;
  }
  return { n, safe };
};

describe('version 39: more fights in the wild', () => {
  it('gates at 39', () => {
    expect(WILDS_V).toBe(39);
    expect(WILDS).toBeGreaterThan(1);
  });

  it('new regions hold well over twice the creatures that fight, never in a sanctuary', () => {
    for (const seed of ['wilds-1', 'wilds-2']) {
      const now = newGame(seed), old = newGame(seed, { fixedVersion: WILDS_V - 1 });
      play(now.game, ['look']); play(old.game, ['look']);
      const a = fighters(ctx(now.game)), b = fighters(ctx(old.game));
      expect(a.n, seed).toBeGreaterThan(b.n * 2);
      expect(a.safe, seed).toBe(0);
    }
  });

  it('badly hurt beside a lair, with a town near, the offer is the way to the town', () => {
    let tried = 0;
    for (const seed of ['wilds-1', 'wilds-2', 'wilds-3', 'wilds-4']) {
      const { game } = newGame(seed);
      const c = ctx(game);
      play(game, ['look']);
      const [sx, sy] = c.pos();
      const towns = c.world.places.near(sx, sy, 6).filter((e) => e.type === 'settlement');
      for (const t of towns) {
        for (let dx = -8; dx <= 8 && !tried; dx++) for (let dy = -8; dy <= 8 && !tried; dy++) {
          const x = t.x + dx, y = t.y + dy, rm = c.world.room(x, y, 0);
          if (!rm.exists || rm.settlement || c.calendar.hazardAt(x, y, 0)) continue;
          if (c.creatures.creaturesAt(x, y, 0, c.clock.now()).length) continue;
          game.player.pos = [x, y, 0];
          if (!exposed(c)) continue;
          game.player.seen[t.x + ',' + t.y + ',0'] = 1;
          const b = c.player.body!;
          b.hp = 1; b.hunger = 0; b.thirst = 0; b.fatigue = 0;
          const out = game.command('look');
          const say = out.lines.filter((l) => l.t === 'suggest').map((l) => l.s).join(' ');
          if (/isn't safe to rest here/.test(say)) { tried++; expect(say).toMatch(/You could try: (?:go (?:north|south|east|west)|travel to [^.]+)\./); }
        }
        if (tried) break;
      }
      if (tried) break;
    }
    expect(tried).toBe(1);
  });
});

describe('version 39 goals', () => {
  it('asks for a second trade, a sixth song and craft 6, and keeps every step id before them', async () => {
    const { stepsFor, GOALS_39, SECOND_LEVEL, SUNG_DEEDS_39, HAND_LEVEL_39 } = await import('../systems/destiny.js');
    const s = stepsFor(GOALS_39), old = stepsFor(GOALS_39 - 1);
    expect([SECOND_LEVEL, SUNG_DEEDS_39, HAND_LEVEL_39]).toEqual([6, 6, 6]);
    expect(s.skill.steps.map((x) => x.id)).toEqual([...old.skill.steps.map((x) => x.id), 'second']);
    expect(s.renown.steps.map((x) => x.id)).toEqual([...old.renown.steps.map((x) => x.id), 'six']);
    expect(s.artistry.steps.map((x) => x.id)).toEqual(old.artistry.steps.map((x) => x.id));
    expect(s.artistry.steps.at(-1)!.word).toContain('craft 6');
    expect(stepsFor(38)).toBe(old);
  });
});
