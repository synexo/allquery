/**
 * The storyteller (generator v51, the storyteller design): one chooser that paces tap-through play, opt-in by command
 * (`storyteller on`). Off, nothing here changes a thing: every system fires on its own clock as before.
 *
 * On, it keeps one tension number for the player, worked out each acting turn from facts the game already keeps (hurt
 * taken, a fight, a job about to run out, sleep, a scene of release), and from tension and the turns since the last beat
 * it names the run's phase: quiet, build, peak or release. The systems ask it (`lets`) before they begin a beat of their
 * own (a scene, a visitor, a stop on the road, a setback) and tell it when one began (`noteBeat`), so the beats come
 * spaced and shaped: build beats when a stretch has been quiet, nothing new at a peak, release beats as it eases.
 *
 * The hard rule: it only orders what normal play brings. It never writes to the world, never changes odds, strength,
 * prices, pay or a clock. Everything it keeps is on the player (`player.story`), like the curator's notes.
 */
import type { GameContext } from './game.js';

/** Version 51: the storyteller (opt-in). */
export const STORY_V = 51;
/** Tension at or above this is a peak; below LULL after a peak, the release is over. */
export const PEAK = 60, LULL = 25;
/** Tension eases toward REST by EASE of what is above it each turn while it builds, EASE_AFTER once a peak is past. */
export const REST = 8, EASE = 0.03, EASE_AFTER = 0.15;
/** Turns between two beats: GAP after a quiet stretch, more while tension is up; release beats need only RELEASE_GAP. */
export const GAP = 5, GAP_HIGH = 12, RELEASE_GAP = 5;
/** With no destiny step for STALL turns, build beats must serve the aim (movers, systems/destiny.ts). */
export const STALL = 60;
/** A beat that serves the aim needs only this many turns since the last that built. */
export const AIM_GAP = 3;
/** Two beats that build are never closer than this. */
export const HIGH_GAP = 10;
/** One kind of breather is at most this share of the beats outside a release. */
export const RELEASE_SHARE = 0.26;
/** A breather that serves the aim (a visitor whose answers bring the next step nearer) may be this share. */
export const AIM_SHARE = 0.29;
/** The beat log keeps this many entries. */
export const LOG_MAX = 400;

export type Phase = 'quiet' | 'build' | 'peak' | 'release';
/** What a beat is for the run's shape: it builds tension, it is the peak itself, it lets tension go, or it is a choice. */
export type Cls = 'build' | 'peak' | 'release' | 'choice';
export interface Story {
  on: boolean;
  tension: number;
  /** The turn of the last beat begun, and of the last that built or was a choice, with its kind. */
  last?: number; lastBuild?: number; kind?: string; releaseKind?: string;
  /** A peak was reached and the release isn't over. */
  peaked?: boolean;
  /** Health at the end of the last turn, to read hurt taken. */
  hp?: number;
  /** Peaks and lulls reached, as turns. */
  peaks?: number[]; lulls?: number[];
  /** The beats: turn, kind, class, tension then, the act it served (when it did). */
  log?: [number, string, Cls, number, string?][];
  /** The turn tension was last worked out. */
  at?: number;
}

export const storyOf = (c: GameContext): Story | undefined => (c.player as { story?: Story }).story;
/** The storyteller is on for this player. */
export const storyOn = (c: GameContext): boolean => c.version >= STORY_V && !!storyOf(c)?.on;
/** Turns since the last destiny step of the aim (set by systems/destiny.ts through `stallHook`). */
export let stallOf: (c: GameContext) => number = () => 0;
export function stallHook(f: (c: GameContext) => number): void { stallOf = f; }
/** The destiny aimed at now, by id (set by systems/destiny.ts through `aimHook`). */
export let aimNow: (c: GameContext) => string | undefined = () => undefined;
export function aimHook(f: (c: GameContext) => string | undefined): void { aimNow = f; }
/** The act the player is in now, by id (set by systems/acts.ts through `actHook`). */
export let actOf: (c: GameContext) => string | undefined = () => undefined;
export function actHook(f: (c: GameContext) => string | undefined): void { actOf = f; }
/** The run is stalled on its aim (reads only). */
export const stalled = (c: GameContext): boolean => storyOn(c) && stallOf(c) >= STALL;

/** The run's phase now (reads only). */
export function phaseOf(c: GameContext): Phase {
  const s = storyOf(c);
  if (!s) return 'quiet';
  if (s.tension >= PEAK) return 'peak';
  if (s.peaked) return 'release';
  const since = (c.player.turn ?? 0) - (s.lastBuild ?? -1e9);
  return since >= (s.tension > 40 ? GAP_HIGH : GAP) ? 'build' : 'quiet';
}

