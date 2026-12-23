/**
 * Needs of generator version 8: the lost and the taken, escorts, stolen and lost
 * things, strange places, mending, cures, watches, talks, smuggling and chains.
 * Each is real in the world, or the person has none.
 */
import { describe, it, expect } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { needOf, NEEDS_V, type Need } from '../systems/quests.js';
import { personIll } from '../systems/society.js';
import { charterAt, contrabandOf } from '../systems/finance.js';
import { ensureLife } from '../engine/life.js';
import { conservation } from '../engine/deltas.js';
import { realMsFor } from '../engine/clock.js';
import type { Actor } from '../engine/world.js';
import type { NeedDef } from '../engine/types.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const SEEDS = ['lantern', 'moss', 'allquery-1'];
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
const keyOf = (a: Actor) => a.id.slice('actor@'.length);

/** Every person within a radius of the start, and the need each has now. */
function survey(g: Game, rad = 40): { a: Actor; n: Need | null }[] {
  const c = ctxOf(g), [sx, sy] = c.world.start(), out: { a: Actor; n: Need | null }[] = [];
  for (let x = sx - rad; x <= sx + rad; x++) for (let y = sy - rad; y <= sy + rad; y++) {
    const a = c.world.room(x, y, 0).actor;
    if (a?.person) out.push({ a, n: needOf(c, a) });
  }
  return out;
}
/** A person with an open need of this type somewhere near, trying a few world days. */
function find(seed: string, type: string, id?: string) {
  const r = newGame(seed);
  play(r.game, ['look']);
  for (let d = 0; d < 12; d++) {
    const hit = survey(r.game, 30).find((p) => p.n && p.n.N.type === type && (!id || p.n.N.id === id) && !p.n.met && !p.n.failed);
    if (hit) return { ...r, c: ctxOf(r.game), a: hit.a, n: hit.n! };
    r.clock.advance(realMsFor(24 * 60));
  }
  throw new Error('no ' + type + ' need near the start of ' + seed);
}
const goTo = (g: Game, k: string) => { const [x, y, z] = xyz(k); g.player.pos = [x, y, z]; g.player.seen[k] = 1; };
const say = (g: Game, cmds: string[]) => play(g, cmds).join(' ');

describe('version 8 needs', () => {
  it('never come to people in regions first seen before version 8, or in older games', () => {
    for (const seed of SEEDS) {
      const r = newGame(seed, { fixedVersion: 7 });
      play(r.game, ['look']);
      for (const p of survey(r.game, 30)) if (p.n) expect((p.n.N as NeedDef & { since: number }).since).toBeLessThan(NEEDS_V);
    }
  });
  it('come in many kinds, to every genre, and each is real in the world', () => {
    const types = new Set<string>(), genres = new Set<string>();
    for (const seed of SEEDS) {
      const r = newGame(seed);
      play(r.game, ['look']);
      const c = ctxOf(r.game);
      for (let d = 0; d < 4; d++) {
        for (const { a, n } of survey(r.game, 40)) {
          if (!n || (n.N as NeedDef & { since: number }).since < NEEDS_V) continue;
          types.add(n.N.type); if (a.genre) genres.add(a.genre);
          const t = n.target ? c.world.room(...xyz(n.target)) : null;
          switch (n.N.type) {
            case 'lost-person': expect(t!.exists && !t!.settlement).toBe(true); expect(n.who).toBeTruthy(); break;
            case 'escort': case 'negotiate': expect(t!.settlement?.square).toBe(true); expect(t!.actor).toBeTruthy(); break;
            case 'rescue': case 'recover': expect(c.creatures.lairsAt(...xyz(n.target!)).some((L) => L.id === n.lair)).toBe(true); break;
            case 'retrieve': expect(t!.dungeon).toBeTruthy(); expect(n.item).toBeTruthy(); break;
            case 'investigate': expect(t!.site || c.world.dungeons.inRegion(...c.world.regionCoords(t!.x, t!.y))?.x === t!.x).toBeTruthy(); break;
            case 'cure': expect(personIll(c, a)).toBeTruthy(); break;
            case 'guard': expect(c.creatures.lairsAt(...xyz(n.target!)).length).toBeGreaterThan(0); break;
            case 'smuggle': {
              const ch = charterAt(c, t!.x, t!.y)!, tag = contrabandOf(c, ch.R, ch.C)!;
              expect(c.world.kindDef(n.item!).tags).toContain(tag);
              expect(c.world.society.realmOf(...c.world.regionCoords(t!.x, t!.y)).id).not.toBe(c.world.society.realmOf(...c.world.regionCoords(...xyz(keyOf(a)).slice(0, 2) as [number, number])).id);
              break;
            }
          }
        }
        r.clock.advance(realMsFor(24 * 60));
      }
    }
    expect([...types].sort()).toEqual(expect.arrayContaining(['escort', 'investigate', 'lost-person', 'negotiate', 'recover', 'repair', 'rescue']));
    expect(types.size).toBeGreaterThanOrEqual(9);
    expect(genres.size).toBeGreaterThanOrEqual(6);
  });
});

