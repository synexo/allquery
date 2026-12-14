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

// ---------------- generator version 2 ----------------

/** A genre: a costume the world wears where its axes are strong (packs/genres). */
export interface GenreDef extends Entry {
  name: string;
  /** Weight before the axes pull (a genre with no axes is the background everywhere). */
  base?: number;
  /** Axis name to signed gain: positive pulls toward the high end, negative toward the low end. */
  axes?: Record<string, number>;
  /** The genre's word for each neutral concept: currency, healer, light, energy, vessel, threat, ruler, faith. */
  costumes: Record<string, string>;
  /** Atmosphere lines for ground rooms, one picked per room. */
  air: string[];
  airChance: number;
  /** Things this genre leaves lying about (each on its own stream). */
  finds?: { kind: string; chance: number; biomes?: string[] }[];
  settlement: {
    chance: number;
    names: string;
    word: string;
    square: string;
    street: string;
    lines: string[];
    buildings: string[];
    trades: { id: string; word: string; kind: string }[];
    elder: string;
    residents: string[];
  };
  road: { title: string; line: string };
  /** Roles met in open country, from packs/people. */
  people: string[];
}

/** People of version 2: a role with a job and a range of knowledge (packs/people). */
export interface PersonDef extends Entry {
  role: string;
  job: string;
  /** How many regions around home this person knows (0 = only their own). */
  knows: number;
  /** Whether they know the deep history of the world. */
  lore?: boolean;
  weight?: number;
}

/** What happens where two genre forces meet (packs/forces). */
export interface ForceDef extends Entry {
  genres: [string, string];
  /** Minimum share of each genre at the cell. */
  min: number;
  name: string;
  line: string;
  chance: number;
  kinds?: string[];
}

/** A verb written as a rule over tags (packs/actions). */
export interface ActionDef extends Entry {
  verb: string;
  /** The target must carry every one of these tags. */
  needs: string[];
  /** ...and none of these. */
  not?: string[];
  /** Something carried or here must carry one of these tags. */
  tool?: string[];
  /** The room must carry one of these tags (from its biome, site or things). */
  place?: string[];
  effect: { state?: string; becomes?: string; yields?: string[] };
  text: string;
  noTool?: string;
  noPlace?: string;
}

/** A state a thing can be in, set by an action (packs/states). */
export interface StateDef extends Entry { word: string; adds?: string[]; removes?: string[]; examine?: string }

/** A material: a tag that implies others (packs/materials). */
export interface MaterialDef extends Entry { word: string; implies?: string[] }

/** One kind of deep-history event (packs/history). */
export interface HistoryDef extends Entry {
  genre: string;
  text: string;
  names: string;
  years: [number, number];
  words: string[];
}

/** A step of the guided first hour (packs/guide). */
export interface GuideDef extends Entry {
  order: number;
  verbs: string[];
  hint: string;
  /** Only hint this step when the room has this: 'actor', 'things' or 'readable'. */
  when?: string;
  /** For an 'actor' step when nobody is here: a hint toward the nearest settlement, with {dir} and {dist}. */
  away?: string;
}
