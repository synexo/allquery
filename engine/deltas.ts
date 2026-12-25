/**
 * The delta store: the only thing about a world that is ever saved.
 *
 * Reading the world = generate the base answer from the seed, then apply the
 * deltas for that address. The store is an append-only log; the indexes below
 * are rebuilt from it and can be thrown away at any time.
 *
 * Every delta carries an envelope:
 *   did  a unique id ("<author>.<n>"), so appends are idempotent and a delta
 *        can be named by a revert, a moderation or a report
 *   by   who caused it: a player's permanent id, "world", "event:<id>" or
 *        "op:<operator>". Names are never stored in history: they are looked up
 *        from `ident` deltas when read, so a rename reaches every legend at once.
 *   t    the authoritative clock (ms) when it was written
 *   sv   delta schema version; gv  generator version of the writer
 *
 * The log format is open: a delta with an `op` this code doesn't know is kept
 * and passed through untouched, so an older client never destroys data written
 * by a newer one. Nothing is ever deleted: a mistake is undone by appending a
 * `revert`, which hides its target from every read.
 */

import { ERASED } from './seal.js';
export interface Envelope {
  did: string;
  by: string;
  /** Authoritative clock (ms) when written. */
  t: number;
  /** Delta schema version, so old deltas can be migrated. */
  sv: number;
  /** Generator version of the engine that wrote it. */
  gv: number;
}

/** Bump when a delta's shape changes; write a migration for older ones. */
export const DELTA_SCHEMA = 1;

export type DeltaBody =
  /** A region was first observed at generator version v and keeps it forever. */
  | { op: 'pin'; region: string; v: number }
  /**
   * A thing moved. `from` is where it was (a room key, 'inv:<player>', or a
   * container's id); a move whose `from` doesn't match the thing's current place
   * is refused, so a thing can never be in two places (no duplication).
   */
  | { op: 'move'; id: string; from: string; to: string }
  /** A new thing exists that generation didn't make. `source` names its faucet: every thing comes from a named faucet. */
  | { op: 'spawn'; id: string; kind: string; at: string; v: number; source: string; /** What it was built from (stage 5): those things move into it. */ materials?: string[] }
  /** A property of a thing or place changed, e.g. open = true. */
  | { op: 'set'; id: string; prop: string; value: unknown }
  | { op: 'carve'; at: string; text: string }
  | { op: 'name'; at: string; text: string }
  /** A world event happened. */
  | { op: 'event'; event: string; turn: number }
  /** A latent property woke up on an entity. */
  | { op: 'awaken'; entity: string; latent: string }
  /** A player's display name, as of this delta. History stores ids; this is how they read. */
  | { op: 'ident'; player: string; name: string }
  /** Undo another delta (operators, rollback). Pins can't be reverted. */
  | { op: 'revert'; target: string; reason?: string }
  /** A moderator hid or replaced player-written text (a carving or a place name). */
  | { op: 'moderate'; target: string; action: 'hide' | 'replace'; text?: string; reason?: string }
  /** A player reported something for moderators to look at. */
  | { op: 'report'; target: string; text: string }
  /**
   * Money moved between accounts ('player:<id>', 'actor:<id>', ...). Money only
   * appears from a named faucet ('faucet:<name>') and leaves through a sink
   * ('sink:<name>'); any other account can never go below zero, so a payment
   * can't be made twice or from nothing.
   */
  | { op: 'pay'; from: string; to: string; amount: number; cur: string; why?: string; at?: string }
  /** Version 4: something a character did that others may hear of (packs/deeds). `at` is the room. */
  | { op: 'deed'; act: string; who: string; at: string; what: string; place: string; mask?: string; as?: string; face?: string; form?: string }
  /** Version 4: a notable event of a realm's coarse history (the world clock writes these, once each). */
  | { op: 'history'; realm: string; day: number; kind: string; key: string; text: string }
  /** Version 4: how an unwatched actor's journey turned out, fixed the first time anyone saw it. */
  | { op: 'resolve'; actor: string; epoch: number; outcome: string; index?: number };

