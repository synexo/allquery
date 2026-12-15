/**
 * How a shared world lives on disk (stage 13: storage for big worlds).
 *
 * A world's log only grows, so it is kept as files that only grow:
 *
 *   <dir>/snapshot.jsonl   a header line, then every delta up to the last compaction, one per line
 *   <dir>/log.jsonl        deltas since that snapshot, appended one per line on every flush
 *   <dir>/state.json       the players and the gap log, rewritten atomically on every flush (small)
 *
 * A flush writes only the deltas that are new since the last flush, so saving costs what changed, not the size
 * of the world. When the log grows as long as the snapshot (or past `compactAt`), the two are folded into a new
 * snapshot: written to a temporary file, synced, renamed over the old one, and only then is the log emptied. A
 * crash at any point leaves files that load to the same world: a torn last line of the log is ignored, and a log
 * that outlived its compaction repeats deltas the snapshot already has, which loading skips by id.
 *
 * Files are read and written line by line through a small buffer, so neither loading nor compacting ever builds
 * one string the size of the world (V8 refuses strings past about half a gigabyte).
 *
 * A world saved before this (`world.json`, one JSON document) still loads; its first compaction writes the new
 * files and renames the old one to `world.json.old`.
 *
 * A file that is there but can't be read is an error, never a fresh world: starting over would write an empty
 * world over the one that couldn't be read.
 *
 * Plain Node with paths from node:path, so it runs on Windows and Linux.
 */
import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, readdirSync, readSync, renameSync, rmSync, statSync, writeFileSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { StringDecoder } from 'node:string_decoder';
import { createHash } from 'node:crypto';
import { newWorldSave, WORLD_FORMAT, type Delta, type WorldSave } from '../engine/index.js';

export const SNAPSHOT = 'snapshot.jsonl', LOG = 'log.jsonl', STATE = 'state.json', LEGACY = 'world.json';
/** Fold the log into a new snapshot once it holds this many deltas, or as many as the snapshot, whichever is more. */
export const COMPACT_AT = 20000;
/** How much is read or written at a time. */
const CHUNK = 1 << 20;

/** A delta's id (every delta has one; the fallback keeps an odd old one distinct). */
const idOf = (d: Delta): string => d.did ?? JSON.stringify(d);

/** A snapshot's first line. */
interface Header { format: typeof WORLD_FORMAT; seed: string; count: number }
/** state.json: everything about a world that is not its log. */
interface State { format: typeof WORLD_FORMAT; seed: string; players: WorldSave['players']; gaps?: WorldSave['gaps']; deltas: number }

/**
 * Call `line` for every line of a file, reading it a chunk at a time; `line` returns false to stop early.
 * Returns false if the file isn't there.
 */
export function eachLine(path: string, line: (text: string, last: boolean) => boolean | void): boolean {
  let fd: number;
  try { fd = openSync(path, 'r'); } catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') return false; throw e; }
  try {
    const buf = Buffer.allocUnsafe(CHUNK), dec = new StringDecoder('utf8');
    let rest = '', n: number;
    while ((n = readSync(fd, buf, 0, CHUNK, null)) > 0) {
      rest += dec.write(buf.subarray(0, n));
      let from = 0, i: number;
      while ((i = rest.indexOf('\n', from)) >= 0) {
        const l = rest.slice(from, i); from = i + 1;
        if (l && line(l, false) === false) return true;
      }
      rest = rest.slice(from);
    }
    rest += dec.end();
    if (rest) line(rest, true);
    return true;
  } finally { closeSync(fd); }
}

/** Write lines to a file a chunk at a time (no single string the size of the world). */
function writeLines(fd: number, lines: Iterable<string>) {
  let out = '';
  for (const l of lines) { out += l + '\n'; if (out.length >= CHUNK) { writeSync(fd, out); out = ''; } }
  if (out) writeSync(fd, out);
}

function atomic(path: string, text: string) {
  const tmp = path + '.tmp';
  const fd = openSync(tmp, 'w');
  try { writeSync(fd, text); fsyncSync(fd); } finally { closeSync(fd); }
  renameSync(tmp, path);
}

export class WorldUnreadable extends Error {
  constructor(public readonly dir: string, why: string) { super('The world in ' + dir + ' can\'t be read: ' + why); }
}

/**
 * The folder a world's seed is kept in, under <data>/worlds. Players type seeds, so a seed never names a path: a
 * plain name is its own folder; anything with a separator, a leading dot, a trailing dot, a name Windows keeps
 * for itself or a character a file name can't hold goes in a folder named by a hash of the seed.
 */
