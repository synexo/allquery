/**
 * Adventurers (server/adventurers.ts): characters the server plays with the goal-driven bot's brain. Few, one turn a
 * region a round, resting when nobody is there, watchable, and kept to the Nemesis rules: they never fight, duel,
 * party or trade with a player, and they read nothing other players say.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { conservation, createSharedWorld, manualClock, newWorldSave, createSecrets, isAdventurer, type Clock } from '../engine/index.js';
import { createWorlds } from '../server/worlds.js';
import { adventurerSettings, AWAKE_MS, MAX_ADVENTURERS, WATCH_TURNS } from '../server/adventurers.js';
import { coreRegistry, coreSystems, TEST_KEY } from './lib/helpers.js';

const dirs: string[] = [];
const tmp = () => { const d = mkdtempSync(join(tmpdir(), 'aq-adv-')); dirs.push(d); return d; };
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

const make = (data: string, clock: Clock, adventurers: number) =>
  createWorlds({ data, registry: coreRegistry(), systems: coreSystems, clock, secretKey: TEST_KEY, adventurers });

async function setup(n = 2) {
  const data = tmp(), clock = manualClock(Date.UTC(2026, 0, 1));
  const s = make(data, clock, n);
  const { token } = s.newAccount();
  const ana = (s.newCharacter(token, 'Ana') as { id: string }).id;
  const seed = 'adv-world';
  await s.play(token, ana, seed);
  const rounds = async (k: number) => { let acted = 0; for (let i = 0; i < k; i++) { clock.advance(6000); acted += await s.adventure(); } return acted; };
  return { data, clock, s, token, ana, seed, rounds };
}

describe('settings', () => {
  it('three by default, none when 0, never more than the cap, and a sane pace', () => {
    expect(adventurerSettings({})).toEqual({ count: 3, pace: 6000 });
    expect(adventurerSettings({ ALLQUERY_ADVENTURERS: '0' }).count).toBe(0);
    expect(adventurerSettings({ ALLQUERY_ADVENTURERS: '999' }).count).toBe(MAX_ADVENTURERS);
    expect(adventurerSettings({ ALLQUERY_ADVENTURERS: 'lots' }).count).toBe(3);
    expect(adventurerSettings({ ALLQUERY_ADVENTURER_MS: '5' }).pace).toBe(1000);
  });
});

describe('adventurers in a shared world', () => {
  it('wake, play through the same calls a player makes, and can be watched turn by turn', async () => {
    const { s, seed, rounds } = await setup(2);
    const acted = await rounds(40);
    expect(acted).toBeGreaterThan(30);
    const list = await s.watching(seed);
    expect(list.adventurers).toHaveLength(2);
    for (const a of list.adventurers) { expect(a.name).toMatch(/^[A-Z][A-Za-z' -]+$/); expect(a.turns).toBeGreaterThan(0); expect(a.resting).toBe(false); }
    // the same order every time: never ranked by strength
    expect((await s.watching(seed)).adventurers.map((a) => a.name)).toEqual(list.adventurers.map((a) => a.name));
    const w = await s.watch(seed, list.adventurers[0]!.name.toUpperCase(), 0) as { name: string; turns: { n: number; input: string; messages: unknown[] }[]; next: number };
    expect(w.name).toBe(list.adventurers[0]!.name);
    expect(w.turns[0]!.input).toBe('(wakes)');
    expect(w.turns.every((t) => t.messages.length > 0)).toBe(true);
    const later = await s.watch(seed, w.name, w.next - 2) as { turns: { n: number }[] };
    expect(later.turns.map((t) => t.n)).toEqual([w.next - 1, w.next]);
    expect(await s.watch(seed, 'Nobody', 0)).toHaveProperty('error');
    // they wrote their own deltas, by their own ids, and the log conserves
    const save = (await s.world(seed)).save();
    expect(save.deltas.some((d) => isAdventurer(d.by ?? ""))).toBe(true);
    expect(conservation(save.deltas).problems).toEqual([]);
  });

  it('keeps at most WATCH_TURNS turns for watchers', async () => {
    const { s, seed, rounds } = await setup(1);
    await rounds(WATCH_TURNS + 20);
    const name = (await s.watching(seed)).adventurers[0]!.name;
    const w = await s.watch(seed, name, 0) as { turns: unknown[]; next: number };
    expect(w.turns).toHaveLength(WATCH_TURNS);
    expect(w.next).toBeGreaterThan(WATCH_TURNS);
  });

  it('share one turn a round in any one region', async () => {
    const { s, seed, rounds } = await setup(3);
    await rounds(1); // all three wake (each on its own)
    for (let i = 0; i < 10; i++) {
      const regions = (await s.watching(seed)).adventurers.map((a) => a.region);
      const distinct = new Set(regions).size;
      const acted = await rounds(1);
      expect(acted).toBeLessThanOrEqual(distinct);
    }
  });

  it('rest when nobody has been there or watched for a while, and come back with them', async () => {
    const { s, clock, token, ana, seed, rounds } = await setup(2);
    await rounds(5);
    clock.advance(AWAKE_MS + 1000);
    expect(await s.adventure()).toBe(0);
    expect((await s.watching(seed)).adventurers.every((a) => a.resting)).toBe(true);
    // watching counts as someone there
    expect(await rounds(2)).toBeGreaterThan(0);
    clock.advance(AWAKE_MS + 1000);
    await s.adventure();
    await s.play(token, ana, seed);
    expect(await rounds(1)).toBeGreaterThan(0);
  });

  it('hold their names (a player can\'t take one) and keep them, and themselves, across a restart', async () => {
    const { data, clock, s, seed, rounds } = await setup(2);
    await rounds(10);
    const names = (await s.watching(seed)).adventurers.map((a) => a.name);
    const { token } = s.newAccount();
    expect(s.newCharacter(token, names[0]!)).toHaveProperty('error');
    s.flushAll(); await s.closeAll();
    const again = make(data, clock, 2);
    const back = await again.world(seed);
    expect(Object.keys(back.save().players).filter(isAdventurer)).toHaveLength(2);
    expect((await again.watching(seed)).adventurers.map((a) => a.name)).toEqual(names);
    await again.closeAll();
  });

  it('play the same way when the world runs on region shards', async () => {
    const data = tmp(), clock = manualClock(Date.UTC(2026, 0, 1));
    const s = createWorlds({ data, registry: coreRegistry(), systems: coreSystems, clock, secretKey: TEST_KEY, adventurers: 2, shards: 2, shardMode: 'local', block: 1 });
    const { token } = s.newAccount();
    const ana = (s.newCharacter(token, 'Ana') as { id: string }).id;
    await s.play(token, ana, 'adv-shards');
    let acted = 0;
    for (let i = 0; i < 30; i++) { clock.advance(6000); acted += await s.adventure(); }
    expect(acted).toBeGreaterThan(20);
    const save = (await s.world('adv-shards')).save();
    expect(save.deltas.some((d) => isAdventurer(d.by ?? ''))).toBe(true);
    expect(conservation(save.deltas).problems).toEqual([]);
    await s.closeAll();
  });

  it('none at all when switched off', async () => {
    const { s, seed, rounds } = await setup(0);
    expect(await rounds(5)).toBe(0);
    expect((await s.watching(seed)).adventurers).toEqual([]);
  });
});

describe('the Nemesis rules hold for adventurers', () => {
  const world = () => {
    const clock = manualClock(Date.UTC(2026, 0, 1));
    const w = createSharedWorld(newWorldSave('adv-rules'), { registry: coreRegistry(), systems: coreSystems, clock, secrets: createSecrets(TEST_KEY, 'adv-rules') });
    w.join('adventurer:1', 'Wanderer'); w.join('p1', 'Ana');
    w.command('adventurer:1', 'look'); w.command('p1', 'look');
    // stand together
    w.game('p1')!.player.pos = [...w.game('adventurer:1')!.player.pos!] as [number, number, number];
    const said = (id: string, input: string) => w.command(id, input).lines.map((l) => l.s).join(' ');
    return { w, said };
  };
  it('an adventurer never agrees to fight a player, and nobody can duel, party or trade with one', () => {
    const { w, said } = world();
    expect(said('adventurer:1', 'pvp on')).toMatch(/fight no other player/);
    expect(w.game('adventurer:1')!.player.pvp).toBeFalsy();
    expect(said('p1', 'duel Wanderer')).toMatch(/goes their own way/);
    expect(said('adventurer:1', 'duel Ana')).toMatch(/You go your own way/);
    expect(said('p1', 'invite Wanderer')).toMatch(/joins no party/);
    expect(said('p1', 'trade with Wanderer')).toMatch(/trades only in shops/);
    expect(said('p1', 'pvp on')).toMatch(/agree/);
    expect(said('p1', 'attack Wanderer')).not.toMatch(/You (hit|strike|miss)/);
  });
  it('who names adventurers as such', () => {
    const { said } = world();
    expect(said('p1', 'who')).toMatch(/Wanderer \(an adventurer\)/);
  });
});
