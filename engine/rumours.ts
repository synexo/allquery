/**
 * Deeds, rumours and reputation (stage 4).
 *
 * A deed is what a character did, tagged with values (packs/deeds,
 * packs/virtues) and saved as a `deed` delta with its place and time. News of
 * it travels: it is heard where it happened a couple of world hours later, and
 * one region further every half a world day, up to RUMOUR_RANGE regions. Each
 * town it passes through may retell it a little wrong (packs/rumours): the
 * wolf grows into a monster, a shove becomes a beating, the place drifts, the
 * name is lost. Each rumour keeps its source deed and a truth value.
 *
 * Reputation is how each faction sees you from what it has heard: a realm or
 * an order weighs each deed it knows of by its own values (no single good-evil
 * axis), and a little of what its friends and enemies think rubs off. People
 * in a town read their realm's view of you, so a town that never heard of your
 * crime doesn't care.
 *
 * Everything is a pure function of the deed log, the seed and the clock.
 */
import type { GameContext } from './game.js';
import type { Delta } from './deltas.js';
import type { Resolved } from './packs.js';
import { realMsFor } from './clock.js';
import { worldDay } from './calendar.js';
import { draw, pickWeighted, stream } from './streams.js';
import { REGION_SIZE } from './world.js';

export const RUMOUR_RANGE = 6;
/** World minutes before news is heard where it happened, then per region it travels. */
export const LOCAL_MIN = 120, HOP_MIN = 12 * 60;
export const DISTORT_CHANCE = 0.35;

export interface DeedDef { id: string; values: Record<string, number>; verbs: string[]; sizes: string[]; spreads: boolean; [k: string]: unknown }
export interface DistortionDef { id: string; weight: number; field: 'size' | 'verb' | 'where' | 'who'; line: string; [k: string]: unknown }

export interface DeedDelta {
  did: string; by: string; t: number; act: string; who: string; at: string; what: string; place: string;
  /** Version 5: the disguise worn (its kind) and the name gone by, if any, when it was done. */
  mask?: string; as?: string;
  /** Version 6: how the doer looked when it was done barefaced ("a tall copper-haired elven woman"). */
  face?: string;
  /** Version 44: how it is told (a deeds entry that is a form of `act`: a rescue, a watch kept), if not as `act` itself. */
  form?: string;
}

/**
 * Identity (version 5, systems/identity.ts sets these): what a player looks
 * like now, and whether people in a region who have heard of a deed see that
 * it was them. News of a masked deed tells of the mask, not the face; a deed
 * done barefaced is pinned on you unless you're disguised now and nobody sees
 * through it.
 */
export const identityHooks: {
  look?: (c: GameContext) => { mask: string | null; as: string | null; face?: string | null };
  recognised?: (c: GameContext, d: DeedDelta, rx: number, ry: number) => boolean;
} = {};
export interface Rumour {
  deed: DeedDelta; def: Resolved<DeedDef>;
  /** When it reached the listener (clock ms) and how many regions it came. */
  arrived: number; hops: number;
  text: string; truth: number;
  /** How much worse or bigger than the truth (0 = as it happened). */
  swell: number;
}

/** Record a deed (version 4 games). `what` names the one it was done to; `place` where. */
/** Version 44: deeds told in the words of their form (packs/deeds/v44-forms.json: "rescued Belo", not "saved" the one who asked). */
export const FORM_V = 44;
/** The words a deed is told in: its form's verbs and sizes, if it has one, else its own. */
export const wordsOf = (c: GameContext, d: DeedDelta, def: DeedDef): DeedDef => (d.form ? c.registry.get<DeedDef>('deeds', d.form) ?? def : def);
export function recordDeed(c: GameContext, act: string, what: string, place?: string, form?: string): void {
  if (c.version < 4) return;
  const D = c.registry.get<DeedDef>('deeds', act);
  if (!D) return;
  const [x, y] = c.pos();
  const rm = c.world.room(x, y, 0);
  const look = c.version >= 5 ? identityHooks.look?.(c) : undefined;
  c.record({ op: 'deed', act, who: c.player.id, at: c.key(), what, place: place ?? rm.settlement?.name ?? c.world.regionOf(x, y).name, ...(look?.mask ? { mask: look.mask } : {}), ...(look?.as ? { as: look.as } : {}), ...(look?.face && !look.mask ? { face: look.face } : {}), ...(form && c.registry.get<DeedDef>('deeds', form) ? { form } : {}) });
}

