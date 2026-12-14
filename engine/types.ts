/** Shapes of the pack entries the engine reads. Packs may carry more fields (open schemas). */
import type { Entry } from './packs.js';

export interface BiomeDef extends Entry {
  label: string;
  passable: boolean;
  regionWord: string;
  glyph?: string;
  water?: boolean;
  thick?: boolean;
  blockedText?: string;
  lines?: string[];
  more?: string[];
  objects?: string[];
  tags?: string[];
}

export interface SiteDef extends Entry {
  name: string;
  scale: 'landmark' | 'minor';
  words: string[];
  biomes: string[];
  desc: string;
  chance?: number;
  up?: boolean;
  upBiome?: string;
  down?: boolean;
  downBiome?: string;
  water?: boolean;
  actorChance?: number;
  actorRole?: string;
  fixtures?: string[];
  extras?: { kind: string; chance: number }[];
}

export interface KindDef extends Entry {
  adjectives: string[];
  portable: boolean;
  examine: string[];
  tags?: string[];
  container?: { holds: string[]; min: number; max: number; alwaysOpen?: boolean };
  writing?: 'note' | 'marks' | string;
  /** Appear on their own in rooms of these biomes, decided by the kind's own stream. */
  spawn?: { biomes: string[]; chance: number; z?: number };
  art?: { icon?: string; color?: string };
}

export interface NameDef extends Entry {
  parts: (string[] | { chance: number; options: string[] })[];
}

export interface ActorDef extends Entry { role: string; where: 'site' | 'open'; weight?: number }
export interface TraitDef extends Entry { greet: string; self: string }
export interface PhraseDef extends Entry { options: string[] }

export interface VerbDef extends Entry {
  words: string[];
  args: 'none' | 'object' | 'direction' | 'topic' | 'text';
  help?: string;
  meta?: boolean;
}
export interface DirectionDef extends Entry { words: string[]; name: string; dx: number; dy: number; dz: number; opposite: string }
export interface FillerDef extends Entry { words: string[] }

export interface LatentDef extends Entry {
  /** What carries it: 'actor' or 'thing'. */
  appliesTo: ('actor' | 'thing')[];
  /** Chance that a carrier has it at all. */
  chance: number;
  /** Shown when examining a carrier once it has woken. */
  awakenedText?: string;
}

export interface EventEffect { type: string; [k: string]: unknown }
export interface EventDef extends Entry {
  trigger: { turn: number };
  message: string;
  effects: EventEffect[];
}

/** A rare authored room with tag-filled slots (packs/setpieces). */
export interface SetpieceDef extends Entry {
  biomes: string[];
  chance: number;
  title?: string;
  line: string;
  fixtures?: string[];
  slots?: { kinds: string[]; chance: number }[];
}