export type Delta = (DeltaBody | { op: string; [k: string]: unknown }) & Partial<Envelope>;
type Of<O extends DeltaBody['op']> = Extract<DeltaBody, { op: O }> & Partial<Envelope>;

export class TransferConflict extends Error {
  constructor(readonly thing: string, readonly expected: string, readonly actual: string) {
    super('Transfer refused: ' + thing + ' is at ' + actual + ', not ' + expected);
  }
}

export class InsufficientFunds extends Error {
  constructor(readonly account: string, readonly cur: string, readonly wanted: number, readonly has: number) {
    super('Payment refused: ' + account + ' has ' + has + ' ' + cur + ', not ' + wanted);
  }
}

/** Faucets mint money; sinks destroy it. Every other account must stay at or above zero. */
export const isFaucet = (acct: string) => acct.startsWith('faucet:');
export const isSink = (acct: string) => acct.startsWith('sink:');

export interface PlayerText { text: string; by: string; did: string }

/** Deltas written once per key (stage 8 checks it when shards write at the same time): op -> key fields. */
export const ONCE_KEYS: Partial<Record<string, string[]>> = { history: ['realm', 'key'], resolve: ['actor', 'epoch'] };
/** Accounts whose payments are one-off by (from, to, why), as `paidOnce` guards them. Add any new one here. */
export const ONCE_PAYS = new Set(['faucet:start', 'faucet:wage', 'faucet:bank', 'faucet:float', 'faucet:salvage', 'sink:toll', 'faucet:bounty', 'faucet:found', 'faucet:commission', 'faucet:venture', 'faucet:scene']);

export class DeltaStore {
  readonly log: Delta[] = [];
  private dids = new Set<string>();
  private authored = new Map<string, number>();
  private loc = new Map<string, { to: string; seq: number }>();
  private props = new Map<string, Map<string, unknown>>();
  private carved = new Map<string, PlayerText[]>();
  private names = new Map<string, PlayerText>();
  private pins = new Map<string, number>();
  private spawns = new Map<string, Of<'spawn'>>();
  private spawnsAt = new Map<string, string[]>();
  private events = new Map<string, number>();
  private awake = new Set<string>();
  private idents = new Map<string, string>();
  private hidden = new Set<string>();
  private replaced = new Map<string, string>();
  private reports: Of<'report'>[] = [];
  private money = new Map<string, Map<string, number>>();
  /** Stage 7: seal player text under its writer's key, and open it again (engine/seal.ts). */
  private sealer?: (person: string, nonce: string, text: string) => string;
  private opener: (s: string) => string = (s) => s;

  constructor(log: Delta[] = []) {
    for (const d of log) this.push(d);
    this.rebuild();
  }

  /**
   * Stage 8, shards: several servers write to one world, each through its own copy of the log. Each numbers
   * the deltas it writes in its own stripe (n % of === at), so two shards writing for the same author (the
   * world, an event) never make the same id.
   */
  stripe: { of: number; at: number } | null = null;
  private nextN(by: string): number {
    let n = (this.authored.get(by) ?? 0) + 1;
    if (this.stripe && this.stripe.of > 1) while (n % this.stripe.of !== this.stripe.at) n++;
    return n;
  }

  /** Write a new delta with a fresh envelope. Throws TransferConflict for an invalid move. */
  record(body: DeltaBody, by: string, at: number, gv: number): Delta {
    const n = this.nextN(by);
    const did = by + '.' + n;
    const d = { ...this.sealed(body, by, did), did, by, t: at, sv: DELTA_SCHEMA, gv } as Delta;
    this.append(d);
    return d;
  }

