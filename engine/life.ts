/**
 * A character's life (stage 3): the body, the journal, milestones, gear and death.
 *
 * Every system that touches a player's body or story goes through here, so
 * hunger, a wolf bite and a radiation zone all wound the same way and a death
 * from any of them follows the same death model.
 *
 * Saved in the player record (it is theirs alone, like their position). What
 * a death leaves in the world (a grave with their belongings) is deltas, so
 * other players can find it.
 */
import type { GameContext } from './game.js';
import type { Line } from './systems.js';
import type { Thing } from './world.js';
import type { BundleDef, DeathDef, KindDef, MilestoneDef, VowDef, GenreDef } from './types.js';
import { freshBody, statsOf, maxHp, maxStamina, maxFocus, selfTags, skillLevel, type Body } from './body.js';
import { pick } from './streams.js';
import { fill } from './text.js';
import { perilHooks } from './next.js';
import type { CounterDef, CurseDef } from './powers.js';
import { drawLook, LOOKS_V, raceOf } from './looks.js';
import { currencyOf, localCurrency, pay, playerAccount, START_PURSE, money } from './economy.js';

/** Journal entries kept in full; older ones fold into a count (the story still reads back). */
export const JOURNAL_LIMIT = 400;

export interface JournalEntry { turn: number; at: string; kind: string; text: string; danger?: number }

/** The genre at the player's start (or 'wild' in older regions). */
function startGenre(c: GameContext): string {
  const [x, y, z] = c.world.start();
  return c.world.room(x, y, z).genre ?? 'wild';
}

/** Make sure a version 3 character has a body, an origin and a role. Idempotent. */
export function ensureLife(c: GameContext): Body {
  const p = c.player;
  if (!p.origin) {
    const g = startGenre(c);
    const opts = c.registry.all<BundleDef>('origins').filter((o) => !o.genres || o.genres.includes(g));
    p.origin = pick(c.world.streamFor('origin', p.id, 'pick'), opts.length ? opts : c.registry.all<BundleDef>('origins')).id;
    p.role = p.role ?? 'drifter';
    // version 6: a race and a look come with the origin; the player first sees them at a reflection
    if (c.version >= LOOKS_V && !p.look) p.look = drawLook(c, p.origin, g);
    const O = c.registry.require<BundleDef>('origins', p.origin);
    journalAdd(c, 'born', 'You woke here, ' + O.word + '. ' + (O.story ?? ''));
    const acct = playerAccount(p.id), cur = localCurrency(c, g);
    if (!c.store.paidOnce('faucet:start', acct, 'starting purse')) pay(c, 'faucet:start', acct, START_PURSE, cur, 'starting purse', 'world');
  }
  p.role ??= 'drifter';
  if (!p.body) p.body = freshBody(statsOf(c.registry, p));
  return p.body;
}

export const stats = (c: GameContext) => statsOf(c.registry, c.player);
export const limits = (c: GameContext) => { const s = stats(c); return { hp: maxHp(s), stamina: maxStamina(s), focus: maxFocus(s) }; };
/** Keeps hp, stamina and focus within their most, after anything that lowers the most (a curse that weakens). */
export function clampBody(c: GameContext): void {
  const b = c.player.body;
  if (!b) return;
  const lim = limits(c);
  b.hp = Math.min(b.hp, lim.hp);
  b.stamina = Math.min(b.stamina, lim.stamina);
  b.focus = Math.min(b.focus, lim.focus);
}

/** Things carried that are worn or wielded. */
export function gear(c: GameContext): { weapon: Thing | null; worn: Thing[] } {
  const e = c.player.equipped ?? {};
  const inv = c.inventory();
  const weapon = e.wield ? inv.find((o) => o.id === e.wield) ?? null : null;
  const worn = (e.worn ?? []).map((id) => inv.find((o) => o.id === id)).filter((o): o is Thing => !!o);
  return { weapon, worn };
}

