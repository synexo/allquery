/**
 * Bodies, the stat core and checks (stage 3).
 *
 * One small stat core every genre maps onto: body, mind, will, reflex and
 * presence (packs/stats). Origins and roles are tag bundles that lean those
 * stats, grant tags and abilities (packs/origins, packs/roles); mixing them is
 * just adding bundles, so any pairing works. Height is capped (no stat above
 * STAT_CAP, no skill above SKILL_CAP), so growth is mostly breadth.
 *
 * A check is deterministic: its roll comes from a named stream keyed by who,
 * what and the turn, so replaying the same commands from the same save gives
 * the same result every time.
 */
import type { Registry } from './packs.js';
import type { BundleDef, SkillDef, StatDef, AbilityDef } from './types.js';
import { stream, int } from './streams.js';

export const STAT_CAP = 6;
export const SKILL_CAP = 8;
export const NEED_MAX = 100;

export interface Body {
  hp: number;
  stamina: number;
  focus: number;
  hunger: number;
  thirst: number;
  fatigue: number;
  cold: number;
}

/** What stage 3 adds to a player (all optional, so older saves load). */
export interface Life {
  body?: Body;
  origin?: string;
  role?: string;
  /** Skill id to practice points (level grows with the square root). */
  skills?: Record<string, number>;
  /** Ability id to the turn it is ready again. */
  cool?: Record<string, number>;
  /** Tags someone has for a while (ability effects): tag to the turn it ends. */
  buffs?: Record<string, number>;
  vows?: string[];
  scars?: string[];
  milestones?: string[];
  /** What milestones unlocked. */
  unlocked?: { abilities?: string[]; tags?: string[]; stats?: Record<string, number>; spells?: string[] };
  /** Version 5: pooled power (mana, faith, psi) and the turn each last regained a point. */
  pools?: Record<string, number>;
  poolsAt?: Record<string, number>;
  /** Version 5: blessings and curses on them: id to the world clock when it ends. */
  afflictions?: Record<string, number>;
  deaths?: number;
  /** Version 42: until this turn, just brought back from death: nothing falls on you unprovoked. */
  grace?: number;
  /** Version 44: the weapon slung on entering a town whose law wants blades sheathed, taken in hand again on leaving. */
  slung?: string;
  /** Version 44: the curfew's warning: the day and town it was given for, and the turn. */
  curfewWarned?: { k: string; turn: number };
  /** Version 6: race, skin and looks, drawn at birth and kept or changed at the first reflection (engine/looks.ts). */
  look?: import('./looks.js').Look;
  /** Permadeath came: the character can only look. */
  ended?: boolean;
  /** What they hold ready and wear (thing ids; only counts while carried). */
  equipped?: { wield?: string; worn?: string[] };
  /** Recipes found (ids), for the journal and the make verb. */
  recipes?: string[];
  /** Counts of journal kinds, for milestones (kills, crafts, quests...). */
  tally?: Record<string, number>;
  /** The journal: what they did, saw and were told, each entry with its address. */
  journal?: import('./life.js').JournalEntry[];
  /** How many old entries were folded away to keep the journal bounded. */
  journalFolded?: number;
  /** Quests taken on, newest last. */
  quests?: QuestRecord[];
  // ----- stage 4 -----
  /** Moving quietly (the sneak verb), until they act openly. */
  sneaking?: boolean;
  /** The transport they ride (a thing id; it is kept at 'riding:<player id>'). Version 5. */
  riding?: string;
  /** Version 6: raiders closing on the vehicle you ride (in-fight state only: what they have taken). */
  raid?: { raider: string; hurt: number; n: number };
  /** Version 6: a young one on the way (from companions `a` and `b`, the `n`th bred), due at world clock `due`. */
  brood?: { a: string; b: string; due: number; n: number };
  /** Version 6: how many young have been bred, and how many things bound. */
  bred?: number;
  bound?: number;
  /** Version 6: the world year this character was born, which generation of their line they are, and the years the line's dead lived. */
  bornYear?: number;
  gen?: number;
  line?: { gen: number; died: number; age: number }[];
  /** An illness they carry: the disease, and the clock time it runs out. */
  sick?: { disease: string; until: number; since: number };
  /** Traps they have spotted (room keys), so they step around them. */
  traps?: Record<string, 1>;
  /** Version 26: the person someone sent the player to (their name and room), shown as a way to go until they get there. */
  aim?: { name: string; at: string };
  /** Version 46 (#101): a lasting thing seen in a shop and not yet affordable (its name, price, coin, the shop's room and keeper). */
  saving?: { name: string; price: number; cur: string; at: string; who: string };
  /** Version 25: rooms the player saw a sign of a trap before entering (they are on their guard there). */
  signs?: Record<string, 1>;
  /** Facts of their own past they have discovered (backstory, home, kin). */
  past?: string[];
  /** The last room the tick looked at for traps and arrivals. */
  lastTick?: string;
  // ----- stage 5 -----
  /** The name they go by now, if not their own (moderated player text), and names gone by before. */
  alias?: string;
  aliases?: string[];
  /** Tongues they speak (culture names), and practice toward ones they are learning. */
  tongues?: string[];
  tongueXp?: Record<string, number>;
  /** Who travels with them: tamed creatures and hired people. */
  companions?: Companion[];
  /** The realm whose throne they hold, if any. */
  rules?: string;
  /** Changed parts of the body (packs/augments): slot to augment id (a cyber arm, a mutation, a blessing). */
  parts?: Record<string, string>;
  /** Brews they have come to need: brew id to doses taken and the clock time of the last. */
  habits?: Record<string, { n: number; last: number }>;
  /** Brews found by trying (ids in packs/brews). */
  brews?: string[];
}