  /**
   * Stage 7, erasure by key: from now on, player text written through `record` (display names, carvings,
   * place names, letters) is sealed under its writer's key, and every read opens it. Call again with the same
   * functions after a key is deleted, and the erased person's text reads as ERASED everywhere.
   */
  useSeals(sealer: (person: string, nonce: string, text: string) => string, opener: (s: string) => string): void {
    this.sealer = sealer; this.opener = opener;
    this.rebuild();
  }
  /**
   * Append reverts of many deltas at once (a bulk revert) and rebuild once. Pins and deltas already reverted are
   * skipped. Returns the ids reverted.
   */
  revertAll(targets: Iterable<string>, by: string, at: number, gv: number, reason?: string): string[] {
    const done = new Set(this.log.filter((d) => d.op === 'revert').map((d) => (d as Of<'revert'>).target));
    const pins = new Set(this.log.filter((d) => d.op === 'pin').map((d) => d.did));
    const out: string[] = [];
    for (const target of targets) {
      if (done.has(target) || pins.has(target) || !this.dids.has(target)) continue;
      const n = this.nextN(by);
      this.push({ op: 'revert', target, ...(reason ? { reason } : {}), did: by + '.' + n, by, t: at, sv: DELTA_SCHEMA, gv } as Delta);
      done.add(target); out.push(target);
    }
    if (out.length) this.rebuild();
    return out;
  }

  /** Read player text that may be sealed (letters and anything else a system stores in a prop). */
  open(s: string): string { return this.opener(s); }
  private sealed(body: DeltaBody, by: string, did: string): DeltaBody {
    const S = this.sealer;
    if (!S) return body;
    if (body.op === 'carve' || body.op === 'name') return { ...body, text: S(by, did, body.text) };
    if (body.op === 'ident') return { ...body, name: S(body.player, did, body.name) };
    if (body.op === 'set' && body.prop === 'letter' && body.value && typeof (body.value as { text?: unknown }).text === 'string') {
      const v = body.value as { text: string };
      return { ...body, value: { ...v, text: S(by, did, v.text) } };
    }
    return body;
  }

  /**
   * Add a delta to the log (from `record`, a replay or another server).
   * A delta whose did is already in the log is ignored, so replays are idempotent.
   */
  append(d: Delta): boolean {
    if (d.did && this.dids.has(d.did)) return false;
    if (d.op === 'move') {
      const m = d as Of<'move'>;
      const cur = this.loc.get(m.id);
      if (cur && m.from !== undefined && cur.to !== m.from) throw new TransferConflict(m.id, m.from, cur.to);
    }
    if (d.op === 'spawn' && this.spawns.has((d as Of<'spawn'>).id)) throw new Error('Spawn refused: ' + (d as Of<'spawn'>).id + ' already exists');
    if (d.op === 'pay') {
      const m = d as Of<'pay'>;
      if (!(Number.isInteger(m.amount) && m.amount > 0)) throw new Error('Payment refused: amount must be a whole number above zero');
      if (isSink(m.from)) throw new Error('Payment refused: money never comes back out of a sink');
      if (isFaucet(m.to)) throw new Error('Payment refused: money never flows into a faucet');
      if (!isFaucet(m.from)) { const has = this.balance(m.from, m.cur); if (has < m.amount) throw new InsufficientFunds(m.from, m.cur, m.amount, has); }
    }
    if (d.op === 'revert') {
      const t = this.log.find((x) => x.did === (d as Of<'revert'>).target);
      if (t && t.op === 'pin') throw new Error('A region pin can never be reverted.');
    }
    this.push(d);
    if (d.op === 'revert' || d.op === 'moderate') this.rebuild();
    else this.index(d, this.log.length);
    return true;
  }