const regionOfKey = (k: string): [number, number] => { const [x, y] = k.split(',').map(Number) as [number, number]; return [Math.floor(x / REGION_SIZE), Math.floor(y / REGION_SIZE)]; };

let memo: { log: Delta[]; n: number; deeds: DeedDelta[] } | null = null;
export function deedsOf(c: GameContext): DeedDelta[] {
  const log = c.store.log;
  if (memo && memo.log === log && memo.n === log.length) return memo.deeds;
  const deeds = log.filter((d) => d.op === 'deed' && d.did && typeof d.t === 'number') as unknown as DeedDelta[];
  memo = { log, n: log.length, deeds };
  return deeds;
}

/** One deed as heard in a region: null if the news hasn't got there (yet, or ever). */
export function rumourAt(c: GameContext, d: DeedDelta, rx: number, ry: number, now = c.clock.now()): Rumour | null {
  const def = c.registry.get<DeedDef>('deeds', d.act);
  if (!def) return null;
  const [dx, dy] = regionOfKey(d.at);
  const hops = Math.max(Math.abs(rx - dx), Math.abs(ry - dy));
  if (hops > (def.spreads ? RUMOUR_RANGE : 0)) return null;
  const arrived = d.t + realMsFor(LOCAL_MIN + hops * HOP_MIN);
  if (now < arrived) return null;
  // each town on the way may tell it a little wrong
  const dists = c.registry.all<DistortionDef>('rumours');
  let size = 0, verb = 1, blur = false, drift: [number, number] | null = null, n = 0;
  if (def.verbs.length < 2) verb = 0;
  for (let i = 1; i <= hops; i++) {
    if (draw(c.world.S, 'rumour', d.did, 'hop:' + i) >= DISTORT_CHANCE || !dists.length) continue;
    const k = pickWeighted(stream(c.world.S, 'rumour', d.did, 'kind:' + i), dists);
    n++;
    if (k.field === 'size') size++;
    else if (k.field === 'verb') verb++;
    else if (k.field === 'who') blur = true;
    else if (k.field === 'where') { const r = stream(c.world.S, 'rumour', d.did, 'drift:' + i); drift = [dx + (r() < 0.5 ? -1 : 1), dy + (r() < 0.5 ? -1 : 1)]; }
  }
  // a planted rumour is told as it was whispered: nobody knows who started it, and nobody knows if it is true
  if (d.act === 'plant') return { deed: d, def, arrived, hops, text: 'They say ' + d.what + '.', truth: 0, swell: 0 };
  const who = blur ? 'a stranger' : d.mask ? 'someone in ' + (/^[aeiou]/.test(d.mask) ? 'an ' : 'a ') + d.mask : d.as ? d.as : c.nameOfPlayer(d.who) === 'you' ? 'you' : c.nameOfPlayer(d.who);
  const where = drift ? c.world.regionName(drift[0], drift[1]) : d.place;
  const W = wordsOf(c, d, def);
  const v = W.verbs[Math.min(verb, W.verbs.length - 1)]!;
  // a verb like 'broke the law in' takes the place itself as its object
  const placeVerb = / (in|of|through)$/.test(v);
  const what = W.sizes[Math.min(size, W.sizes.length - 1)]!.replace('{what}', placeVerb ? where : d.what);
  // version 6: news tells how the doer looked; if you have changed since, it no longer sounds like you
  const faceNow = d.face && who === 'you' ? identityHooks.look?.(c).face ?? null : null;
  const like = who === 'you' && (!d.face || d.face === faceNow);
  const text = (like ? 'They say a traveller who looks a lot like you' : who === 'you' ? 'They say ' + d.face : 'They say ' + who) + ' ' + v + ' ' + what + (placeVerb ? '' : ' near ' + where) + '.';
  const swell = size + Math.max(0, verb - 1);
  return { deed: d, def, arrived, hops, text, truth: Math.max(0, Math.round((1 - 0.2 * n) * 100) / 100), swell };
}