/** A companion (version 5): a bonded creature or a hired person, with loyalty, needs and memories. */
export interface Companion {
  /** The creature individual's id, or the person's actor id. */
  id: string;
  kind: 'creature' | 'person' | 'bound';
  /** Creature def id, or the person's role (or, for a bound thing, its binding id). */
  def: string;
  name: string;
  /** World clock when they joined, and when they were last fed or paid. */
  since: number;
  fed: number;
  /** Loyalty when last fed or paid (0 to 10); it falls by a point for each day their needs go unmet. */
  loyalty: number;
  /** The wage per week (people only), in `cur`. */
  wage?: number;
  cur?: string;
  /** Version 6: a young one bred from two companions carries its own tags (mixed from its parents) and attack. */
  tags?: string[];
  attack?: number;
  /** Version 6: what you see of a bound thing in the room ("Your clay golem stands behind you."). */
  line?: string;
  /** Version 6: a summoning fades at this world clock time. */
  until?: number;
}

/** A quest a player took on: a real need of a real person (packs/needs). */
export interface QuestRecord {
  /** need@actor#epoch: one need of one person in one stretch of days. */
  id: string; need: string; actor: string; actorName: string; home: string;
  epoch: number; type: string; state: 'open' | 'done' | 'failed';
  /** Version 41: told once that it will run out soon. */
  warned?: boolean;
  /** Version 45: set once the job's place was found out of reach (parked), so it no longer fills a hand of jobs. */
  stuck?: boolean;
  /** lost-animal: where the animal is; deliver: the room of the person to take it to. */
  target?: string; targetName?: string;
  /** cull: which creatures and how many; how many so far. */
  creature?: string; count?: number; progress?: number;
  /** Version 51: a cull's lair, and the kills of its kind near it so far (it is done at `count`). */
  lair?: string; kills?: number;
  /** lost-animal: it follows you now. deliver: the letter's id. */
  following?: boolean; item?: string;
  /** Version 46: the turn this person was found and began to follow (the picture says they are here, not beside you). */
  met?: number;
  /** Version 8: the named person it is about (escort, rescue, lost-person), and turns needed (guard). */
  who?: string; turns?: number;
  /** Version 47: how a captive was freed (quiet, seen, fought, ransom), and the turn the situation was last in view. */
  how?: string; scene?: number;
  /** Version 51 (#405): the turn the captive was last seen held by captors in the room. */
  held?: number;
  /** World clock when it fails if nobody finishes it. */
  until: number;
  /** The turn it was taken on (version 50): a job is never given up for another within `SWAP_WAIT` turns of it. */
  since?: number;
}