  /**
   * Stage 8: append a batch written elsewhere (a shard) all at once or not at all. Every delta is checked
   * against the log and the batch before any is added: a stale move, a second spawn of an id, an overdraft, a
   * second write of a key that is written once (`ONCE_KEYS`) or a second one-off payment (`ONCE_PAYS`) refuses
   * the whole batch, so the shard can catch up and try again. Deltas already in the log are skipped.
   */
  appendAll(batch: readonly Delta[]): { ok: true; added: number } | { ok: false; reason: string } {
    const at = new Map<string, string>(), spawned = new Set<string>(), bal = new Map<string, number>(), keys = new Set<string>(), dids = new Set<string>();
    const fresh = batch.filter((d) => !(d.did && this.dids.has(d.did)));
    const onceKey = (d: Delta): string | null => {
      const k = ONCE_KEYS[d.op];
      if (k) return d.op + '|' + k.map((f) => String((d as unknown as Record<string, unknown>)[f])).join('|');
      if (d.op === 'pay') {
        const m = d as Of<'pay'>;
        if (ONCE_PAYS.has(m.from) || ONCE_PAYS.has(m.to)) return 'pay|' + m.from + '|' + m.to + '|' + (m.why ?? '');
      }
      return null;
    };
    const known = new Set<string>();
    if (fresh.some((d) => onceKey(d))) for (const d of this.log) { const k = onceKey(d); if (k) known.add(k); }
    for (const d of fresh) {
      if (d.did) { if (dids.has(d.did)) return { ok: false, reason: 'the same id twice in one batch: ' + d.did }; dids.add(d.did); }
      const k = onceKey(d);
      if (k) { if (known.has(k) || keys.has(k)) return { ok: false, reason: 'written once already: ' + k }; keys.add(k); }
      if (d.op === 'move') {
        const m = d as Of<'move'>;
        const cur = at.get(m.id) ?? this.loc.get(m.id)?.to;
        if (cur !== undefined && m.from !== undefined && cur !== m.from) return { ok: false, reason: 'stale move of ' + m.id + ': it is in ' + cur + ', not ' + m.from };
        at.set(m.id, m.to);
      } else if (d.op === 'spawn') {
        const id = (d as Of<'spawn'>).id;
        if (this.spawns.has(id) || spawned.has(id)) return { ok: false, reason: 'spawned twice: ' + id };
        spawned.add(id);
      } else if (d.op === 'pay') {
        const m = d as Of<'pay'>;
        if (!(Number.isInteger(m.amount) && m.amount > 0) || isSink(m.from) || isFaucet(m.to)) return { ok: false, reason: 'a payment that can never be made' };
        const key = (a: string) => a + '\u0000' + m.cur;
        if (!isFaucet(m.from)) {
          const has = bal.get(key(m.from)) ?? this.balance(m.from, m.cur);
          if (has < m.amount) return { ok: false, reason: 'overdraft of ' + m.from };
          bal.set(key(m.from), has - m.amount);
        }
        bal.set(key(m.to), (bal.get(key(m.to)) ?? this.balance(m.to, m.cur)) + m.amount);
      } else if (d.op === 'revert') {
        const t = this.log.find((x) => x.did === (d as Of<'revert'>).target);
        if (t && t.op === 'pin') return { ok: false, reason: 'a pin can never be reverted' };
      }
    }
    let rebuild = false;
    for (const d of fresh) {
      this.push(d);
      if (d.op === 'revert' || d.op === 'moderate') rebuild = true;
      else if (!rebuild) this.index(d, this.log.length);
    }
    if (rebuild) this.rebuild();
    return { ok: true, added: fresh.length };
  }

  /** Stage 8: forget the deltas after the first n (a shard's batch that the world refused) and rebuild. */
  truncate(n: number): void {
    if (n >= this.log.length) return;
    this.log.length = n;
    this.dids.clear(); this.authored.clear();
    const all = this.log.splice(0);
    for (const d of all) this.push(d);
    this.rebuild();
  }

  private push(d: Delta): void {
    this.log.push(d);
    if (d.did) this.dids.add(d.did);
    if (d.by) {
      const n = Number(d.did?.slice(d.by.length + 1));
      if (Number.isFinite(n)) this.authored.set(d.by, Math.max(this.authored.get(d.by) ?? 0, n));
    }
  }

