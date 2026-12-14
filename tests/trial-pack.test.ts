/**
 * Stage 1 gate: a trial pack (a small stand-in for psionics) lands in a running
 * world without changing a single observed thing. New content reaches places
 * already seen only through an in-world event.
 */
import { describe, expect, it } from 'vitest';
import { createGame, createWorld, currentVersion, manualClock, createSecrets, newSave, type Save } from '../engine/index.js';
import { coreRegistry, coreSystems, trialRegistry, trialSystems, newGame, play, TEST_KEY, TRIAL_V } from './lib/helpers.js';

function runningWorld(): Save {
  const { game } = newGame('allquery-1');
  play(game, ['look', 'take note', 'n', 'e', 'look', 'e', 's', 'drop note', 'look', 'w']);
  return game.save();
}
const reopen = (save: Save, withTrial: boolean) =>
  createGame(structuredClone(save), { registry: withTrial ? trialRegistry() : coreRegistry(), systems: withTrial ? trialSystems : coreSystems, clock: manualClock(), secrets: createSecrets(TEST_KEY, save.seed) });

describe('trial pack', () => {
  it('raises the generator version by one', () => {
    expect(currentVersion(trialRegistry())).toBe(currentVersion(coreRegistry()) + 1);
    expect(TRIAL_V).toBe(currentVersion(coreRegistry()) + 1);
  });

  it('changes nothing in places already seen until the event happens', () => {
    const save = runningWorld();
    const before = reopen(save, false), after = reopen(save, true);
    const seen = Object.keys(save.player.seen);
    expect(seen.length).toBeGreaterThan(3);
    for (const k of seen) {
      const [x, y, z] = k.split(',').map(Number) as [number, number, number];
      expect(JSON.stringify(after.world.room(x, y, z)), k).toBe(JSON.stringify(before.world.room(x, y, z)));
    }
  });

  it('brings star shards to visited places through the starfall event, once', () => {
    const save = runningWorld();
    const g = reopen(save, true);
    expect(g.store.fired('starfall')).toBe(false);
    const out = g.command('look').lines.map((l) => l.s).join('\n');
    expect(out).toContain('A streak of white fire');
    const spawns = g.store.log.filter((d) => d.op === 'spawn' && d.kind === 'starshard');
    expect(spawns.length).toBe(2);
    for (const s of spawns) {
      expect(s.by).toBe('event:starfall');
      expect(Object.keys(save.player.seen)).toContain((s as { at: string }).at);
    }
    expect(g.command('look').lines.map((l) => l.s).join('\n')).not.toContain('A streak of white fire');
  });

  it('wakes a latent property on people already met, without changing how they looked before', () => {
    // find someone star-touched and stand in their room (a test may place the player directly)
    const probe = createWorld('allquery-1', { registry: trialRegistry(), versionOf: () => 1 });
    let spot: [number, number, number] | null = null;
    for (let r = 0; r < 60 && !spot; r++) for (let x = -r; x <= r && !spot; x++) for (const y of [-r, r]) {
      const a = probe.room(x - 6, y + 8, 0).actor;
      if (a && probe.latents(a.id, 'actor', TRIAL_V).some((l) => l.id === 'star_touched')) { spot = [x - 6, y + 8, 0]; break; }
    }
    expect(spot).not.toBeNull();
    const start = newSave('allquery-1', 'tester');
    start.player.pos = spot;
    const { game } = newGame('allquery-1', { save: start });
    const before = game.command('look').lines.map((l) => l.s).join('\n');
    for (let i = 0; i < 3; i++) game.command('look');
    const save = game.save();
    const g = reopen(save, true);
    expect(g.store.log.some((d) => d.op === 'awaken')).toBe(false);
    g.command('look');
    expect(g.store.log.some((d) => d.op === 'awaken' && d.latent === 'star_touched' && d.by === 'event:star_touched')).toBe(true);
    expect(before).not.toContain('starlight');
  });

  /** The trial pack's own set piece (core has set pieces of its own from version 3). */
  const TRIAL_SETPIECE = 'crater';
  it('adds new things on their own only in regions first seen at the trial version', () => {
    const reg = trialRegistry();
    const W = createWorld('allquery-1', { registry: reg, versionOf: () => TRIAL_V });
    const W1 = createWorld('allquery-1', { registry: reg, versionOf: () => TRIAL_V - 1 });
    let found = 0, foundV1 = 0;
    for (let x = -60; x < 60; x++) for (let y = -60; y < 60; y++) {
      if (W.room(x, y, 0).objs?.some((o) => o.kind === 'starshard') || W.room(x, y, 0).setpiece === TRIAL_SETPIECE) found++;
      if (W1.room(x, y, 0).objs?.some((o) => o.kind === 'starshard') || W1.room(x, y, 0).setpiece === TRIAL_SETPIECE) foundV1++;
    }
    expect(found).toBeGreaterThan(0);
    expect(foundV1).toBe(0);
  });

  it('adds the GAZE verb only with its pack and system', () => {
    const save = runningWorld();
    expect(reopen(save, false).command('gaze').lines.map((l) => l.s).join(' ')).toMatch(/don't know the word/);
    const g = reopen(save, true);
    g.command('look');
    expect(g.command('gaze').lines.map((l) => l.s).join(' ')).toContain('Faint trails');
  });
});
