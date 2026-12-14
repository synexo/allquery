/**
 * Systems: the plugin API for behaviour that data alone can't express.
 *
 * A system is a module that adds verb handlers and event-effect handlers.
 * Systems are additive like packs: two systems may not handle the same verb
 * or effect type. Register new systems in systems/index.ts.
 *
 * Content (things, places, words, events) belongs in packs. A system should
 * only hold the rules that read that content.
 */
import type { Intent } from './grammar.js';
import type { EventDef, EventEffect } from './types.js';
import type { GameContext } from './game.js';

export type LineType = 'title' | 'text' | 'dim' | 'npc' | 'exits' | 'pre' | 'meta' | 'event';
export interface Line { t: LineType; s: string; arg?: string }

export type ActionHandler = (ctx: GameContext, intent: Intent) => Line[];
export type EffectHandler = (ctx: GameContext, effect: EventEffect, event: EventDef) => Line[];

export interface System {
  /** Unique id, e.g. "core" or "psionics". */
  id: string;
  /** What it adds, in a sentence (shows up in docs and errors). */
  description?: string;
  /** Verb id (from packs/grammar) to handler. */
  actions?: Record<string, ActionHandler>;
  /** Event effect type (from packs/events) to handler. */
  effects?: Record<string, EffectHandler>;
}

export function combineSystems(systems: System[]) {
  const actions = new Map<string, { sys: string; fn: ActionHandler }>();
  const effects = new Map<string, { sys: string; fn: EffectHandler }>();
  for (const s of systems) {
    for (const [verb, fn] of Object.entries(s.actions ?? {})) {
      const prev = actions.get(verb);
      if (prev) throw new Error(`system ${s.id}: verb "${verb}" is already handled by ${prev.sys}`);
      actions.set(verb, { sys: s.id, fn });
    }
    for (const [type, fn] of Object.entries(s.effects ?? {})) {
      const prev = effects.get(type);
      if (prev) throw new Error(`system ${s.id}: effect "${type}" is already handled by ${prev.sys}`);
      effects.set(type, { sys: s.id, fn });
    }
  }
  return { actions, effects };
}