  /** Rebuild every index from the log, honouring reverts and moderation. */
  private rebuild(): void {
    this.loc.clear(); this.props.clear(); this.carved.clear(); this.names.clear(); this.pins.clear();
    this.spawns.clear(); this.spawnsAt.clear(); this.events.clear(); this.awake.clear(); this.idents.clear();
    this.hidden.clear(); this.replaced.clear(); this.reports = []; this.money.clear();
    const reverted = new Set<string>();
    for (const d of this.log) {
      if (d.op === 'revert') reverted.add((d as Of<'revert'>).target);
      if (d.op === 'moderate') {
        const m = d as Of<'moderate'>;
        if (m.action === 'hide') this.hidden.add(m.target);
        else if (m.text !== undefined) this.replaced.set(m.target, m.text);
      }
    }
    this.log.forEach((d, i) => { if (!d.did || !reverted.has(d.did)) this.index(d, i + 1); });
  }

  private index(d: Delta, seq: number): void {
    switch (d.op) {
      case 'pin': {
        const p = d as Of<'pin'>;
        if (!this.pins.has(p.region)) this.pins.set(p.region, p.v);
        break;
      }
      case 'move': {
        const m = d as Of<'move'>;
        this.loc.set(m.id, { to: m.to, seq });
        break;
      }
      case 'spawn': {
        const s = d as Of<'spawn'>;
        this.spawns.set(s.id, s);
        const list = this.spawnsAt.get(s.at) ?? [];
        list.push(s.id);
        this.spawnsAt.set(s.at, list);
        break;
      }
      case 'set': {
        const s = d as Of<'set'>;
        let m = this.props.get(s.id);
        if (!m) this.props.set(s.id, (m = new Map()));
        m.set(s.prop, s.value);
        break;
      }
      case 'carve': {
        const c = d as Of<'carve'>;
        if (c.did && this.hidden.has(c.did)) break;
        const list = this.carved.get(c.at) ?? [];
        list.push({ text: (c.did && this.replaced.get(c.did)) ?? this.opener(c.text), by: c.by ?? 'unknown', did: c.did ?? '' });
        this.carved.set(c.at, list);
        break;
      }
      case 'name': {
        const n = d as Of<'name'>;
        if (n.did && this.hidden.has(n.did)) { this.names.delete(n.at); break; }
        this.names.set(n.at, { text: (n.did && this.replaced.get(n.did)) ?? this.opener(n.text), by: n.by ?? 'unknown', did: n.did ?? '' });
        break;
      }
      case 'event': {
        const e = d as Of<'event'>;
        if (!this.events.has(e.event)) this.events.set(e.event, e.turn);
        break;
      }
      case 'awaken': {
        const a = d as Of<'awaken'>;
        this.awake.add(a.entity + '\u0000' + a.latent);
        break;
      }
      case 'ident': {
        const i = d as Of<'ident'>;
        const name = this.opener(i.name);
        if (name === ERASED) this.idents.delete(i.player);
        else this.idents.set(i.player, name);
        break;
      }
      case 'report':
        this.reports.push(d as Of<'report'>);
        break;
      case 'pay': {
        const m = d as Of<'pay'>;
        const add = (acct: string, n: number) => {
          let b = this.money.get(acct);
          if (!b) this.money.set(acct, (b = new Map()));
          b.set(m.cur, (b.get(m.cur) ?? 0) + n);
        };
        add(m.from, -m.amount);
        add(m.to, m.amount);
        break;
      }
      default:
        // unknown op from a newer engine: keep it in the log, ignore it here
        break;
    }
  }

