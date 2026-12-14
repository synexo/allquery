/**
 * The trial pack's system: one new verb, GAZE, added the way any new system is
 * (recipes/add-system.md). Real systems live in systems/ and are listed in
 * systems/index.ts; this one lives with the fixture so core stays untouched.
 */
import type { System } from '../../../engine/systems.js';

export const starfallSystem: System = {
  id: 'starfall',
  description: 'Looking at the sky after the starfall.',
  actions: {
    gaze: (c) => [{ t: 'text', s: c.store.fired('starfall') ? 'Faint trails still hang where the star broke apart.' : (c.phase() === 'night' ? 'The stars are sharp and very many.' : 'The sky is wide and empty.') }],
  },
};
