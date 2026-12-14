/**
 * Browser bundle for the cross-browser golden test (scripts/golden-browsers.mjs).
 * Computes the same golden hashes as Node, inside Chrome, Firefox and Safari.
 */
import packFiles from 'virtual:allquery-packs';
import { registryFrom } from '../../engine/index.js';
import { systems } from '../../systems/index.js';
import { computeGolden } from '../../tools/golden.js';

export function run(v: number) {
  return computeGolden(registryFrom(packFiles), systems, v);
}