  // ---- reads ----
  has(did: string): boolean { return this.dids.has(did); }
  pinned(region: string): number | undefined { return this.pins.get(region); }
  /** Where a thing is, if a delta moved it. */
  locationOf(id: string): string | undefined { return this.loc.get(id)?.to; }
  moved(id: string): boolean { return this.loc.has(id); }
  /** Ids of things moved into a place (room key, 'inv:<player>' or a container id), oldest first. */
  movedInto(place: string): string[] {
    return [...this.loc].filter(([, v]) => v.to === place).sort((a, b) => a[1].seq - b[1].seq).map(([id]) => id);
  }
  prop(id: string, prop: string): unknown { return this.props.get(id)?.get(prop); }
  /** Has anything been set on this id? (an actor or thing with a record of its own) */
  /** Every prop set on one id, in the order first set (lists of works, holidays and the like). */
  propsOf(id: string): [string, unknown][] { return [...(this.props.get(id) ?? new Map<string, unknown>()).entries()]; }
  changed(id: string): boolean { return (this.props.get(id)?.size ?? 0) > 0; }
  carvings(at: string): PlayerText[] { return this.carved.get(at) ?? []; }
  nameOf(at: string): PlayerText | undefined { return this.names.get(at); }
  spawn(id: string) { return this.spawns.get(id); }
  /** Things spawned at a place (they live there until a move delta takes them). */
  spawnedAt(at: string): string[] { return this.spawnsAt.get(at) ?? []; }
  fired(event: string): boolean { return this.events.has(event); }
  isAwake(entity: string, latent: string): boolean { return this.awake.has(entity + '\u0000' + latent); }
  /** A player's current display name, looked up at read time. */
  displayName(player: string): string | undefined { return this.idents.get(player); }
  openReports(): readonly Of<'report'>[] { return this.reports; }
  /** An account's money in one currency. */
  balance(acct: string, cur: string): number { return this.money.get(acct)?.get(cur) ?? 0; }
  /** Every currency an account holds (non-zero). */
  purse(acct: string): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [c, n] of this.money.get(acct) ?? []) if (n) out[c] = n;
    return out;
  }
  /** Has this faucet already paid out under this reason? (one-off faucets: a starting purse, a shop's float) */
  paidOnce(from: string, to: string, why: string): boolean {
    return this.log.some((d) => d.op === 'pay' && (d as Of<'pay'>).from === from && (d as Of<'pay'>).to === to && (d as Of<'pay'>).why === why);
  }
  /** All deltas written by one author (operators: rollback by player). */
  byAuthor(by: string): Delta[] { return this.log.filter((d) => d.by === by); }

  /** How many player-visible changes there are (pins, idents and events are bookkeeping). */
  changeCount(): number {
    return this.log.filter((d) => d.op !== 'pin' && d.op !== 'ident' && d.op !== 'event').length;
  }

  toJSON(): Delta[] { return this.log.slice(); }
}

export interface ConservationReport {
  /** Things created, by faucet. */
  created: Record<string, number>;
  /** Money minted by faucet and destroyed by sink, per currency ("faucet:start/caps"). */
  minted: Record<string, number>;
  sunk: Record<string, number>;
  moves: number;
  /** Anything that breaks conservation; must always be empty. */
  problems: string[];
}

/**
 * What else must be reverted with these deltas so the log still conserves (stage 7, bulk revert of one
 * player): every later move of a thing whose spawn or earlier move is reverted, and every later payment that
 * would overdraw its payer once these are gone. Runs to a fixed point; returns the whole set.
 */
export function revertCascade(log: readonly Delta[], start: Iterable<string>): Set<string> {
  const out = new Set(start);
  for (const d of log) if (d.op === 'revert') out.add('\u0000already:' + (d as Of<'revert'>).target);
  const gone = (d: Delta) => !!d.did && (out.has(d.did) || out.has('\u0000already:' + d.did));
  for (let changed = true; changed;) {
    changed = false;
    const at = new Map<string, string>(), dead = new Set<string>(), bal = new Map<string, number>();
    for (const d of log) {
      if (d.op === 'revert' || !d.did) continue;
      if (gone(d)) {
        if (d.op === 'spawn') dead.add((d as Of<'spawn'>).id);
        continue;
      }
      if (d.op === 'spawn') { const sp = d as Of<'spawn'>; if (!at.has(sp.id)) at.set(sp.id, sp.at); }
      else if (d.op === 'move') {
        const m = d as Of<'move'>, prev = at.get(m.id);
        if (dead.has(m.id) || (prev !== undefined && m.from !== undefined && prev !== m.from)) { out.add(d.did); changed = true; continue; }
        at.set(m.id, m.to);
      } else if (d.op === 'pay') {
        const m = d as Of<'pay'>;
        if (!isFaucet(m.from)) {
          const k = m.from + '\u0000' + m.cur, has = bal.get(k) ?? 0;
          if (has < m.amount) { out.add(d.did); changed = true; continue; }
          bal.set(k, has - m.amount);
        }
        if (!isSink(m.to)) { const k = m.to + '\u0000' + m.cur; bal.set(k, (bal.get(k) ?? 0) + m.amount); }
      }
    }
  }
  for (const k of [...out]) if (k.startsWith('\u0000already:')) out.delete(k);
  return out;
}

