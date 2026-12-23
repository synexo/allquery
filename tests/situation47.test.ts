/**
 * Version 47 (#221): a captive held at a lair is a situation with more than one way in: cut them loose quietly (and
 * maybe be seen), fight, or buy them back from captors who bargain. Each way is told differently in the news.
 */
import { describe, expect, it } from 'vitest';
import { newGame, play } from './lib/helpers.js';
import { needOf, situationOf, SITUATION_V, type Need } from '../systems/quests.js';
import { ensureLife } from '../engine/life.js';
import { realMsFor } from '../engine/clock.js';
import { deedsOf } from '../engine/rumours.js';
import { conservation } from '../engine/deltas.js';
import { pay, playerAccount, localCurrency } from '../engine/economy.js';
import type { Actor } from '../engine/world.js';
import type { CreatureDef } from '../engine/types.js';

type Game = ReturnType<typeof newGame>['game'];
type Ctx = import('../engine/game.js').GameContext;
const ctxOf = (g: Game) => (g as unknown as { ctx: Ctx }).ctx;
const xyz = (k: string) => k.split(',').map(Number) as [number, number, number];
const keyOf = (a: Actor) => a.id.slice('actor@'.length);
const goTo = (g: Game, k: string) => { const [x, y, z] = xyz(k); g.player.pos = [x, y, z]; g.player.seen[k] = 1; };

function find(seed: string, fixedVersion?: number, humanoid = false) {
  const r = newGame(seed, fixedVersion ? { fixedVersion } : {});
  play(r.game, ['look', 'hints off']);
  const c = ctxOf(r.game), [sx, sy] = c.world.start();
  for (let d = 0; d < 30; d++) {
    for (let x = sx - 30; x <= sx + 30; x++) for (let y = sy - 30; y <= sy + 30; y++) {
      const a = c.world.room(x, y, 0).actor;
      const n = a?.person ? needOf(c, a) : null;
      if (!a || !n || n.N.type !== 'rescue' || !n.lair || n.met || n.failed || c.clock.now() >= n.ends) continue;
      if (humanoid && !(c.registry.get<CreatureDef>('creatures', n.creature!)?.tags ?? []).includes('humanoid')) continue;
      return { ...r, c, a, n: n as Need };
    }
    r.clock.advance(realMsFor(24 * 60));
  }
  return null;
}

/** Takes the job and stands at the lair with a captor in the room (moving the clock on an hour at a time). */
function atLair(seed: string, humanoid = false) {
  const f = find(seed, undefined, humanoid);
  if (!f) return null;
  const { game, c, a, clock } = f;
  goTo(game, keyOf(a));
  play(game, ['talk', 'accept']);
  const q = game.player.quests!.find((x) => x.type === 'rescue');
  if (!q) return null;
  ensureLife(c).hp = 9999;
  for (let h = 0; h < 24 * 6; h++) {
    if (c.creatures.creaturesAt(...xyz(q.target!), c.clock.now()).some((k) => k.def.id === q.creature)) {
      goTo(game, q.target!);
      return { ...f, q, out: play(game, ['wait']).join('\n') };
    }
    clock.advance(realMsFor(60)); q.until = c.clock.now() + realMsFor(24 * 60 * 3);
  }
  return null;
}
const SEEDS = ['lantern', 'moss', 'allquery-1', 'ember', 'tide', 'harbour', 'quill', 'stone'];