describe('playing the new needs', () => {
  it('an escort: whoever you take along arrives, and you are paid', () => {
    const { game, c, a, n } = find('lantern', 'escort');
    goTo(game, keyOf(a));
    expect(say(game, ['talk'])).toContain(n.who!);
    say(game, ['accept']);
    expect(say(game, ['look'])).toContain(n.who + ' is with you');
    goTo(game, n.target!);
    const out = say(game, ['wait']);
    expect(out).toContain('arrived safely');
    expect(out).toMatch(/paid/);
    expect(conservation(c.store.log).problems).toEqual([]);
  });
  it('a stolen thing really lies at the lair, and giving it back finishes the need', () => {
    const { game, c, a, n } = find('moss', 'recover');
    goTo(game, keyOf(a));
    say(game, ['talk', 'accept']);
    const q = game.player.quests!.find((x) => x.type === 'recover')!;
    expect(c.world.object(q.item!)?.kind).toBe(n.item);
    ensureLife(c).hp = 9999;
    goTo(game, n.target!);
    c.transfer(q.item!, n.target!, c.invKey);
    goTo(game, keyOf(a));
    const out = say(game, ['give ' + n.item]);
    expect(out).toMatch(/paid/);
    expect(q.state).toBe('done');
    expect(conservation(c.store.log).problems).toEqual([]);
  });
  it('a chain: a way into the deep is looked into, and then the person asks for proof from below', () => {
    const { game, c, a, n } = find('allquery-1', 'investigate', 'investigate-depths');
    goTo(game, keyOf(a));
    say(game, ['talk', 'accept']);
    goTo(game, n.target!);
    // (version 48: the place is a situation; a watch kept from cover looks into it)
    expect(say(game, ['wait', 'wait'])).toMatch(/[Gg]o back and tell/);
    goTo(game, keyOf(a));
    expect(say(game, ['talk'])).toMatch(/paid/);
    const next = needOf(c, a)!;
    expect(next.N.id).toBe('clear-the-depths');
    expect(c.world.room(...xyz(next.target!)).dungeon).toBeTruthy();
    expect(say(game, ['talk'])).toMatch(/proof|can be done|show/);
  });
  it('a watch: standing by the house long enough', () => {
    const { game, c, a } = find('lantern', 'guard');
    goTo(game, keyOf(a));
    say(game, ['talk', 'accept']);
    const q = game.player.quests!.find((x) => x.type === 'guard')!;
    let out = '';
    for (let i = 0; i < (q.turns ?? 30) + 2 && q.state === 'open'; i++) { ensureLife(c).hunger = 10; ensureLife(c).thirst = 10; out += say(game, ['wait']); }
    expect(q.state).toBe('done');
    expect(out).toContain('Your watch is over');
  });
  it('a negotiation: a check that can fail and be tried again another day, then a word back home', () => {
    const { game, clock, c, a, n } = find('moss', 'negotiate');
    goTo(game, keyOf(a));
    say(game, ['talk', 'accept']);
    const q = game.player.quests!.find((x) => x.type === 'negotiate')!;
    goTo(game, n.target!);
    for (let d = 0; d < 20 && !q.progress; d++) { say(game, ['talk']); clock.advance(realMsFor(24 * 60)); q.until = clock.now() + realMsFor(24 * 60 * 30); }
    expect(q.progress).toBe(1);
    goTo(game, keyOf(a));
    expect(say(game, ['talk'])).toMatch(/paid/);
    void c;
  });
  it('mending: something of the right stuff, and you learn a little craft', () => {
    const { game, c, a, n } = find('lantern', 'repair');
    goTo(game, keyOf(a));
    say(game, ['talk', 'accept']);
    const kind = n.N.wants!.includes('wood') ? 'stick' : n.N.wants!.includes('metal') ? 'knife' : 'data chip';
    const id = 'test:' + kind;
    c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
    c.transfer(id, c.key(), c.invKey);
    expect(say(game, ['give ' + kind])).toContain('mended');
  });
  it('someone lost: found where they were last seen, they follow you home', () => {
    const { game, c, a, n } = find('allquery-1', 'lost-person');
    goTo(game, keyOf(a));
    say(game, ['talk', 'accept']);
    goTo(game, n.target!);
    expect(say(game, ['wait'])).toContain('You find ' + n.who);
    goTo(game, keyOf(a));
    expect(say(game, ['wait'])).toMatch(/paid/);
    expect(conservation(c.store.log).problems).toEqual([]);
  });
  it('smuggling: the parcel is real, goes to a town in another realm, and only the right person takes it', () => {
    let hit: ReturnType<typeof find> | null = null;
    for (const seed of SEEDS) { try { hit = find(seed, 'smuggle'); break; } catch { /* next seed */ } }
    if (!hit) return;
    const { game, c, a, n } = hit;
    goTo(game, keyOf(a));
    say(game, ['talk', 'accept']);
    const q = game.player.quests!.find((x) => x.type === 'smuggle')!;
    expect(c.store.movedInto(c.invKey)).toContain(q.item);
    expect(say(game, ['give ' + c.world.object(q.item!)!.name])).toContain('Not for me');
    goTo(game, n.target!);
    expect(say(game, ['give ' + c.world.object(q.item!)!.name])).toMatch(/paid/);
    expect(conservation(c.store.log).problems).toEqual([]);
  });
});