/** Rumours heard in a region by now, newest first. */
export function rumoursAt(c: GameContext, rx: number, ry: number, now = c.clock.now()): Rumour[] {
  const out: Rumour[] = [];
  for (const d of deedsOf(c)) { const r = rumourAt(c, d, rx, ry, now); if (r) out.push(r); }
  return out.sort((a, b) => b.arrived - a.arrived || (a.deed.did < b.deed.did ? -1 : 1));
}

/** How one faction sees a player from the deeds it has heard of in a region: a number, about -10 to 10. */
export function standingWith(c: GameContext, weights: Record<string, number>, rx: number, ry: number, pid = c.player.id, now = c.clock.now()): number {
  let s = 0;
  // version 51 (fun recovery): what a faction holds against one kind of deed goes only GRUDGE deep, so a realm that
  // frowns on kindness can still be won over by deeds it values (a run's kind acts in town sank its home realm's view to
  // -10 for good, and the power road never opened)
  const grudge = c.version >= GRUDGE_V ? new Map<string, number>() : null;
  for (const r of rumoursAt(c, rx, ry, now)) {
    if (r.deed.who !== pid) continue;
    if (pid === c.player.id && identityHooks.recognised && !identityHooks.recognised(c, r.deed, rx, ry)) continue;
    let v = 0;
    for (const [k, n] of Object.entries(r.def.values)) v += (weights[k] ?? 0) * n;
    v *= 1 + 0.25 * r.swell;
    if (grudge && v < 0) { const had = grudge.get(r.deed.act) ?? 0, now2 = Math.max(-GRUDGE, had + v); grudge.set(r.deed.act, now2); v = now2 - had; }
    s += v;
  }
  return Math.max(-10, Math.min(10, Math.round(s * 10) / 10));
}
/** Version 51: how far what a faction holds against one kind of deed can pull its view of a player down. */
export const GRUDGE_V = 51, GRUDGE = 2;

/** Standing with every faction a region cares about, with a little rubbing off from friends and enemies. */
export function standings(c: GameContext, rx: number, ry: number, pid = c.player.id): { id: string; name: string; standing: number; line: string }[] {
  const soc = c.world.society;
  const fs = soc.factionsAt(rx, ry);
  const direct = new Map(fs.map((f) => [f.id, standingWith(c, f.weights, rx, ry, pid)]));
  const year = c.chronicle.yearOf(worldDay(c.clock.now()));
  return fs.map((f) => {
    let s = direct.get(f.id)!;
    for (const g of fs) if (g.id !== f.id) s += 0.3 * (c.chronicle.relation(f.id, g.id, year) / 3) * direct.get(g.id)!;
    return { id: f.id, name: f.name, standing: Math.max(-10, Math.min(10, Math.round(s * 10) / 10)), line: f.line };
  });
}

/** What the people of a region think of a player from what they've heard: an opinion shift, -40 to 40. */
export function reputationIn(c: GameContext, rx: number, ry: number, pid = c.player.id): number {
  if (c.version < 4) return 0;
  const R = c.world.society.realmOf(rx, ry);
  let s = standingWith(c, R.government.weights, rx, ry, pid);
  // a culture's taboo is a grave wrong in its own land
  const C = c.world.society.regionSociety(rx, ry).culture;
  for (const r of rumoursAt(c, rx, ry)) if (r.deed.who === pid && r.deed.act === C.taboo.act && r.hops <= 1 && !(pid === c.player.id && identityHooks.recognised && !identityHooks.recognised(c, r.deed, rx, ry))) s -= 3;
  return Math.max(-40, Math.min(40, Math.round(s * 4)));
}

export function standingWord(n: number): string {
  return n >= 6 ? 'are honoured by' : n >= 2 ? 'are well thought of by' : n > -2 ? 'are unknown to' : n > -6 ? 'are distrusted by' : 'are hated by';
}
