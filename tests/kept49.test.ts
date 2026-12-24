/**
 * Version 49, round 28: issue #296, a job's own thing (a smuggled parcel) is never offered for sale, nor handed to someone
 * else as what their job wants; issue #300, below ground with a job only left to hand over at home, the way up is the
 * offer (round 28 went deeper with a pre-war chip in hand, its hints swinging between down and up).
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { KEPT_V, UP_HOME_V, UP_WAY_V } from '../systems/quests.js';
import { SPARE_V, sellPrice, shopOf } from '../systems/town.js';
import { whereabouts } from '../engine/schedule.js';
import { nextHooks } from '../engine/next.js';
import { ensureLife } from '../engine/life.js';
import type { GameContext } from '../engine/game.js';
import type { KindDef } from '../engine/types.js';
import type { QuestRecord } from '../engine/body.js';
import type { Line } from '../engine/systems.js';

const ctx = (game: unknown) => (game as { ctx: GameContext }).ctx;
const text = (ls: Line[]) => ls.map((l) => l.s).join(' ');
const taps = (ls: Line[]) => ls.flatMap((l) => l.opts ?? []);

function atKeeper(seed: string, fixedVersion?: number) {
  const { game } = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(game, ['look']);
  const c = ctx(game), [sx, sy] = c.pos();
  for (let r = 0; r <= 12; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const a = c.world.room(sx + dx, sy + dy, 0).actor;
    if (!a || !shopOf(c, a) || whereabouts(c.registry, a.person, c.phase()) !== 'work') continue;
    c.player.pos = [sx + dx, sy + dy, 0];
    c.player.seen[c.key()] = 1;
    return { game, c, a, S: shopOf(c, a)! };
  }
  return null;
}
const sales = (c: GameContext) => nextHooks.map((h) => h(c, null)).filter((o) => o?.cmd.startsWith('sell ')).map((o) => o!.cmd);

/** A keeper who would buy a thing the player carries, which is also a smuggling job's parcel. */
function parcelAtKeeper(fixedVersion?: number) {
  for (const seed of ['sell-1', 'sell-2', 'sell-3', 'sell-4', 'sell-5']) {
    const k = atKeeper(seed, fixedVersion);
    if (!k) continue;
    const { c, a, S } = k;
    const kinds = c.registry.all<KindDef & { id: string }>('kinds').filter((K) => (K.tags ?? []).some((t) => S.buys.includes(t))
      && !K.id.startsWith('crate') && !K.nourish && !K.weapon && !K.armour && !K.lock && !K.writing && (K.value ?? 0) >= 4
      && !(K.tags ?? []).some((t) => ['food', 'drink', 'light-source', 'torch', 'cure', 'medicine', 'tool', 'key', 'freight', 'vessel', 'container', 'quest', 'mount', 'currency', 'remains', 'grave', 'fixture'].includes(t)));
    for (const K of kinds.slice(0, 12)) {
      const id = 'parcel:q1:' + c.player.id;
      c.record({ op: 'spawn', id, kind: K.id, at: c.key(), v: c.version, source: 'faucet:test' });
      c.transfer(id, c.key(), c.invKey);
      const o = c.inventory().find((t) => t.id === id)!;
      if (sellPrice(c, a, S, o) === null) { c.transfer(id, c.invKey, 'decay'); continue; }
      const q: QuestRecord = { id: 'q1', need: 'smuggle', actor: 'actor@0,0,0', actorName: 'Rialiar Vonn', home: '0,0,0', epoch: 0, type: 'smuggle', state: 'open', target: '9,9,0', item: id, until: c.clock.now() + 1e12 };
      c.player.quests = [q];
      return { ...k, o };
    }
  }
  throw new Error('no keeper who buys loot');
}

/** On level 1 (with no locked door) of a dungeon near the start, far from the way up, lamp lit, with a retrieve job's
 * thing in hand. */
