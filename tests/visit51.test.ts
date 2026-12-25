/**
 * Version 51 (Joseph, Dec 25): visitors really travel, three a stay; and typed play meets what tap play meets.
 * A visitor sets out from where they live, is away from home for the walk there and back, is in the player's room
 * while with them, and is home again after; nobody is in two places, and nobody too far off is asked.
 */
import { describe, expect, it } from 'vitest';
import { coreRegistry, coreSystems, newGame, play } from './lib/helpers.js';
import { playDestiny } from '../tools/destiny.js';
import { playtestPlan } from '../tools/playtest.js';
import { GUEST_V, awayNow } from '../engine/game.js';
import { PARITY_V, lastVerb, waited } from '../engine/next.js';
import { STAY_MIN, TRAVEL_VISIT_V, VISIT_FAR_MIN, VISITS_51D } from '../systems/scenes.js';
import { ROOM_MINUTES } from '../systems/quests.js';
import { realMsFor } from '../engine/clock.js';
import type { GameContext } from '../engine/game.js';

interface Seen { who: string; from0: number; at: number; until: number; m: number; set: number; arrived?: number; home?: number; room: string }
async function watch(destiny: string, turns = 300) {
  const job = playtestPlan().find((j) => j.destiny === destiny)!;
  const seen = new Map<string, Seen>(), problems: string[] = [];
  let setouts = 0;
  await playDestiny({ registry: coreRegistry(), systems: coreSystems, seed: job.seed, destiny, botSeed: job.botSeed, turns,
    record: (t, _input, r, g) => {
      const c = ((g as unknown as { ctx?: GameContext }).ctx ?? (g as unknown as GameContext)), now = c.clock.now();
      if (r.messages.some((m) => m.kind === 'text' && /set out to find you|set off to find you|leaves what they are doing|starts out on the road/.test(m.text))) setouts++;
      const k = (c.player as { scenes?: { coming?: Seen & { id: string } } }).scenes?.coming;
      if (k && !seen.has(k.id)) seen.set(k.id, { who: k.who, from0: now, at: k.at, until: k.until, m: k.m, set: t, room: k.room });
      for (const v of seen.values()) {
        if (v.home !== undefined) continue;
        const away = awayNow(c.store, v.who, now);
        const g2 = c.store.prop(c.key(), 'guest') as { id: string; from: number; until: number } | undefined;
        const withMe = !!g2 && g2.id === v.who && now >= g2.from && now < g2.until;
        if (withMe && v.arrived === undefined) v.arrived = now;
        if (withMe && !away) problems.push(t + ': ' + v.who + ' is with the player and at home at once');
        if (!away && v.arrived !== undefined) v.home = now;
      }
    } });
  return { seen: [...seen.values()], problems, setouts };
}

describe('version 51: visitors who travel, and typed play', () => {
  it('gates at the open version, three a stay', () => {
    for (const v of [GUEST_V, PARITY_V, TRAVEL_VISIT_V]) expect(v).toBe(51);
    expect(VISITS_51D).toBe(3);
    expect(VISIT_FAR_MIN).toBeLessThanOrEqual(STAY_MIN + 60);
  });

  it('a visitor walks to the player, is with them, and walks home, taking the way\'s time, never in two places', async () => {
    const { seen, problems } = await watch('lineage');
    expect(problems).toEqual([]);
    const met = seen.filter((v) => v.arrived !== undefined);
    expect(met.length).toBeGreaterThan(5);
    for (const v of seen) {
      // the walk is ROOM_MINUTES a room, and nobody further than VISIT_FAR_MIN is asked
      expect(v.m % ROOM_MINUTES).toBe(0);
      expect(v.m).toBeLessThanOrEqual(VISIT_FAR_MIN);
      expect(v.at - v.from0).toBeLessThanOrEqual(realMsFor(v.m));
    }
    for (const v of met) expect(v.arrived!).toBeGreaterThanOrEqual(v.at);
  }, 300_000);

  it('a typed "z" or "wait a while" in a town brings a visitor as a tapped "wait" does', () => {
    const calls = (word: string) => {
      const { game } = newGame('moss');
      play(game, ['look', 'hints off', 'destiny lineage']);
      // (into the square of the first town of the home country, as a walk there would bring you)
      const c = (game as unknown as { ctx: GameContext }).ctx;
      const C = (game.player as { circuit?: { towns: { id: string; x: number; y: number }[]; cast: string[] } }).circuit!;
      const lives = (id: string) => { const [x, y] = id.slice(6).split(',').map(Number) as [number, number]; return c.world.places.settlementAt(x, y)?.s.id; };
      const T = C.towns.find((t) => C.cast.filter((id) => lives(id) === t.id && id !== c.world.room(t.x, t.y, 0).actor?.id).length >= 1)!;
      game.player.pos = [T.x, T.y, 0];
      let n = 0;
      for (let i = 0; i < 12; i++) if (game.command(word).lines.some((l) => /set out to find you|set off to find you|leaves what they are doing|starts out on the road/.test(String(l.s)))) n++;
      return n;
    };
    const tapped = calls('wait');
    expect(tapped).toBeGreaterThan(0);
    expect(calls('z')).toBe(tapped);
  });

  it('the verb of a command, however worded', () => {
    const c = { player: { recent: ['z'] }, parser: { parse: (x: string) => [x === 'z' || x === 'wait' || x === 'rest' ? { verb: 'wait' } : { verb: x.split(' ')[0] }] } } as unknown as GameContext;
    expect(lastVerb(c)).toBe('wait');
    expect(waited(c)).toBe(true);
    (c.player.recent as string[]).push('rest');
    expect(waited(c)).toBe(false);
  });
});