/** Resistances from worn armour and from the character's own tags. */
export function resistOf(c: GameContext): Record<string, number> {
  const out: Record<string, number> = {};
  for (const o of gear(c).worn) for (const [k, v] of Object.entries(c.world.kindDef(o.kind).armour ?? {})) out[k] = (out[k] ?? 0) + v;
  // version 5: blessings and curses, and counters carried (lead against radiation)
  if (c.version >= 5) {
    const add = (m?: Record<string, number>) => { for (const [k, v] of Object.entries(m ?? {})) out[k] = (out[k] ?? 0) + v; };
    for (const id of Object.keys(c.player.afflictions ?? {})) add(c.registry.get<CurseDef>('curses', id)?.resist);
    for (const id of Object.values(c.player.parts ?? {})) add(c.registry.get<CurseDef>('augments', id)?.resist);
    const carried = protections(c);
    for (const C of c.registry.all<CounterDef>('counters')) if (C.resist && C.carried.some((t) => carried.has(t))) add(C.resist);
    // version 6: the race's one resistance and one weakness
    if (c.version >= LOOKS_V && c.player.look) add(raceOf(c.registry, c.player.look).resist);
  }
  return out;
}

/** Tags that protect: worn things, carried things and the character's own. */
export function protections(c: GameContext): Set<string> {
  const t = new Set<string>(selfTags(c.registry, c.player, c.player.turn));
  for (const o of c.inventory()) for (const x of o.tags) t.add(x);
  return t;
}

/** Write to the journal and check milestones. Returns lines to show (milestones reached). */
export function journalAdd(c: GameContext, kind: string, text: string, danger?: number): Line[] {
  const p = c.player;
  const j = (p.journal ??= []);
  j.push({ turn: p.turn, at: c.key(), kind, text, ...(danger !== undefined ? { danger } : {}) });
  if (j.length > JOURNAL_LIMIT) { const cut = j.length - JOURNAL_LIMIT; j.splice(20, cut); p.journalFolded = (p.journalFolded ?? 0) + cut; }
  const tally = (p.tally ??= {});
  tally[kind] = (tally[kind] ?? 0) + 1;
  const out: Line[] = [];
  for (const m of c.registry.all<MilestoneDef>('milestones')) {
    if ((p.milestones ?? []).includes(m.id) || m.when.kind !== kind) continue;
    if ((tally[kind] ?? 0) < (m.when.min ?? 1)) continue;
    if (m.when.danger !== undefined && (danger ?? 0) < m.when.danger) continue;
    (p.milestones ??= []).push(m.id);
    const u = (p.unlocked ??= {});
    if (m.unlocks.ability) (u.abilities ??= []).push(m.unlocks.ability);
    if (m.unlocks.tag) (u.tags ??= []).push(m.unlocks.tag);
    if (m.unlocks.stat) { u.stats ??= {}; u.stats[m.unlocks.stat] = Math.min(2, (u.stats[m.unlocks.stat] ?? 0) + 1); }
    j.push({ turn: p.turn, at: c.key(), kind: 'milestone', text: 'Milestone: ' + m.word + '. ' + m.text });
    out.push({ t: 'event', s: 'Milestone: ' + m.word + '. ' + m.text });
  }
  return out;
}

export function vowed(c: GameContext, what: string): VowDef | null {
  for (const id of c.player.vows ?? []) { const v = c.registry.get<VowDef>('vows', id); if (v && v.forbids.includes(what)) return v; }
  return null;
}

export function heal(c: GameContext, n: number): number {
  const b = ensureLife(c), max = limits(c).hp;
  const before = b.hp;
  b.hp = Math.min(max, b.hp + n);
  return b.hp - before;
}

/** Take damage from any cause. Death follows the death model of the place. */
export function hurt(c: GameContext, n: number, cause: string): Line[] {
  const b = ensureLife(c);
  if (n <= 0 || c.player.ended) return [];
  b.hp -= n;
  if (b.hp > 0) return [];
  return die(c, cause);
}

/** The nearest place of a kind to wake at: a site word, or a settlement square, within a few regions. */
/** Version 36: the healers bring you back where nothing that would likely kill you is in the room or next to it
 * (a town overrun by hungry wolves is no place to wake, again and again). */
export const WAKE_V = 36;
/** Version 42: a death ends the turn (nothing more of it is carried out, and no tap from before it stands); the healers
 * wake you where no creature that fights is in the room, weighing the body you wake in, and for `GRACE_TURNS` nothing
 * falls on you unprovoked; what you held ready went to the grave with everything else. */
export const REVIVE_V = 42, GRACE_TURNS = 4;
/** Version 48 (#184): for this many turns after a death, no place within FELL_NEAR rooms of where you fell is offered. */
export const FELL_V = 48, FELL_TURNS = 80, FELL_NEAR = 3;

