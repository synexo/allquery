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
  | { op: 'spawn'; id: string; kind: string; at: string; v: number; source: string }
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
  | { op: 'report'; target: string; text: string };

export type Delta = (DeltaBody | { op: string; [k: string]: unknown }) & Partial<Envelope>;
type Of<O extends DeltaBody['op']> = Extract<DeltaBody, { op: O }> & Partial<Envelope>;

export class TransferConflict extends Error {
  constructor(readonly thing: string, readonly expected: string, readonly actual: string) {
    super('Transfer refused: ' + thing + ' is at ' + actual + ', not ' + expected);
  }
}

export interface PlayerText { text: string; by: string; did: string }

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

  constructor(log: Delta[] = []) {
    for (const d of log) this.push(d);
    this.rebuild();
  }

  /** Write a new delta with a fresh envelope. Throws TransferConflict for an invalid move. */
  record(body: DeltaBody, by: string, at: number, gv: number): Delta {
    const n = (this.authored.get(by) ?? 0) + 1;
    const d = { ...body, did: by + '.' + n, by, t: at, sv: DELTA_SCHEMA, gv } as Delta;
    this.append(d);
    return d;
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
    if (d.op === 'revert') {
      const t = this.log.find((x) => x.did === (d as Of<'revert'>).target);
      if (t && t.op === 'pin') throw new Error('A region pin can never be reverted.');
    }
    this.push(d);
    if (d.op === 'revert' || d.op === 'moderate') this.rebuild();
    else this.index(d, this.log.length);
    return true;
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
    this.hidden.clear(); this.replaced.clear(); this.reports = [];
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
        list.push({ text: (c.did && this.replaced.get(c.did)) ?? c.text, by: c.by ?? 'unknown', did: c.did ?? '' });
        this.carved.set(c.at, list);
        break;
      }
      case 'name': {
        const n = d as Of<'name'>;
        if (n.did && this.hidden.has(n.did)) { this.names.delete(n.at); break; }
        this.names.set(n.at, { text: (n.did && this.replaced.get(n.did)) ?? n.text, by: n.by ?? 'unknown', did: n.did ?? '' });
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
        this.idents.set(i.player, i.name);
        break;
      }
      case 'report':
        this.reports.push(d as Of<'report'>);
        break;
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
  moves: number;
  /** Anything that breaks conservation; must always be empty. */
  problems: string[];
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
  for (const d of log) {
    if (d.did) { if (dids.has(d.did)) problems.push('duplicate delta id ' + d.did); dids.add(d.did); }
    if (d.did && reverted.has(d.did)) continue;
    if (d.op === 'spawn') {
      const s = d as Of<'spawn'>;
      if (!s.source) problems.push('spawn without a faucet: ' + s.id);
      if (spawned.has(s.id)) problems.push('spawned twice: ' + s.id);
      spawned.add(s.id);
      created[s.source ?? '?'] = (created[s.source ?? '?'] ?? 0) + 1;
    } else if (d.op === 'move') {
      const m = d as Of<'move'>;
      moves++;
      const prev = at.get(m.id);
      if (prev !== undefined && prev !== m.from) problems.push('move of ' + m.id + ' from ' + m.from + ' but it was at ' + prev);
      at.set(m.id, m.to);
    }
  }
  return { created, moves, problems };
}
