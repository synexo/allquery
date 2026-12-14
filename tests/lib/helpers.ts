import { join } from 'node:path';
import { createGame, newSave, manualClock, createSecrets, secretKeyFromHex, type Registry, type System, type Save } from '../../engine/index.js';
import { loadRegistry, ROOT } from '../../tools/packs.js';
import { systems } from '../../systems/index.js';
import { starfallSystem } from '../fixtures/trial-pack/system.js';

export const TEST_KEY = secretKeyFromHex('a1'.repeat(32));
export const coreRegistry = (): Registry => loadRegistry();
export const TRIAL_DIR = join(ROOT, 'tests', 'fixtures', 'trial-pack', 'packs');
export const trialRegistry = (): Registry => loadRegistry([{ dir: TRIAL_DIR, prefix: 'trial' }]);
export const coreSystems: System[] = systems;
export const trialSystems: System[] = [...systems, starfallSystem];

/** A game with a manual clock and the test secret key. */
export function newGame(seed: string, opts: { registry?: Registry; systems?: System[]; save?: Save; player?: string } = {}) {
  const clock = manualClock();
  const save = opts.save ?? newSave(seed, opts.player ?? 'tester');
  const game = createGame(save, { registry: opts.registry ?? coreRegistry(), systems: opts.systems ?? coreSystems, clock, secrets: createSecrets(TEST_KEY, save.seed) });
  return { game, clock };
}

/** Run commands and return all text lines. */
export function play(game: ReturnType<typeof createGame>, cmds: string[]): string[] {
  const out: string[] = [];
  for (const c of cmds) out.push(...game.command(c).lines.map((l) => l.s));
  return out;
}
