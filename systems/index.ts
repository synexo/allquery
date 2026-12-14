/**
 * Every system the game runs with. Adding a system = add its file and one
 * line here. Never remove a system that has shipped; retire its verbs instead.
 */
import type { System } from '../engine/systems.js';
import { coreSystem } from './core.js';

export const systems: System[] = [coreSystem];
