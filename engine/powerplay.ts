/**
 * Powers in play (stage 5): pools and containers of power, blessings and
 * curses on a character, and counters carried against creatures.
 *
 * Pools (mana, faith, psi) live on the player and regain a point every few
 * turns; charge and fuel live in the things that hold them, as a `power` prop
 * once any is spent, so a power cell found anywhere starts full and stays as
 * drained as its owner left it. Nothing here makes money or things.
 */
import type { GameContext } from './game.js';
import type { Line } from './systems.js';
import type { Thing } from './world.js';
import type { CreatureDef } from './types.js';
import type { CounterDef, CurseDef, SourceDef } from './powers.js';
import { statsOf } from './body.js';
import { clampBody, GRAVE_V, phraseOf, protections } from './life.js';
import { fill } from './text.js';
import { realMsFor } from './clock.js';

export const v5 = (c: GameContext) => c.version >= 5;
const src = (c: GameContext, id: string) => c.registry.get<SourceDef>('sources', id);

/** The largest a pool can be: base plus the stat times per. 0 for container sources. */
export function poolMax(c: GameContext, id: string): number {
  const S = src(c, id);
  if (!S?.pool) return 0;
  const st = statsOf(c.registry, c.player);
  return S.pool.base + (st[S.pool.stat] ?? 2) * S.pool.per;
}
function pool(c: GameContext, id: string): number {
  const p = (c.player.pools ??= {});
  if (p[id] === undefined) p[id] = poolMax(c, id);
  return p[id]!;
}

/** Carried things that hold a container source, with what each holds now. */
export function holders(c: GameContext, id: string): { o: Thing; n: number }[] {
  const S = src(c, id);
  if (!S?.holder) return [];
  return c.inventory().filter((o) => o.tags.includes(S.holder!)).map((o) => {
    const set = c.store.prop(o.id, 'power');
    const n = typeof set === 'number' ? set : c.world.kindDef(o.kind).power?.[id] ?? 0;
    return { o, n };
  });
}
const capOf = (c: GameContext, o: Thing, id: string) => c.world.kindDef(o.kind).power?.[id] ?? 0;

/** How much of a source they have to hand. */
export function available(c: GameContext, id: string): number {
  const S = src(c, id);
  if (!S) return 0;
  return S.pool ? pool(c, id) : holders(c, id).reduce((s, h) => s + h.n, 0);
}

/** Spend some of a source. False (and nothing spent) if they haven't enough. */
export function spend(c: GameContext, id: string, n: number): boolean {
  if (available(c, id) < n) return false;
  const S = src(c, id)!;
  if (S.pool) { c.player.pools![id] = pool(c, id) - n; return true; }
  let left = n;
  for (const h of holders(c, id)) {
    if (left <= 0) break;
    const take = Math.min(h.n, left);
    if (take <= 0) continue;
    left -= take;
    c.record({ op: 'set', id: h.o.id, prop: 'power', value: h.n - take });
  }
  return true;
}

/** Add to a source, up to what pools and holders can take. Returns how much went in. */
export function gain(c: GameContext, id: string, n: number): number {
  const S = src(c, id);
  if (!S || n <= 0) return 0;
  if (S.pool) {
    const before = pool(c, id), after = Math.min(poolMax(c, id), before + n);
    c.player.pools![id] = after;
    return after - before;
  }
  let put = 0;
  for (const h of holders(c, id)) {
    const room = capOf(c, h.o, id) - h.n;
    if (room <= 0 || put >= n) continue;
    const add = Math.min(room, n - put);
    put += add;
    c.record({ op: 'set', id: h.o.id, prop: 'power', value: h.n + add });
  }
  return put;
}

/** Each turn: pools regain a point every so many turns, and spent blessings and curses fade. */
export function regen(c: GameContext): Line[] {
  if (!v5(c)) return [];
  const p = c.player, at = (p.poolsAt ??= {});
  for (const S of c.registry.all<SourceDef>('sources')) {
    if (!S.pool || !S.every || p.pools?.[S.id] === undefined) continue;
    if (c.player.turn - (at[S.id] ?? 0) >= S.every) { at[S.id] = c.player.turn; gain(c, S.id, 1); }
  }
  const out: Line[] = [];
  const now = c.clock.now();
  for (const [id, until] of Object.entries(p.afflictions ?? {})) {
    if (until > now) continue;
    delete p.afflictions![id];
    const C = c.registry.get<CurseDef>('curses', id);
    if (C) out.push({ t: 'dim', s: (C.kind === 'blessing' ? 'The blessing of ' : 'The curse of ') + C.word + ' fades.' });
  }
  return out;
}

