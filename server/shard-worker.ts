/**
 * One region shard in a worker thread (stage 8). The main thread holds the world's log and sends this worker
 * the commands of the players standing in its regions (engine/cluster.ts). The worker is given its packs, its
 * share of the server's secret key and every character's key in its first message; none of them leaves the
 * server process.
 *
 * Messages in: { init } once, then { id, msg } (a reply is wanted when id is a number) in order.
 */
import { parentPort } from 'node:worker_threads';
import { serverWorldClock } from './clock.js';
import { createShard, createSecrets, registryFrom, secretKeyFromHex, systemClock, type PackFile, type ShardMsg, type WorldSave } from '../engine/index.js';
import { systems } from '../systems/index.js';

export interface ShardInit {
  save: WorldSave; shard: number; shards: number; keys: Record<string, string>;
  packs: { source: string; file: PackFile }[]; secretHex: string; disabled?: string[]; actorMemory?: boolean; startInTown?: boolean;
}

const port = parentPort!;
let shard: ReturnType<typeof createShard> | null = null;
port.on('message', (m: { init?: ShardInit; id?: number; msg?: ShardMsg }) => {
  if (m.init) {
    const i = m.init;
    shard = createShard({ save: i.save, shard: i.shard, shards: i.shards, keys: i.keys }, {
      registry: registryFrom(i.packs), systems, clock: serverWorldClock(), realClock: systemClock, secrets: createSecrets(secretKeyFromHex(i.secretHex), i.save.seed),
      ...(i.disabled ? { disabled: i.disabled } : {}), ...(i.actorMemory !== undefined ? { actorMemory: i.actorMemory } : {}),
      ...(i.startInTown !== undefined ? { startInTown: i.startInTown } : {}),
    });
    port.postMessage({ ready: true });
    return;
  }
  try {
    const r = shard!.handle(m.msg!);
    if (typeof m.id === 'number') port.postMessage({ id: m.id, r });
  } catch (e) {
    if (typeof m.id === 'number') port.postMessage({ id: m.id, error: (e as Error).message });
    else console.error('shard ' + (m.msg?.t ?? '?') + ' failed:', (e as Error).message);
  }
});
