/**
 * Version 46 (#177, #197): a hand-in here and now is the one offer, with no other job's way beside it; someone walking
 * with you carries a light, so the dark doesn't stop the way, and no sight elsewhere is offered while they walk with you.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { needOf, type Need } from '../systems/quests.js';
import { LED_V } from '../engine/next.js';
import { ensureLife } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import type { Actor } from '../engine/world.js';
import type { Line } from '../engine/systems.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
const goTo = (g: Game, k: string) => { const [x, y, z] = xyz(k); g.player.pos = [x, y, z]; g.player.seen[k] = 1; };
const text = (ls: Line[]) => ls.map((l) => l.s).join(' ');
const taps = (ls: Line[]) => ls.flatMap((l) => l.opts ?? []);

function find(seed: string, type: string, fixedVersion?: number) {
  const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look']);
  const c = ctxOf(r.game), [sx, sy] = c.world.start();
  for (let d = 0; d < 14; d++) {
    for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
      const a = c.world.room(x, y, 0).actor;
      const n = a?.person ? needOf(c, a) : null;
      if (a && n && n.N.type === type && !n.met && !n.failed && c.clock.now() < n.ends) return { ...r, c, a, n: n as Need };
    }
    r.clock.advance(realMsFor(24 * 60));
  }
  throw new Error('no ' + type + ' need near the start of ' + seed);
}

describe('version 46: the hand-in first, and the way kept while someone walks with you', () => {
  it('gates at 46 and has its words', () => {
    expect(LED_V).toBe(46);
    const { game } = newGame('led-46');
    expect(ctxOf(game).registry.get('phrases', 'follow.night')).toBeTruthy();
  });

  it('home with what was asked for, the give is offered and no other job is pointed at', () => {
    for (const v of [LED_V, LED_V - 1]) {
      const { game, c, a, n } = find('moss', 'recover', v === LED_V ? undefined : v);
      goTo(game, keyOf(a));
      play(game, ['talk', 'accept']);
      const q = game.player.quests!.find((x) => x.type === 'recover')!;
      ensureLife(c).hp = 9999;
      goTo(game, n.target!);
      c.transfer(q.item!, n.target!, c.invKey);
      // a second job, for someone a little way off, still to be done
      const [hx, hy] = xyz(keyOf(a)), far = (hx + 5) + ',' + hy + ',0';
      game.player.quests!.push({ ...q, id: q.id + ':other', item: undefined, actor: 'actor@' + far, actorName: 'Someone', home: far, target: far, type: 'investigate' });
      goTo(game, keyOf(a));
      const home = game.command('look').lines as Line[];
      const first = a.name.split(/[ ,]/)[0]!.toLowerCase();
      expect(taps(home).some((t) => t.startsWith('give ') && t.endsWith(' to ' + first))).toBe(true);
      if (v >= LED_V) {
        expect(text(home)).not.toContain('Someone\'s trouble');
        expect(taps(home).some((t) => /someone/.test(t))).toBe(false);
      } else expect(text(home)).toContain('Someone\'s trouble');
    }
  });

  it('after dark, with someone walking with you, the way is still offered (they carry a light)', () => {
    for (const v of [LED_V, LED_V - 1]) {
      const { game, c, a, clock } = find('moss', 'escort', v === LED_V ? undefined : v);
      goTo(game, keyOf(a));
      play(game, ['talk', 'accept']);
      const q = game.player.quests!.find((x) => x.type === 'escort');
      expect(q?.following).toBeTruthy();
      let k = 0;
      while (c.phase() !== 'night' && k++ < 200) clock.advance(realMsFor(20));
      game.player.pos = [game.player.pos![0], game.player.pos![1], 0];
      const r = game.command('look').lines as Line[];
      const walk = taps(r).some((t) => t.startsWith('travel to ') || /^go (north|south|east|west)$/.test(t));
      if (v >= LED_V) expect(walk, text(r)).toBe(true);
    }
  });
});
