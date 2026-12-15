/**
 * How a shared world runs on this server (stage 8): in this thread (one host), or split into region shards
 * that run in worker threads (engine/cluster.ts, server/shard-worker.ts), one per core you give it with
 * ALLQUERY_SHARDS. Both look the same to server/worlds.ts.
 */
import { Worker } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import {
  budgetMeter, createCluster, createShard, createSharedWorld, localTransport, messagesFor, statusOf,
  type Delta, type KeyRing, type Line, type Message, type PackFile, type Player, type SharedOptions, type SharedWorld,
  type ShardMsg, type ShardTransport, type Status, type WorldSave,
} from '../engine/index.js';
import type { ShardInit } from './shard-worker.js';

export interface HostTurn { messages: Message[]; meta: Line[]; status: Status; queries: string[]; wait?: number }
export interface Hosted { id: string; player: Player; waiting: Line[] }
export interface Host {
  readonly seed: string;
  readonly shards: number;
  /** The world's own copy of the log (operators, sync, tests). */
  readonly world: SharedWorld;
  /** A character comes in (or back) and looks around. `back`: they had woken before. */
  join(id: string, name: string): Promise<HostTurn & { back: boolean }>;
  command(id: string, input: string, name: string): Promise<HostTurn>;
  playing(id: string): boolean;
  poll(id: string): Promise<Message[]>;
  leave(id: string): Promise<void>;
  erase(id: string): Promise<void>;
  addKey(id: string, hex: string): void;
  tick(): number;
  online(): number;
  save(): WorldSave;
  since(n: number): { next: number; deltas: Delta[] };
  /** Everyone playing now, for a reload (new packs): the world is rebuilt from `save` and they come back. */
  snapshot(): Promise<{ save: WorldSave; hosted: Hosted[] }>;
  adopt(h: Hosted): Promise<void>;
  stats(): Promise<unknown>;
  close(): Promise<void>;
}

export interface HostOptions {
  shared: SharedOptions & { keys: KeyRing };
  /** Shard count; 0 runs the world in this thread. */
  shards: number;
  /** 'worker' (the server) or 'local' (shards in this thread: tests, a single-core host). */
  mode?: 'worker' | 'local';
  /** For workers: the packs, the secret key's hex and every character's key (they can't share memory). */
  packs?: { source: string; file: PackFile }[];
  secretHex?: string;
  keyHexes?: () => Record<string, string>;
  /** Regions per shard block (tests use small blocks to cross shards quickly). */
  block?: number;
}

/** How many shards ALLQUERY_SHARDS asks for: a number, `auto` (one per core but one), or 0 (none). */
export function shardCount(v = process.env.ALLQUERY_SHARDS): number {
  if (!v) return 0;
  if (v === 'auto') return Math.max(0, availableParallelism() - 1);
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(n, 64) : 0;
}

export async function createHost(save: WorldSave, o: HostOptions): Promise<Host> {
  return o.shards > 0 ? clusterHost(save, o) : singleHost(save, o);
}

function singleHost(save: WorldSave, o: HostOptions): Host {
  const meter = budgetMeter();
  // each region's budget comes from how fast this server runs commands (engine/cluster.ts regionBudget)
  const w: SharedWorld = createSharedWorld(save, { loadLimit: () => meter.limit(w.activeRegions()), ...o.shared });
  const view = (id: string, r: { lines: Line[]; queries: string[]; wait?: number }): HostTurn => {
    const g = w.game(id)!;
    return { ...messagesFor(g, r.lines), status: statusOf(g), queries: r.queries, ...(r.wait ? { wait: r.wait } : {}) };
  };
  const timed = <T>(f: () => T): T => { const t0 = Date.now(); try { return f(); } finally { meter.note(Date.now() - t0); } };
  return {
    seed: save.seed, shards: 0, world: w,
    async join(id, name) {
      const g = w.join(id, name);
      const back = !!g.player.woke;
      return { ...view(id, timed(() => w.command(id, 'look'))), back };
    },
    async command(id, input, name) {
      if (!w.game(id)) w.join(id, name);
      else if (w.nameOf(id) !== name) w.join(id, name);
      return view(id, timed(() => w.command(id, input)));
    },
    playing: (id) => !!w.game(id),
    async poll(id) { const g = w.game(id); return g ? messagesFor(g, w.poll(id)).messages : []; },
    async leave(id) { w.leave(id); },
    async erase(id) { w.erase(id); },
    addKey() { /* the key ring is the server's own */ },
    tick: () => w.tick(),
    online: () => w.online().length,
    save: () => w.save(),
    since: (n) => w.since(n),
    async snapshot() {
      const boxes = w.inboxes();
      const hosted = w.hosted().map((id) => ({ id, player: structuredClone(w.playerState(id)!), waiting: boxes[id] ?? [] }));
      return { save: w.save(), hosted };
    },
    async adopt(h) { w.takeOver(h.id, h.player, h.waiting); },
    stats: async () => ({ shards: 0, avgMs: meter.avg(), budget: meter.limit(w.activeRegions()) }),
    async close() { /* nothing to stop */ },
  };
}

