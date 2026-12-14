/**
 * The pack registry: every piece of world content is data in a pack file.
 *
 * A pack file declares a `kind` (biomes, kinds, sites, verbs, ...) and a list
 * of entries with unique ids. The registry is strictly additive:
 *
 * - an id may be defined once per kind, ever; redefining one is an error;
 * - entries are never removed; a retired entry gets `deprecated: <version>`,
 *   which stops generation at that version or later from using it, while
 *   things made earlier keep it;
 * - every entry has a `since` version (from the entry or its file); a region
 *   generated at version v only sees entries with since <= v.
 *
 * Unknown kinds and unknown fields are kept and ignored by code that doesn't
 * know them (open schemas), so a pack can carry data a later system will read.
 */
import { hashValue } from './hash.js';

export interface Entry {
  id: string;
  since?: number;
  deprecated?: number;
  [field: string]: unknown;
}

export interface PackFile {
  pack: string;
  kind: string;
  since: number;
  description?: string;
  /** Packs (by `pack` name) this one builds on. They always load first. */
  requires?: string[];
  entries: Entry[];
}

/** An entry with its resolved version and where it came from. */
export type Resolved<T extends Entry = Entry> = T & { since: number; source: string; order: number };

export class PackError extends Error {}

export class Registry {
  private byKind = new Map<string, Resolved[]>();
  private byId = new Map<string, Resolved>();
  private counter = 0;
  /** The newest `since` of any entry: the content part of the generator version. */
  latest = 1;
  readonly sources: string[] = [];

  /** Add one pack file. Throws on any redefinition. */
  add(file: PackFile, source = file.pack + ':' + file.kind): this {
    if (!file || typeof file.kind !== 'string' || !Array.isArray(file.entries)) {
      throw new PackError(`${source}: not a pack file (needs kind and entries)`);
    }
    if (!Number.isInteger(file.since) || file.since < 1) throw new PackError(`${source}: since must be a whole number >= 1`);
    this.sources.push(source);
    for (const e of file.entries) {
      if (!e || typeof e.id !== 'string' || !e.id) throw new PackError(`${source}: every entry needs an id`);
      const key = file.kind + '\u0000' + e.id;
      const prev = this.byId.get(key);
      if (prev) {
        throw new PackError(`${source}: ${file.kind} "${e.id}" is already defined in ${prev.source}. Packs only add; give the new entry its own id.`);
      }
      const since = e.since ?? file.since;
      if (!Number.isInteger(since) || since < 1) throw new PackError(`${source}: ${e.id} has a bad since`);
      const r = { ...e, since, source, order: this.counter++ } as Resolved;
      this.byId.set(key, r);
      let list = this.byKind.get(file.kind);
      if (!list) this.byKind.set(file.kind, (list = []));
      list.push(r);
      if (since > this.latest) this.latest = since;
    }
    // stable order: by version, then by load order, so new versions only ever append
    for (const list of this.byKind.values()) list.sort((a, b) => a.since - b.since || a.order - b.order);
    return this;
  }

  /** Every entry of a kind, whatever its version. */
  all<T extends Entry = Entry>(kind: string): Resolved<T>[] {
    return (this.byKind.get(kind) ?? []) as Resolved<T>[];
  }

  /** The entries a generator at version v may use for new generation. */
  at<T extends Entry = Entry>(kind: string, v: number): Resolved<T>[] {
    return this.all<T>(kind).filter((e) => e.since <= v && !(e.deprecated !== undefined && e.deprecated <= v));
  }

  /** Look up one entry by id at any version (things made earlier keep deprecated entries). */
  get<T extends Entry = Entry>(kind: string, id: string): Resolved<T> | undefined {
    return this.byId.get(kind + '\u0000' + id) as Resolved<T> | undefined;
  }

  require<T extends Entry = Entry>(kind: string, id: string): Resolved<T> {
    const e = this.get<T>(kind, id);
    if (!e) throw new PackError(`no ${kind} "${id}" in any loaded pack`);
    return e;
  }

  kinds(): string[] {
    return [...this.byKind.keys()].sort();
  }

  /**
   * A short hash of every loaded entry. Client and server compare it in the
   * version handshake (GET /api/hello) so they never disagree about what exists.
   */
  hash(): string {
    const all: Record<string, unknown[]> = {};
    for (const k of this.kinds()) all[k] = this.all(k).map(({ source: _s, order: _o, ...e }) => e);
    return hashValue(all);
  }
}

/**
 * Build a registry from pack files in a fixed order: a pack's files load after
 * every pack it `requires`, and otherwise by source path. Like Cataclysm: Dark
 * Days Ahead's mods, a missing dependency is an error, not a silent skip.
 */
export function registryFrom(files: { source: string; file: PackFile }[]): Registry {
  const bySource = [...files].sort((a, b) => (a.source < b.source ? -1 : a.source > b.source ? 1 : 0));
  const packs = new Map<string, { source: string; file: PackFile }[]>();
  for (const f of bySource) {
    const name = f.file?.pack ?? '?';
    if (!packs.has(name)) packs.set(name, []);
    packs.get(name)!.push(f);
  }
  const deps = new Map<string, Set<string>>();
  for (const [name, fs] of packs) {
    const d = new Set<string>();
    for (const f of fs) for (const r of f.file.requires ?? []) {
      if (!packs.has(r)) throw new PackError(`${f.source}: requires pack "${r}", which isn't loaded`);
      if (r !== name) d.add(r);
    }
    deps.set(name, d);
  }
  const order: string[] = [], done = new Set<string>();
  while (order.length < packs.size) {
    // ready packs, in the order their first file appears by source path
    const ready = [...packs.keys()].filter((n) => !done.has(n) && [...deps.get(n)!].every((d) => done.has(d)));
    if (!ready.length) throw new PackError('pack dependencies form a loop: ' + [...packs.keys()].filter((n) => !done.has(n)).join(', '));
    const next = ready[0]!;
    order.push(next); done.add(next);
  }
  const reg = new Registry();
  for (const name of order) for (const f of packs.get(name)!) reg.add(f.file, f.source);
  return reg;
}