function below(fixedVersion?: number) {
  for (const seed of ['moss', 'lantern', 'copper', 'allquery-1', 'sell-1', 'sell-2']) {
    const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
    play(r.game, ['look', 'hints off']);
    const c = ctx(r.game);
    const [sx, sy] = c.world.regionCoords(...(c.world.start().slice(0, 2) as [number, number]));
    let L: import('../engine/dungeons.js').DungeonLevel | null = null;
    for (let rad = 1; rad < 10 && !L; rad++) for (let dx = -rad; dx <= rad && !L; dx++) for (let dy = -rad; dy <= rad && !L; dy++) {
      const d = c.world.dungeons.inRegion(sx + dx, sy + dy);
      if (d && !c.world.dungeons.level(d, 1).door) L = c.world.dungeons.level(d, 1);
    }
    if (!L) continue;
    const [ex, ey] = L.entry.split(',').map(Number) as [number, number];
    const far = [...L.cells].reduce((a, b) => { const [ax, ay] = a.split(',').map(Number), [bx, by] = b.split(',').map(Number); return Math.abs(bx! - ex) + Math.abs(by! - ey) > Math.abs(ax! - ex) + Math.abs(ay! - ey) ? b : a; });
    ensureLife(c).hp = 9999;
    r.game.player.pos = [...(far.split(',').map(Number) as [number, number]), -1];
    c.record({ op: 'spawn', id: 'lamp.1', kind: 'lantern', at: c.key(), v: c.version, source: 'test' });
    c.transfer('lamp.1', c.key(), c.invKey);
    c.record({ op: 'spawn', id: 'lost:q1', kind: 'tech manual', at: c.key(), v: c.version, source: 'test' });
    c.transfer('lost:q1', c.key(), c.invKey);
    const q: QuestRecord = { id: 'q1', need: 'retrieve', actor: 'actor@0,0,0', actorName: 'Popebo Tal', home: '0,0,0', epoch: 0, type: 'retrieve', state: 'open', target: far + ',-1', item: 'lost:q1', until: c.clock.now() + 1e12 };
    r.game.player.quests = [q];
    return { ...r, c };
  }
  throw new Error('no doorless level');
}

/** Taps only until out on the surface (or 60 taps): how many, and whether the way up was said. */
function outOf(game: ReturnType<typeof newGame>['game'], c: GameContext) {
  let ls = game.command('look').lines, said = false, steps = 0;
  for (; steps < 60 && c.pos()[2] < 0; steps++) {
    // (a creature met on the way may be fought or fled; the way on never names the trouble below)
    expect(text(ls)).not.toMatch(game.version >= UP_HOME_V ? /trouble lies further down/ : /^$/);
    said ||= text(ls).includes('You have what Popebo wanted');
    const t = taps(ls)[0];
    if (!t) break;
    ls = game.command(t).lines;
  }
  return { said, steps, z: c.pos()[2] };
}

describe('version 49: a job\'s thing is kept, and once in hand below it leads up', () => {
  it('gates at 49', () => { expect([KEPT_V, SPARE_V, UP_HOME_V]).toEqual([49, 49, 49]); });

  it('a smuggled parcel is not offered for sale', () => {
    const { c, o } = parcelAtKeeper();
    expect(sales(c).some((s) => o.name.includes(s.slice('sell '.length)))).toBe(false);
  });

  it('before 49 it was', () => {
    const { c } = parcelAtKeeper(SPARE_V - 1);
    expect(sales(c).length).toBeGreaterThan(0);
  });

  it('below ground with the thing in hand, the taps lead up and out, sooner than before', () => {
    const now = below(), then = below(UP_HOME_V - 1);
    const a = outOf(now.game, now.c), b = outOf(then.game, then.c);
    expect([a.said, a.z, b.said]).toEqual([true, 0, false]);
    expect(a.steps).toBeLessThan(b.steps);
  });

  it('version 50 (#354): a step along the level toward the way up says the way up goes that way', () => {
    expect(UP_WAY_V).toBe(50);
    const { game, c } = below();
    let ls = game.command('look').lines, along = 0;
    for (let i = 0; i < 60 && c.pos()[2] < 0; i++) {
      for (const l of ls) {
        // (from version 51 the step is pressing on, its way named in the words)
        const m = typeof l.s === 'string' && /^You have what Popebo wanted/.test(l.s) ? /^go (north|south|east|west)$/.exec(l.opts?.[0] ?? '') ?? (l.opts?.[0] === 'press on' ? /press on \((north|south|east|west) first\)/.exec(l.s) : null) : null;
        if (m) { along++; expect(l.s).toContain('the way up goes ' + m[1] + ' from here'); }
      }
      const t = taps(ls)[0];
      if (!t) break;
      ls = game.command(t).lines;
    }
    expect(along).toBeGreaterThan(0);
  });
});
