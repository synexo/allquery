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
  /** Version 3: a weapon (damage, type, ranged, the stat it uses). */
  weapon?: { damage: number; type: string; ranged?: boolean; stat?: string };
  /** Version 3: worn armour or clothing: resistance per damage type. */
  armour?: Record<string, number>;
  /** Version 3: eating or drinking it: how much hunger and thirst it takes away, and healing. */
  nourish?: { hunger?: number; thirst?: number; heal?: number };
  /** Version 3: a mass noun ("some bread", not "a bread"). */
  mass?: boolean;
  /** Version 3: a lock, opened by a key with this tag (or picked at this difficulty). */
  lock?: { key: string; difficulty: number; chance: number };
  /** Version 3: a fixed worth, added to the worth of its tags. */
  value?: number;
  /** Version 3: shared (one for everyone, first come), personal (each player finds their own) or secret. */
  stock?: 'shared' | 'personal' | 'secret';
  /** Version 5: power held in it (charge, fuel) when new; spent amounts are a `power` prop. */
  power?: Record<string, number>;
  /** Version 5: using it restores a pooled source (mana, faith, psi). */
  refills?: Record<string, number>;
  /** Version 5: a book that teaches spells of this source to whoever studies it. */
  teaches?: string;
  /** Version 5: grants wishes, with this much power when new. */
  wishes?: number;
}

export interface NameDef extends Entry {
  parts: (string[] | { chance: number; options: string[] })[];
}

export interface ActorDef extends Entry { role: string; where: 'site' | 'open'; weight?: number }
export interface TraitDef extends Entry { greet: string; self: string }
export interface PhraseDef extends Entry { options: string[] }