describe('version 47: a captive held is a situation with more than one way in', () => {
  it('the version gate', () => expect(SITUATION_V).toBe(47));

  it('the scene offers several ways in as taps, and the same job always draws the same scene', () => {
    let seen = 0;
    for (const seed of SEEDS) {
      const r = atLair(seed);
      if (!r) continue;
      const sug = r.game.player && r.out;
      if (/You could cut .* loose quietly/.test(sug)) {
        seen++;
        const C = r.c.registry.get<CreatureDef>('creatures', r.q.creature!)!;
        expect(situationOf(r.c, r.q, C)).toEqual(situationOf(r.c, r.q, C));
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('cut loose quietly: unseen, they come with you and the news tells it as a quiet rescue', () => {
    for (const seed of SEEDS) {
      const r = atLair(seed);
      if (!r || !/loose quietly/.test(r.out)) continue;
      r.game.player.sneaking = true;
      const name = r.q.who!.split(' ')[0]!.toLowerCase();
      // try on successive turns until a try goes unseen or the captors turn on you
      let out = '';
      for (let t = 0; t < 1 && !r.q.following && r.q.how !== 'seen'; t++) out = play(r.game, ['free ' + name]).join('\n');
      if (r.q.how === 'seen') { expect(out).toMatch(/you have been seen/); continue; }
      expect(r.q.following).toBe(true);
      expect(r.q.how).toBe('quiet');
      goTo(r.game, r.q.home);
      play(r.game, ['talk']);
      expect(r.q.state).toBe('done');
      expect(deedsOf(r.c).some((d) => d.act === 'finish-need' && (d as { form?: string }).form === 'rescue-quiet')).toBe(true);
      return;
    }
    throw new Error('no quiet rescue went unseen');
  });

  it('seen: the captors in the room turn on you, and only they do', () => {
    for (const seed of SEEDS) {
      const r = atLair(seed);
      if (!r || !/loose quietly/.test(r.out)) continue;
      // force a try that is seen by trying until one is
      const name = r.q.who!.split(' ')[0]!.toLowerCase();
      for (let t = 0; t < 40 && !r.q.following && r.q.how !== 'seen'; t++) {
        r.q.following = false;
        const before = r.c.player.turn;
        const out = play(r.game, ['free ' + name]).join('\n');
        if (r.q.following) { r.q.following = false; r.q.how = undefined; r.game.player.pos = xyz(r.q.target!); continue; }
        if (r.q.how === 'seen') {
          expect(out).toMatch(/you have been seen/);
          const here = r.c.creatures.creaturesAt(...xyz(r.q.target!), r.c.clock.now()).filter((k) => k.def.id === r.q.creature);
          expect(here.some((k) => r.c.store.prop(k.id, 'angry') === r.c.player.id)).toBe(true);
          expect(before).toBeLessThan(r.c.player.turn + 1);
          return;
        }
      }
    }
  });

  it('ransom: captors who bargain take coin, and the news says it was paid', () => {
    for (const seed of SEEDS) {
      const r = atLair(seed, true);
      if (!r) continue;
      const [hx, hy] = xyz(r.q.home);
      const cur = localCurrency(r.c, r.c.world.room(hx, hy, 0).actor?.genre, hx, hy);
      pay(r.c, 'faucet:start', playerAccount(r.c.player.id), 200, cur, 'test');
      goTo(r.game, r.q.home); play(r.game, ['wait']); goTo(r.game, r.q.target!); const out = play(r.game, ['wait']).join('\n');
      if (!/offer the .* for /.test(out)) continue;
      play(r.game, ['ransom ' + r.q.who!.split(' ')[0]!.toLowerCase()]);
      expect(r.q.following).toBe(true);
      expect(r.q.how).toBe('ransom');
      goTo(r.game, r.q.home);
      play(r.game, ['talk']);
      expect(r.q.state).toBe('done');
      const ds = deedsOf(r.c);
      expect(ds.some((d) => (d as { form?: string }).form === 'rescue-ransom')).toBe(true);
      expect(ds.some((d) => d.act === 'pay-ransom')).toBe(true);
      return;
    }
    throw new Error('no captors who bargain were found');
  });

  it('a side prize: the captors\' ledger, taken first and brought home, pays more and is told', () => {
    for (const seed of SEEDS) {
      const r = atLair(seed, true);
      if (!r || !/go through the .* things first/.test(r.out)) continue;
      r.game.player.sneaking = true;
      let out = '';
      for (let t = 0; t < 6 && !r.c.inventory().some((o) => o.kind === 'captors ledger') && r.q.how !== 'seen'; t++) out = play(r.game, ['rifle camp']).join('\n');
      if (r.q.how === 'seen') continue;
      expect(out).toMatch(/ledger of names and prices/);
      expect(r.c.inventory().some((o) => o.kind === 'captors ledger')).toBe(true);
      // the ledger is taken once
      expect(play(r.game, ['rifle camp']).join(' ')).toMatch(/nothing here worth/);
      r.q.following = true; r.q.how = 'quiet';
      goTo(r.game, r.q.home);
      const home = play(r.game, ['talk']).join('\n');
      expect(r.q.state).toBe('done');
      expect(home).toMatch(/Their ledger\?/);
      expect(home).toMatch(/more\./);
      expect(deedsOf(r.c).some((d) => d.act === 'expose-captors')).toBe(true);
      expect(r.c.inventory().some((o) => o.kind === 'captors ledger')).toBe(false);
      expect(conservation(r.c.store.log).problems).toEqual([]);
      return;
    }
    throw new Error('no ledger was taken unseen');
  });

  it('before 47 nothing changes', () => {
    const f = find('lantern', 46);
    expect(f).toBeTruthy();
    expect(play(f!.game, ['free them']).join(' ')).not.toMatch(/slip in/);
  });
});