function wakePlace(c: GameContext, wake: string): [number, number, number] {
  const [x, y] = c.pos();
  const W = c.world;
  if (c.version >= WAKE_V) {
    const all: [number, number, number][] = [];
    if (wake !== 'start' && wake !== 'settlement') { const f = W.findSite(x, y, wake, 3); if (f) all.push([f.x, f.y, 0]); }
    if (wake !== 'start') for (const e of W.places.near(x, y, 3)) if (e.type === 'settlement') all.push([e.x, e.y, 0]);
    all.push(W.start());
    const near = (p: [number, number, number]): [number, number, number][] => [p, [p[0] + 1, p[1], 0], [p[0] - 1, p[1], 0], [p[0], p[1] + 1, 0], [p[0], p[1] - 1, 0]];
    // version 42: nothing that fights in the room itself, either (round 17 woke to a cyberpsycho on a town green)
    const fights = (p: [number, number, number]) => c.version >= REVIVE_V && c.creatures.creaturesAt(p[0], p[1], p[2], c.clock.now()).some((k) => (k.def.behaviour === 'predator' || k.def.behaviour === 'territorial') && !c.store.prop(k.id, 'dead'));
    // version 50: never a place with no way on (round 29's moss run woke in a town ringed by deep water and stood there
    // the rest of the run)
    const shut = (p: [number, number, number]) => c.version >= WAKE_OUT_V && !Object.values(W.exits(p[0], p[1], p[2])).some((e) => e?.to && !e.blocked);
    const ok = all.filter((p) => !shut(p));
    const pool = ok.length ? ok : all;
    return pool.find((p) => !fights(p) && !near(p).some((q) => perilHooks.some((h) => h(c, q)))) ?? pool.find((p) => !fights(p)) ?? pool[0]!;
  }
  if (wake !== 'start' && wake !== 'settlement') {
    const f = W.findSite(x, y, wake, 3);
    if (f) return [f.x, f.y, 0];
  }
  if (wake !== 'start') {
    const s = W.places.near(x, y, 3).find((e) => e.type === 'settlement');
    if (s) return [s.x, s.y, 0];
  }
  return W.start();
}

/** Version 50: the healers never bring a player back somewhere with no way on. */
export const WAKE_OUT_V = 50;
/** Death: the place's genre picks the model; every model leaves a mark on the world. */
/** Generator v35: what a death takes besides the grave: a share of every currency carried, and of practice. */
export const DEATH_V = 35, DEATH_TOLL = 0.2, DEATH_RUST = 0.1;
/** Version 44 (round 17, #94 and #95): what a death leaves is named. Your own grave is called yours and offered back
 * when you stand at it, death says which skills it took and to what, and a blessing or curse says when it will pass. */
export const GRAVE_V = 44;
/** Version 46 (round 16, #125): woken somewhere other than the place a death's words name (no shrine near, no town),
 * the words are `death.elsewhere`, true wherever you wake; the room's own words say where. */
export const WOKE_V = 46;
export const phraseOf = (c: GameContext, id: string) => c.registry.get<{ id: string; options: string[] }>('phrases', id)?.options[0];
/** The player's own grave, by its `of` prop. */
export const ownGrave = (c: GameContext, o: { id: string; kind: string }) => o.kind === 'grave' && c.store.prop(o.id, 'of') === c.player.id;