export interface VerbDef extends Entry {
  words: string[];
  /** 'line' (stage 7): everything typed after the verb is one text, chained commands and all (talk, letters). */
  args: 'none' | 'object' | 'direction' | 'topic' | 'text' | 'line';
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
  /** Tags its shops never sell, because they don't belong in this world (no gadgets in a world of swords). */
  shuns?: string[];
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

// ---------------- generator version 3 ----------------

/** A season of the world year (packs/seasons), in order. */
export interface SeasonDef extends Entry {
  order: number;
  word: string;
  /** Added to the temperature field (0..1) everywhere in this season. */
  temp: number;
  /** Lines for open ground, one picked per room per season. */
  lines: string[];
}

/** A kind of weather (packs/weather). Weather is a function of region and world time. */
export interface WeatherDef extends Entry {
  word: string;
  weight: number;
  /** Only in these genres' regions (all genres if absent). */
  genres?: string[];
  /** Temperature range (field + season) it can happen in. */
  temp?: [number, number];
  /** Moisture range it can happen in. */
  moist?: [number, number];
  /** How much it darkens the day (0 none, 1 dim, 2 dark). */
  dim?: number;
  /** What it does to someone out in it: cold, wet, hot (clothing tags and shelter answer these). */
  exposure?: string[];
  lines: string[];
}

/** A hazard zone (packs/hazards): a field of its own where a genre or biome allows it. */
export interface HazardDef extends Entry {
  word: string;
  genres?: string[];
  biomes?: string[];
  /** The zone covers cells where its own noise field is above this (0..1). */
  threshold: number;
  /** Damage type it deals, and how much every few turns. */
  damage: string;
  amount: number;
  every: number;
  /** Carried or worn things with any of these tags protect. */
  protect: string[];
  line: string;
  warn: string;
  /** How dangerous the zone makes a place (adds to danger). */
  danger?: number;
}

/** A damage type (packs/damage). Things resist by tag. */
export interface DamageDef extends Entry { word: string; verb: string }

/** One of the five universal stats (packs/stats). */
export interface StatDef extends Entry { word: string; about: string }

/** A skill: rises with use, leans on one stat (packs/skills). */
export interface SkillDef extends Entry { word: string; stat: string; verbs: string[] }

/** An origin or a role: a bundle of stat leanings, tags and abilities (packs/origins, packs/roles). */
export interface BundleDef extends Entry {
  word: string;
  genres?: string[];
  stats: Record<string, number>;
  tags?: string[];
  abilities?: string[];
  skills?: Record<string, number>;
  story?: string;
  /** Roles only: which jobs (people) can teach it. */
  teachers?: string[];
}

/** An ability: an action with a cost (packs/abilities). */
export interface AbilityDef extends Entry {
  word: string;
  words: string[];
  /** What it does: damage to a target, healing to the user, or a tag the user takes for a while. */
  effect: { damage?: number; type?: string; heal?: number; ranged?: boolean; grants?: string; turns?: number };
  cost: { resource: 'stamina' | 'focus'; amount: number };
  cooldown: number;
  stat: string;
  text: string;
}

/** A creature (packs/creatures): a thing with needs, behaviour and a body. */
export interface CreatureDef extends Entry {
  word: string;
  plural?: string;
  genres?: string[];
  biomes: string[];
  z?: number;
  /** Lairs per room chance, scaled by place danger band. */
  chance: number;
  /** Danger band 0 (harmless) to 5 (deadly). */
  danger: number;
  behaviour: 'wary' | 'territorial' | 'predator' | 'tame' | 'curious';
  /** Version 51: a cousin of this creature (engine/creatures.ts `kinOf`): it fights as that one does and stands in for
   *  some of its lairs in places drawn at v51, never drawn by its own chance. */
  like?: string;
  hp: number;
  attack: number;
  damage: string;
  defence: number;
  resist?: Record<string, number>;
  /** Rooms it wanders from its lair (0 = stays). */
  range: number;
  group?: [number, number];
  /** What it leaves when killed (kinds). */
  /** A lair boss (stage 4): rare, strong, and guards a hoard whose provenance is real. */
  boss?: boolean;
  yields?: string[];
  tags?: string[];
  lines: { here: string; attack: string; flee: string; dies: string };
  /** World days before a killed one's lair has a new one. */
  recovers: number;
}

/** A crafting rule (packs/recipes): inputs by tags, a tool, a place, and the result. */
export interface RecipeDef extends Entry {
  makes: string;
  inputs: { tags: string[]; count?: number }[];
  tool?: string[];
  place?: string[];
  skill?: number;
  text: string;
}

/** How dying works where a genre holds (packs/deaths). */
export interface DeathDef extends Entry {
  genre: string;
  /** Where you wake: a site word, a settlement or the start. */
  wake: string;
  /** What it costs: drop everything into a grave, a scar, or a debt to the healers. */
  cost: ('grave' | 'scar' | 'debt')[];
  text: string;
  scar?: string;
  debt?: number;
}

/** A milestone (packs/milestones): a first deed that unlocks something. */
export interface MilestoneDef extends Entry {
  word: string;
  /** What counts: a journal entry kind, optionally with a minimum. */
  when: { kind: string; min?: number; danger?: number };
  unlocks: { ability?: string; tag?: string; stat?: string };
  text: string;
}

/** A vow (packs/vows): an optional challenge rule. */
export interface VowDef extends Entry { word: string; forbids: string[]; text: string; permadeath?: boolean }

/** A need an actor can have (packs/needs): the seed of a quest. */
export interface NeedDef extends Entry {
  word: string;
  /** Which jobs (people ids) can have it. */
  jobs?: string[];
  genres?: string[];
  type: 'lost-animal' | 'fetch' | 'deliver' | 'cull'
    // generator version 8
    | 'lost-person' | 'escort' | 'rescue' | 'recover' | 'retrieve' | 'investigate' | 'repair' | 'cure' | 'guard' | 'negotiate' | 'smuggle';
  /** recover and retrieve: what was lost (kind ids, one drawn). smuggle: the goods (kind ids; one carrying the destination's banned tag). */
  items?: string[];
  /** Kinds the person may give besides coin when it is done (one drawn): what they have to give. */
  gifts?: string[];
  /** A chain: when this is met, the person's need becomes this one (a need marked `chained`). */
  then?: string;
  /** Only ever the next step of a chain, never drawn by itself. */
  chained?: boolean;
  /** guard: acting turns to stand watch. */
  turns?: number;
  /** investigate: what to look into ('landmark', 'dungeon' or 'any'). */
  what?: string;
  /** negotiate: how hard the talk is. */
  difficulty?: number;
  /** escort, lost-person, rescue: who it is about (a word: 'apprentice', 'daughter'). */
  who?: string;
  /** fetch: tags the wanted thing must carry. lost-animal and cull: creature ids. */
  wants?: string[];
  creatures?: string[];
  chance: number;
  ask: string;
  thanks: string;
  fail: string;
  /** World days before it fails if nobody helps. */
  days: number;
}

/** Item value per tag (packs/values): an item's worth is worked out from its tags. */
export interface ValueDef extends Entry { tag: string; value: number }

/** A daily routine for a job (packs/schedules): where they are at each part of the day. */
export type Whereabouts = 'home' | 'work' | 'field' | 'square';
export interface ScheduleDef extends Entry { jobs: string[]; night: Whereabouts; day: Whereabouts; dusk: Whereabouts; dawn: Whereabouts }

/** A shop kept by a job (packs/shops): what it sells and buys by tag, and its weekly float. */
export interface ShopDef extends Entry {
  word: string; jobs: string[]; sells: string[]; buys: string[]; made?: string[]; float: number;
  lines: { open: string; closed: string };
}
