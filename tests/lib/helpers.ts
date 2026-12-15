import { join } from 'node:path';
import { createGame, newSave, manualClock, createSecrets, secretKeyFromHex, registryFrom, currentVersion, type Registry, type System, type Save } from '../../engine/index.js';
import { loadRegistry, readPackDir, ROOT } from '../../tools/packs.js';
import { systems } from '../../systems/index.js';
import { starfallSystem } from '../fixtures/trial-pack/system.js';

export const TEST_KEY = secretKeyFromHex('a1'.repeat(32));
export const coreRegistry = (): Registry => loadRegistry();
export const TRIAL_DIR = join(ROOT, 'tests', 'fixtures', 'trial-pack', 'packs');
/** The version the trial pack lands at: always one above the core packs, however far they have grown. */
export const TRIAL_V = currentVersion(loadRegistry()) + 1;
/**
 * The trial pack, re-dated to land at TRIAL_V. Its files say since 2 (written
 * when core was at 1); the gate it proves is the same at every version: a new
 * pack one version up changes nothing already seen.
 */
export const trialRegistry = (): Registry => registryFrom([
  ...readPackDir(),
  ...readPackDir(TRIAL_DIR, 'trial').map((f) => ({ ...f, file: { ...f.file, since: TRIAL_V } })),
]);
export const coreSystems: System[] = systems;
export const trialSystems: System[] = [...systems, starfallSystem];

/** A game with a manual clock and the test secret key. */
export function newGame(seed: string, opts: { registry?: Registry; systems?: System[]; save?: Save; player?: string; fixedVersion?: number; actorMemory?: boolean; disabled?: string[]; startInTown?: boolean } = {}) {
  const clock = manualClock();
  const save = opts.save ?? newSave(seed, opts.player ?? 'tester');
  const game = createGame(save, { registry: opts.registry ?? coreRegistry(), systems: opts.systems ?? coreSystems, clock, ...(opts.fixedVersion !== undefined ? { fixedVersion: opts.fixedVersion } : {}), actorMemory: opts.actorMemory === true, ...(opts.disabled ? { disabled: opts.disabled } : {}), startInTown: opts.startInTown === true, secrets: createSecrets(TEST_KEY, save.seed) });
  return { game, clock };
}

/** Run commands and return all text lines. */
export function play(game: ReturnType<typeof createGame>, cmds: string[]): string[] {
  const out: string[] = [];
  for (const c of cmds) out.push(...game.command(c).lines.map((l) => l.s));
  return out;
}