export function die(c: GameContext, cause: string): Line[] {
  const p = c.player, [x, y, z] = c.pos(), here = c.key();
  const genre = z === 0 ? c.world.room(x, y, z).genre ?? 'wild' : 'wild';
  const models = c.registry.all<DeathDef>('deaths');
  const D = models.find((d) => d.genre === genre) ?? models.find((d) => d.genre === 'wild') ?? models[0]!;
  const out: Line[] = [{ t: 'event', s: 'You die, ' + cause + '.' }];
  p.deaths = (p.deaths ?? 0) + 1;
  const n = p.deaths;
  // the grave and what was carried stay where you fell, for anyone to find
  if (D.cost.includes('grave')) {
    const grave = 'grave:' + p.id + ':' + n;
    c.record({ op: 'spawn', id: grave, kind: 'grave', at: here, v: c.version, source: 'death' });
    for (const o of c.inventory()) {
      c.record({ op: 'set', id: o.id, prop: 'gear', value: null });
      c.transfer(o.id, c.invKey, grave);
    }
    c.record({ op: 'set', id: grave, prop: 'of', value: p.id });
  }
  if (D.cost.includes('scar') && D.scar) { p.scars ??= []; if (!p.scars.includes(D.scar)) p.scars.push(D.scar); }
  const permadeath = (p.vows ?? []).some((v) => c.registry.get<VowDef>('vows', v)?.permadeath);
  journalAdd(c, 'death', 'Died ' + cause + '.');
  if (permadeath) {
    p.ended = true;
    out.push({ t: 'event', s: 'You swore to live one life, and it is over. Your grave stays in the world for others to find. Start a new character to go on.' });
    return out;
  }
  if (D.cost.includes('debt') && D.debt) {
    const cur = localCurrency(c, genre), acct = playerAccount(p.id);
    const owed = Math.min(D.debt, c.store.balance(acct, cur));
    if (owed > 0 && pay(c, acct, 'sink:healers', owed, cur, 'healing after death')) out.push({ t: 'dim', s: 'The ' + (c.registry.get<GenreDef>('genres', genre)?.costumes.healer ?? 'healer') + ' took ' + money(owed, cur) + ' for bringing you back.' });
  }
  // generator v35: death costs more. The healers take a share of every coin you carry, and some of what you
  // practised is gone from your hands (practice, never what your origin and way gave you).
  if (c.version >= DEATH_V) {
    const acct = playerAccount(p.id);
    let took = 0;
    for (const [k, v] of Object.entries(c.store.purse(acct))) {
      const n = Math.floor(v * DEATH_TOLL);
      if (n > 0 && pay(c, acct, 'sink:healers', n, k, 'healing after death')) took++;
    }
    let rust = 0;
    const fell: string[] = [];
    for (const [k, v] of Object.entries(p.skills ?? {})) {
      const n = Math.floor(v * (1 - DEATH_RUST));
      if (n >= v) continue;
      const was = skillLevel(c.registry, p, k);
      p.skills![k] = n; rust++;
      const now = skillLevel(c.registry, p, k);
      if (now < was) fell.push(fill(phraseOf(c, 'death.skill') ?? 'Your skill at {skill} falls to {n}.', { skill: c.registry.get<{ id: string; word?: string }>('skills', k)?.word ?? k, n: String(now) }));
    }
    if (took) out.push({ t: 'dim', s: 'Bringing you back cost a fifth of every purse you carried.' });
    // version 44: which skills fell, and to what (round 17: craft fell after nine deaths and was never shown)
    if (rust && c.version >= GRAVE_V && fell.length) out.push({ t: 'dim', s: 'Some of what you had practised is gone from your hands. ' + fell.join(' ') });
    else if (rust) out.push({ t: 'dim', s: 'Some of what you had practised is gone from your hands.' });
  }
  const s = statsOf(c.registry, p);
  const woken = () => { p.body = { ...freshBody(s), hp: Math.max(1, Math.floor(maxHp(s) / 2)), hunger: 40, thirst: 40, stamina: Math.floor(maxStamina(s) / 2), focus: Math.floor(maxFocus(s) / 2) }; };
  // version 42: where is safe is weighed for the body you wake in, not the one that just died (which no place is safe for)
  // version 48 (#184): where you fell is noted, so the taps after waking don't lead straight back there
  if (c.version >= FELL_V) p.fell = [here, p.turn];
  if (c.version >= REVIVE_V) { woken(); p.equipped = {}; p.grace = p.turn + GRACE_TURNS; }
  // version 46: the place the death's words name, if it is a kind of site (round 16 woke among a town's houses "beside an old shrine")
  const site = c.version >= WOKE_V && D.wake !== 'start' && D.wake !== 'settlement' ? c.world.findSite(x, y, D.wake, 3) : null;
  const to = wakePlace(c, D.wake);
  const named = D.wake === 'start' || (D.wake === 'settlement' ? !!c.world.room(...to).settlement : !!site && site.x === to[0] && site.y === to[1]);
  p.pos = to;
  p.seen[to.join(',')] = 1;
  if (c.version < REVIVE_V) woken();
  const G = c.registry.get<GenreDef>('genres', genre);
  // version 46 (round 16, #125): woken somewhere else than the death's words name, the words say only what is true anywhere
  const told = c.version >= WOKE_V && !named ? phraseOf(c, 'death.elsewhere') : undefined;
  out.push({ t: 'event', s: told ?? fill(D.text, { healer: G?.costumes.healer ?? 'healer' }) });
  out.push(...c.describe(false));
  return out;
}

export type { KindDef };