/**
 * May a system begin a beat of this class now? Off, always. On: a peak beat (an act's climax or set piece) once HIGH_GAP
 * turns have passed since the last that built; a release beat while easing or quiet, a few turns after the last, with no
 * one kind of breather crowding the rest; a build beat or a choice only once the stretch has
 * been quiet long enough, never the same kind twice running, and while the aim is stalled only a beat that serves it
 * (`aim`), any other after twice the gap. Reads only.
 */
export function lets(c: GameContext, cls: Cls, kind: string, aim = false): boolean {
  if (!storyOn(c)) return true;
  const s = storyOf(c)!, ph = phaseOf(c), t = c.player.turn ?? 0, since = t - (s.last ?? -1e9);
  if (cls === 'peak') return t - (s.lastBuild ?? -1e9) >= HIGH_GAP;
  // (a breather: any time but at a peak, a few turns after the last beat)
  // (and no one kind of breather is more than RELEASE_SHARE of the beats, outside the release after a peak)
  if (cls === 'release') return ph !== 'peak' && since >= (aim ? AIM_GAP : RELEASE_GAP) && (ph === 'release' || kindShare(s, kind) < (aim ? AIM_SHARE : RELEASE_SHARE));
  // (a beat that serves the aim is never held back for long: the storyteller spaces what fills the road, never progress)
  if (aim) return ph !== 'peak' && t - (s.lastBuild ?? -1e9) >= (cls === 'build' ? HIGH_GAP : AIM_GAP);
  if (ph !== 'build') return false;
  if (cls === 'build' && t - (s.lastBuild ?? -1e9) < HIGH_GAP) return false;
  if (s.kind === kind) return false;
  // (stalled on the aim: a beat that serves it at once, any other only after twice the gap, so the mover gets its turns)
  if (stalled(c) && !aim && t - (s.lastBuild ?? -1e9) < 2 * (s.tension > 40 ? GAP_HIGH : GAP)) return false;
  return true;
}

/** One kind of beat as a share of the last beats. */
function kindShare(s: Story, kind: string): number {
  const log = (s.log ?? []).slice(-30);
  return log.length < 6 ? 0 : log.filter((e) => e[1] === kind).length / log.length;
}
/** How much a beat of each class moves tension when it begins. */
const PUSH: Record<Cls, number> = { build: 16, peak: 30, release: -14, choice: 4 };
/** A beat began: noted, and tension moved by its class. */
export function noteBeat(c: GameContext, kind: string, cls: Cls, act?: string): void {
  if (!storyOn(c)) return;
  const s = storyOf(c)!, t = c.player.turn ?? 0;
  s.last = t;
  if (cls === 'release') s.releaseKind = kind; else { s.lastBuild = t; s.kind = kind; }
  s.tension = clamp(s.tension + PUSH[cls]);
  const log = (s.log ??= []);
  log.push([t, kind, cls, Math.round(s.tension), ...(act ? [act] : [])] as [number, string, Cls, number, string?]);
  if (log.length > LOG_MAX) log.splice(0, log.length - LOG_MAX);
  mark(c, s);
}
/** Tension moved by something that happened (hurt, a fight, sleep), outside any beat. */
export function feel(c: GameContext, by: number): void {
  if (!storyOn(c)) return;
  const s = storyOf(c)!;
  s.tension = clamp(s.tension + by);
  mark(c, s);
}
/** Each acting turn: tension eases toward rest. */
export function ease(c: GameContext): void {
  if (!storyOn(c)) return;
  const s = storyOf(c)!;
  if (s.tension > REST) s.tension = Math.max(REST, s.tension - Math.max(0.5, (s.tension - REST) * (s.peaked ? EASE_AFTER : EASE)));
  mark(c, s);
}
/** Peaks and lulls, noted as they are reached. */
function mark(c: GameContext, s: Story): void {
  const t = c.player.turn ?? 0;
  if (s.tension >= PEAK && !s.peaked) { s.peaked = true; (s.peaks ??= []).push(t); if (s.peaks.length > 100) s.peaks.shift(); }
  if (s.peaked && s.tension < LULL) { s.peaked = false; (s.lulls ??= []).push(t); if (s.lulls.length > 100) s.lulls.shift(); }
}
const clamp = (n: number) => Math.max(0, Math.min(100, n));

/** Turns the storyteller on or off (the `storyteller` command). */
export function setStory(c: GameContext, on: boolean): void {
  const p = c.player as { story?: Story };
  p.story ??= { on, tension: REST };
  p.story.on = on;
  if (on) p.story.hp ??= c.player.body?.hp;
}