/** Put a blessing or curse on the player for its days. */
export function afflict(c: GameContext, id: string): Line[] {
  const C = c.registry.get<CurseDef>('curses', id);
  if (!C) return [];
  (c.player.afflictions ??= {})[id] = c.clock.now() + realMsFor(C.days * 24 * 60);
  clampBody(c); // a curse that weakens lowers the most hp at once
  // version 44 (round 17, #95): a blessing or curse says when it will pass, so a stat it raises isn't taken for good
  if (c.version >= GRAVE_V) return [{ t: 'text', s: C.text }, { t: 'dim', s: fill(phraseOf(c, 'affliction.passes') ?? 'The {kind} of {word} will pass {when}.', { kind: C.kind === 'blessing' ? 'blessing' : 'curse', word: C.word, when: C.days <= 1 ? 'within a day' : 'in ' + Math.round(C.days) + ' days' }) }];
  return [{ t: 'text', s: C.text }];
}

/** Curses on the player that a way of lifting matches. */
export function liftable(c: GameContext, by: string, tags: string[] = [], favour = 0): CurseDef[] {
  return Object.keys(c.player.afflictions ?? {}).map((id) => c.registry.get<CurseDef>('curses', id)).filter((C): C is NonNullable<typeof C> => !!C && C.kind === 'curse')
    .filter((C) => (C.lift ?? []).some((L) => L.by === by && (L.favour === undefined || favour >= L.favour) && (L.tags ?? []).every((t) => tags.includes(t))));
}
export function liftCurse(c: GameContext, C: CurseDef): Line[] {
  delete c.player.afflictions?.[C.id];
  return [{ t: 'text', s: C.lifted ?? 'The curse lifts.' }];
}
/** Sources a curse on them blocks. */
export function blocked(c: GameContext, id: string): CurseDef | null {
  for (const a of Object.keys(c.player.afflictions ?? {})) {
    const C = c.registry.get<CurseDef>('curses', a);
    if (C?.blocks?.includes(id)) return C;
  }
  return null;
}

/** What the player carries that counts against this creature: whether it shies away, and extra damage. */
export function countersAgainst(c: GameContext, C: CreatureDef): { shy: CounterDef | null; bane: number } {
  if (!v5(c)) return { shy: null, bane: 0 };
  const carried = protections(c);
  let shy: CounterDef | null = null, bane = 0;
  for (const K of c.registry.all<CounterDef>('counters')) {
    if (!K.carried.some((t) => carried.has(t))) continue;
    const hits = (K.creatures ?? []).includes(C.id) || (K.creatureTags ?? []).some((t) => (C.tags ?? []).includes(t));
    if (!hits) continue;
    if (K.shy && !shy) shy = K;
    bane += K.bane ?? 0;
  }
  return { shy, bane };
}

/** Using a thing of power: refills a pool, or lifts a curse it cures. Null if it does neither. */
export function usePower(c: GameContext, o: Thing): Line[] | null {
  if (!v5(c)) return null;
  const K = c.world.kindDef(o.kind);
  const cures = liftable(c, 'cure', o.tags);
  if (!K.refills && !cures.length) return null;
  if (!c.transfer(o.id, c.invKey, 'used')) return [{ t: 'text', s: 'The ' + o.name + ' is gone.' }];
  const out: Line[] = [{ t: 'text', s: 'You use the ' + o.name + '.' }];
  for (const [id, n] of Object.entries(K.refills ?? {})) {
    const got = gain(c, id, n);
    out.push({ t: 'dim', s: got ? 'Your ' + (src(c, id)?.word ?? id) + ' rises by ' + got + '.' : 'Your ' + (src(c, id)?.word ?? id) + ' was already full.' });
  }
  for (const C of cures) out.push(...liftCurse(c, C));
  return out;
}