async function clusterHost(save: WorldSave, o: HostOptions): Promise<Host> {
  const n = o.shards;
  const keys = o.keyHexes?.() ?? {};
  let transports: (ShardTransport & { close(): Promise<void> })[];
  if (o.mode === 'local') {
    const { keys: _ring, ...rest } = o.shared;
    transports = Array.from({ length: n }, (_, i) => {
      const t = localTransport(createShard({ save: structuredClone(save), shard: i, shards: n, keys }, rest));
      return { ...t, close: async () => {} };
    });
  } else {
    transports = await Promise.all(Array.from({ length: n }, (_, i) => workerTransport({
      save, shard: i, shards: n, keys, packs: o.packs ?? [], secretHex: o.secretHex ?? '',
      ...(o.shared.disabled ? { disabled: o.shared.disabled } : {}),
      ...(o.shared.actorMemory !== undefined ? { actorMemory: o.shared.actorMemory } : {}),
      ...(o.shared.startInTown !== undefined ? { startInTown: o.shared.startInTown } : {}),
    })));
  }
  const c = createCluster(save, o.shared, transports, o.block ? { block: o.block } : {});
  return {
    seed: save.seed, shards: n, world: c.world,
    async join(id, name) {
      const before = c.world.playerState(id);
      const r = await c.join(id, name);
      return { ...r, back: !!before?.woke };
    },
    command: (id, input, name) => c.command(id, input, name),
    playing: (id) => c.playing(id),
    poll: (id) => c.poll(id),
    leave: (id) => c.leave(id),
    erase: (id) => c.erase(id),
    addKey: (id, hex) => c.addKey(id, hex),
    tick: () => c.tick(),
    online: () => c.online().length,
    save: () => c.save(),
    since: (k) => c.since(k),
    snapshot: () => c.snapshot(),
    adopt: (h) => c.adopt(h.id, h.player, h.waiting),
    stats: () => c.stats(),
    async close() { await Promise.all(transports.map((t) => t.close())); },
  };
}

/** A shard in a worker thread. Messages keep their order; answers come back in the same order. */
async function workerTransport(init: ShardInit): Promise<ShardTransport & { close(): Promise<void> }> {
  const dev = import.meta.url.endsWith('.ts');
  const file = new URL(dev ? './shard-worker.ts' : './shard-worker.mjs', import.meta.url);
  const worker = new Worker(file, dev ? { execArgv: ['--import', 'tsx'] } : {});
  worker.unref();
  const waiting = new Map<number, { ok: (v: unknown) => void; fail: (e: Error) => void }>();
  let next = 1, dead: Error | null = null;
  const ready = new Promise<void>((ok, fail) => {
    worker.once('error', fail);
    worker.on('message', (m: { ready?: true; id?: number; r?: unknown; error?: string }) => {
      if (m.ready) { worker.off('error', fail); ok(); return; }
      const p = waiting.get(m.id!);
      if (!p) return;
      waiting.delete(m.id!);
      if (m.error) p.fail(new Error(m.error)); else p.ok(m.r);
    });
  });
  worker.on('error', (err) => { const e = err instanceof Error ? err : new Error(String(err)); dead = e; for (const p of waiting.values()) p.fail(e); waiting.clear(); });
  worker.postMessage({ init });
  await ready;
  return {
    request<T>(msg: ShardMsg): Promise<T> {
      if (dead) return Promise.reject(dead);
      const id = next++;
      return new Promise<T>((ok, fail) => { waiting.set(id, { ok: ok as (v: unknown) => void, fail }); worker.postMessage({ id, msg }); });
    },
    post(msg: ShardMsg) { if (!dead) worker.postMessage({ msg }); },
    async close() { await worker.terminate(); },
  };
}