/**
 * Conservation check, computed from the log alone: every thing comes from a
 * named faucet, nothing is spawned twice, and every move starts where the
 * previous move of that thing ended. Runs in tests, in simulated play and (from
 * stage 3) nightly against live worlds.
 */
export function conservation(log: readonly Delta[]): ConservationReport {
  const created: Record<string, number> = {};
  const problems: string[] = [];
  const spawned = new Set<string>();
  const at = new Map<string, string>();
  const dids = new Set<string>();
  const reverted = new Set(log.filter((d) => d.op === 'revert').map((d) => (d as Of<'revert'>).target));
  let moves = 0;
  const minted: Record<string, number> = {}, sunk: Record<string, number> = {};
  const bal = new Map<string, number>();
  for (const d of log) {
    if (d.did) { if (dids.has(d.did)) problems.push('duplicate delta id ' + d.did); dids.add(d.did); }
    if (d.did && reverted.has(d.did)) continue;
    if (d.op === 'spawn') {
      const s = d as Of<'spawn'>;
      if (!s.source) problems.push('spawn without a faucet: ' + s.id);
      if (spawned.has(s.id)) problems.push('spawned twice: ' + s.id);
      spawned.add(s.id);
      if (!at.has(s.id)) at.set(s.id, s.at);
      created[s.source ?? '?'] = (created[s.source ?? '?'] ?? 0) + 1;
    } else if (d.op === 'move') {
      const m = d as Of<'move'>;
      moves++;
      const prev = at.get(m.id);
      if (prev !== undefined && prev !== m.from) problems.push('move of ' + m.id + ' from ' + m.from + ' but it was at ' + prev);
      at.set(m.id, m.to);
    } else if (d.op === 'pay') {
      const m = d as Of<'pay'>;
      if (!(Number.isInteger(m.amount) && m.amount > 0)) problems.push('payment of a bad amount ' + m.amount + ' in ' + d.did);
      if (isFaucet(m.from)) minted[m.from + '/' + m.cur] = (minted[m.from + '/' + m.cur] ?? 0) + m.amount;
      else {
        const k = m.from + '\u0000' + m.cur, has = bal.get(k) ?? 0;
        if (has < m.amount) problems.push(m.from + ' paid ' + m.amount + ' ' + m.cur + ' but had ' + has);
        bal.set(k, has - m.amount);
      }
      if (isSink(m.to)) sunk[m.to + '/' + m.cur] = (sunk[m.to + '/' + m.cur] ?? 0) + m.amount;
      else { const k = m.to + '\u0000' + m.cur; bal.set(k, (bal.get(k) ?? 0) + m.amount); }
    }
  }
  // money in accounts = minted - sunk, per currency
  const held: Record<string, number> = {};
  for (const [k, n] of bal) { const cur = k.split('\u0000')[1]!; held[cur] = (held[cur] ?? 0) + n; }
  const net: Record<string, number> = {};
  for (const [k, n] of Object.entries(minted)) { const cur = k.split('/').pop()!; net[cur] = (net[cur] ?? 0) + n; }
  for (const [k, n] of Object.entries(sunk)) { const cur = k.split('/').pop()!; net[cur] = (net[cur] ?? 0) - n; }
  for (const cur of new Set([...Object.keys(held), ...Object.keys(net)])) if ((held[cur] ?? 0) !== (net[cur] ?? 0)) problems.push('money in ' + cur + ' does not add up: held ' + (held[cur] ?? 0) + ', minted less sunk ' + (net[cur] ?? 0));
  return { created, minted, sunk, moves, problems };
}