export function statsOf(reg: Registry, life: Life): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of reg.all<StatDef>('stats')) out[s.id] = 2;
  const add = (m?: Record<string, number>) => { for (const [k, v] of Object.entries(m ?? {})) if (k in out) out[k] = out[k]! + v; };
  if (life.origin) add(reg.get<BundleDef>('origins', life.origin)?.stats);
  if (life.role) add(reg.get<BundleDef>('roles', life.role)?.stats);
  add(life.unlocked?.stats);
  for (const id of Object.keys(life.afflictions ?? {})) add(reg.get<{ stats?: Record<string, number> } & import('./packs.js').Entry>('curses', id)?.stats);
  for (const id of Object.values(life.parts ?? {})) add(reg.get<{ stats?: Record<string, number> } & import('./packs.js').Entry>('augments', id)?.stats);
  for (const k of Object.keys(out)) out[k] = Math.max(1, Math.min(STAT_CAP, out[k]!));
  return out;
}

export const maxHp = (stats: Record<string, number>) => 10 + 3 * (stats.body ?? 2);
export const maxStamina = (stats: Record<string, number>) => 6 + 2 * (stats.body ?? 2) + (stats.reflex ?? 2);
export const maxFocus = (stats: Record<string, number>) => 6 + 2 * (stats.mind ?? 2) + (stats.will ?? 2);

export function freshBody(stats: Record<string, number>): Body {
  return { hp: maxHp(stats), stamina: maxStamina(stats), focus: maxFocus(stats), hunger: 10, thirst: 10, fatigue: 0, cold: 0 };
}

export function skillLevel(reg: Registry, life: Life, skill: string): number {
  const base = (life.origin ? reg.get<BundleDef>('origins', life.origin)?.skills?.[skill] : 0) ?? 0;
  const role = (life.role ? reg.get<BundleDef>('roles', life.role)?.skills?.[skill] : 0) ?? 0;
  const pts = life.skills?.[skill] ?? 0;
  return Math.min(SKILL_CAP, base + role + Math.floor(Math.sqrt(pts / 4)));
}

/** Practice a skill. Returns the new level if it rose. */
export function practise(reg: Registry, life: Life, skill: string, pts = 1): number | null {
  if (!reg.get<SkillDef>('skills', skill)) return null;
  const before = skillLevel(reg, life, skill);
  (life.skills ??= {})[skill] = (life.skills[skill] ?? 0) + pts;
  const after = skillLevel(reg, life, skill);
  return after > before ? after : null;
}

/** Tags someone carries in themselves: origin, role, unlocks, scars and live ability effects. */
export function selfTags(reg: Registry, life: Life, turn: number): string[] {
  const t = new Set<string>();
  for (const b of [life.origin ? reg.get<BundleDef>('origins', life.origin) : undefined, life.role ? reg.get<BundleDef>('roles', life.role) : undefined]) for (const x of b?.tags ?? []) t.add(x);
  for (const x of life.unlocked?.tags ?? []) t.add(x);
  for (const x of life.scars ?? []) t.add(x);
  for (const id of Object.values(life.parts ?? {})) for (const x of reg.get<{ tags?: string[] } & import('./packs.js').Entry>('augments', id)?.tags ?? []) t.add(x);
  for (const [x, until] of Object.entries(life.buffs ?? {})) if (until > turn) t.add(x);
  return [...t];
}

/** Abilities someone can use: from origin, role and milestones. */
export function abilitiesOf(reg: Registry, life: Life): AbilityDef[] {
  const ids = new Set<string>();
  for (const b of [life.origin ? reg.get<BundleDef>('origins', life.origin) : undefined, life.role ? reg.get<BundleDef>('roles', life.role) : undefined]) for (const x of b?.abilities ?? []) ids.add(x);
  for (const x of life.unlocked?.abilities ?? []) ids.add(x);
  return [...ids].map((id) => reg.get<AbilityDef>('abilities', id)).filter((a): a is NonNullable<typeof a> => !!a);
}

/**
 * A deterministic check: a d10 from the stream (who, purpose, turn) plus a stat
 * and a skill, against a difficulty. Same save + same commands = same result.
 */
export function check(S: number, who: string, purpose: string, turn: number, bonus: number, difficulty: number): { ok: boolean; roll: number; margin: number } {
  const roll = int(stream(S, 'check', who, purpose + ':' + turn), 1, 10);
  const margin = roll + bonus - difficulty;
  return { ok: margin >= 0, roll, margin };
}

/** Damage after resistance: never below zero. */
export function afterResist(amount: number, type: string, resist: Record<string, number>): number {
  return Math.max(0, amount - (resist[type] ?? 0));
}

/** A need's word for the status line. */
export function needWord(n: number, words: [string, string, string, string]): string {
  return n < 40 ? words[0] : n < 70 ? words[1] : n < 90 ? words[2] : words[3];
}
