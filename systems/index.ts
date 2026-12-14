/**
 * Every system the game runs with. Adding a system = add its file and one
 * line here. Never remove a system that has shipped; retire its verbs instead.
 */
import type { System } from '../engine/systems.js';
import { coreSystem } from './core.js';
import { actionsSystem } from './actions.js';
import { guideSystem } from './guide.js';

export const systems: System[] = [coreSystem, actionsSystem, guideSystem];
