/** A shared world for tests (stage 7), on a manual clock. */
import { createSharedWorld, newWorldSave, manualClock, createSecrets } from '../../engine/index.js';
import { coreRegistry, coreSystems, TEST_KEY } from './helpers.js';

const reg = coreRegistry();
export function sharedWorld(seed: string) {
  const clock = manualClock();
  const w = createSharedWorld(newWorldSave(seed), { registry: reg, systems: coreSystems, clock, secrets: createSecrets(TEST_KEY, seed), startInTown: false });
  return { w, clock };
}
