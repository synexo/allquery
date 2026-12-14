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
import type { Art4 } from './art/scene.js';
import type { ArtSpec } from './art/views.js';
import type { Intent } from './grammar.js';
import type { EventDef, EventEffect } from './types.js';
import type { GameContext } from './game.js';

export type LineType = 'title' | 'text' | 'dim' | 'npc' | 'exits' | 'pre' | 'meta' | 'event' | 'hint' | 'suggest' | 'art';
/**
 * One line of output. `opts` (on 'suggest' lines) are real commands a client may
 * offer as taps; the text always says the same thing for clients that can't.
 */
export interface Line {
  t: LineType; s: string; arg?: string; opts?: string[];
  /** Version 4 'art' lines: a picture (a map, a close-up, a portrait) drawn from these facts; `s` is the same picture in words. */
  art?: ArtSpec;
}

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
  /**
   * Verbs this system handles by reading pack data rather than with a handler of
   * their own (e.g. every verb that has a rule in packs/actions). Returns true
   * for a verb it takes. Lets a pack add a verb with no code at all.
   */
  claims?: (verb: string, registry: import('./packs.js').Registry) => boolean;
  /** The handler for claimed verbs. */
  rules?: ActionHandler;
  /**
   * Called after every turn that acted (games at version 3 and later), in
   * system order: needs, weather, creatures and anything else that moves with
   * time. Returns lines to show after the action's own.
   */
  tick?: (ctx: GameContext) => Line[];
  /** Extra sentences for a room's description (games at version 3 and later). */
  describe?: (ctx: GameContext) => string[];
  /** Extra lines after a room's description (creatures, people on their rounds). */
  present?: (ctx: GameContext) => Line[];
  /**
   * Version 4 scenes: add what this system knows to the picture (a sick
   * person, a traveller, a sprung trap). Draw only what the player could see;
   * every field you set must have a visual (tests/art.test.ts).
   */
  picture?: (ctx: GameContext, art: Art4) => void;
}

/** The handler for a verb: a system's own handler first, then a system that claims it from pack data. */
export function handlerFor(combined: ReturnType<typeof combineSystems>, systems: System[], verb: string, registry: import('./packs.js').Registry): ActionHandler | undefined {
  const own = combined.actions.get(verb);
  if (own) return own.fn;
  for (const s of systems) if (s.rules && s.claims?.(verb, registry)) return s.rules;
  return undefined;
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