export function worldDir(seed: string): string {
  const plain = seed.length > 0 && seed.length <= 64 && !/[\\/:*?"<>|\u0000-\u001f]/.test(seed) && !seed.startsWith('.') && !seed.endsWith('.')
    && !/^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(seed) && seed === seed.trim() && !/^seed-[0-9a-f]{32}$/.test(seed);
  return plain ? seed : 'seed-' + createHash('sha256').update(seed).digest('hex').slice(0, 32);
}

/** Every world kept under a worlds folder, with its seed (read from its files when the folder is a hash). */
export function worldsIn(root: string): { seed: string; dir: string }[] {
  if (!existsSync(root)) return [];
  const out: { seed: string; dir: string }[] = [];
  for (const name of readdirSync(root).sort()) {
    const dir = join(root, name);
    if (!statSync(dir).isDirectory()) continue;
    let seed: string | null = worldDir(name) === name ? name : null;
    if (seed === null) {
      try {
        if (existsSync(join(dir, SNAPSHOT))) eachLine(join(dir, SNAPSHOT), (l) => { seed = (JSON.parse(l) as Header).seed; return false; });
        else if (existsSync(join(dir, LEGACY))) seed = (JSON.parse(readFileSync(join(dir, LEGACY), 'utf8')) as WorldSave).seed;
      } catch { seed = null; }
      if (typeof seed !== 'string' || worldDir(seed) !== name) continue;
    }
    out.push({ seed, dir });
  }
  return out;
}

/** Read a world from its folder: the snapshot and the log, or a world saved before them. Null if there is none. */
export function readWorld(dir: string, seed: string): WorldSave | null { return read(dir, seed).save; }

/** The world, and whether its log ends in a line cut short (the next save must not append after it). */
function read(dir: string, seed: string): { save: WorldSave | null; torn: boolean } {
  let torn = false;
  const snap = join(dir, SNAPSHOT);
  if (!existsSync(snap)) {
    if (!existsSync(join(dir, LEGACY))) return { save: null, torn };
    const legacy = join(dir, LEGACY);
    let s: WorldSave;
    try { s = JSON.parse(readFileSync(legacy, 'utf8')) as WorldSave; } catch (e) { throw new WorldUnreadable(dir, LEGACY + ': ' + (e as Error).message); }
    if (s.format !== WORLD_FORMAT || s.seed !== seed) throw new WorldUnreadable(dir, LEGACY + ' is not world ' + seed + ' in format ' + WORLD_FORMAT);
    return { save: s, torn };
  }
  const deltas: Delta[] = [], seen = new Set<string>();
  let header: Header | null = null;
  eachLine(snap, (l, last) => {
    let v: unknown;
    try { v = JSON.parse(l); } catch (e) { throw new WorldUnreadable(dir, SNAPSHOT + (last ? ' ends mid-line' : ' has a broken line') + ' (' + (e as Error).message + ')'); }
    if (!header) {
      header = v as Header;
      if (header.format !== WORLD_FORMAT || header.seed !== seed) throw new WorldUnreadable(dir, SNAPSHOT + ' is not world ' + seed + ' in format ' + WORLD_FORMAT);
      return;
    }
    const d = v as Delta;
    deltas.push(d); seen.add(idOf(d));
  });
  const h = header as Header | null;
  if (!h) throw new WorldUnreadable(dir, SNAPSHOT + ' is empty');
  if (deltas.length !== h.count) throw new WorldUnreadable(dir, SNAPSHOT + ' holds ' + deltas.length + ' deltas but says ' + h.count);
  eachLine(join(dir, LOG), (l, last) => {
    let d: Delta;
    try { d = JSON.parse(l) as Delta; } catch (e) {
      if (last) { torn = true; return; } // a flush cut short by a crash: that delta was never acknowledged as saved
      throw new WorldUnreadable(dir, LOG + ' has a broken line (' + (e as Error).message + ')');
    }
    if (seen.has(idOf(d))) return; // the log outlived its compaction
    deltas.push(d); seen.add(idOf(d));
  });
  let players: WorldSave['players'] = {}, gaps: WorldSave['gaps'];
  const sp = join(dir, STATE);
  if (existsSync(sp)) {
    let st: State;
    try { st = JSON.parse(readFileSync(sp, 'utf8')) as State; } catch (e) { throw new WorldUnreadable(dir, STATE + ': ' + (e as Error).message); }
    if (st.format !== WORLD_FORMAT || st.seed !== seed) throw new WorldUnreadable(dir, STATE + ' is not world ' + seed);
    players = st.players ?? {}; gaps = st.gaps;
  }
  return { save: { format: WORLD_FORMAT, seed, deltas, players, ...(gaps?.length ? { gaps } : {}) }, torn };
}

/** Write a whole world as a fresh snapshot, an empty log and its state (compaction, and the operator's changes). */
export function writeWorld(dir: string, save: WorldSave): void {
  mkdirSync(dir, { recursive: true });
  const snap = join(dir, SNAPSHOT), tmp = snap + '.tmp';
  const fd = openSync(tmp, 'w');
  try {
    const header: Header = { format: WORLD_FORMAT, seed: save.seed, count: save.deltas.length };
    writeLines(fd, (function* () { yield JSON.stringify(header); for (const d of save.deltas) yield JSON.stringify(d); })());
    fsyncSync(fd);
  } finally { closeSync(fd); }
  renameSync(tmp, snap);
  writeState(dir, save);
  writeFileSync(join(dir, LOG), '');
  const legacy = join(dir, LEGACY);
  if (existsSync(legacy)) { rmSync(legacy + '.old', { force: true }); renameSync(legacy, legacy + '.old'); }
}

function writeState(dir: string, save: WorldSave) {
  const st: State = { format: WORLD_FORMAT, seed: save.seed, players: save.players, ...(save.gaps?.length ? { gaps: save.gaps } : {}), deltas: save.deltas.length };
  atomic(join(dir, STATE), JSON.stringify(st));
}

/** What one save did, for tests and the operator. */
export interface Saved { appended: number; compacted: boolean }

/**
 * One world's files, as the server keeps them while the world is loaded. `load` reads them (or starts a new
 * world); `save` appends what is new and compacts when the log has grown.
 */
export function createWorldStore(dir: string, seed: string, opts: { compactAt?: number } = {}) {
  const compactAt = opts.compactAt ?? COMPACT_AT;
  /** Deltas known to be on disk, the id of the last of them, and how many of them are in the snapshot. */
  let written = 0, lastDid = '', inSnapshot = 0, fresh = true;

  function load(): WorldSave {
    mkdirSync(dir, { recursive: true });
    const { save: s, torn } = read(dir, seed);
    if (!s) { fresh = true; written = 0; lastDid = ''; inSnapshot = 0; return newWorldSave(seed); }
    // a legacy world, or a log that ends in a torn line, is written whole on its first save
    fresh = torn || !existsSync(join(dir, SNAPSHOT));
    written = s.deltas.length; lastDid = written ? idOf(s.deltas[written - 1]!) : '';
    inSnapshot = existsSync(join(dir, SNAPSHOT)) ? snapshotCount() : 0;
    return s;
  }

  function snapshotCount(): number {
    let n = -1;
    eachLine(join(dir, SNAPSHOT), (l) => { n = (JSON.parse(l) as Header).count; return false; });
    return Math.max(0, n);
  }

  function compact(save: WorldSave): Saved {
    writeWorld(dir, save);
    written = inSnapshot = save.deltas.length; lastDid = written ? idOf(save.deltas[written - 1]!) : ''; fresh = false;
    return { appended: 0, compacted: true };
  }

  function save(s: WorldSave): Saved {
    const n = s.deltas.length;
    // the log only grows; if what is on disk is not where this one starts, write it whole
    if (fresh || n < written || (written > 0 && idOf(s.deltas[written - 1]!) !== lastDid)) return compact(s);
    if (n - inSnapshot >= Math.max(compactAt, inSnapshot)) return compact(s);
    const appended = n - written;
    if (appended > 0) {
      const fd = openSync(join(dir, LOG), 'a');
      try { writeLines(fd, (function* () { for (let i = written; i < n; i++) yield JSON.stringify(s.deltas[i]); })()); fsyncSync(fd); } finally { closeSync(fd); }
      written = n; lastDid = idOf(s.deltas[n - 1]!);
    }
    writeState(dir, s);
    return { appended, compacted: false };
  }

  /** Bytes on disk, for the operator's report. */
  function size(): number {
    let b = 0;
    for (const f of [SNAPSHOT, LOG, STATE]) { try { b += statSync(join(dir, f)).size; } catch { /* not yet */ } }
    return b;
  }

  return { load, save, compact, size, get written() { return written; } };
}
export type WorldStore = ReturnType<typeof createWorldStore>;
