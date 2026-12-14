/**
 * The secret layer.
 *
 * Every client can run the generator, so anything drawn from the public seed
 * can be worked out by any player (Minecraft players recover a server's seed
 * from its terrain in minutes, then map every ore). Hidden things - buried
 * caches, mystery answers, which ruin holds the artifact - must come from a key
 * that only the server holds, through these streams, and be revealed only by
 * the server answering a query (an action such as SEARCH).
 *
 * Rules:
 *  - Never draw a secret from the public streams (streams.ts), and never draw a
 *    public fact from a secret stream: public facts must stay the same for every
 *    server that hosts a seed.
 *  - The key never leaves the server: it is not in saves, messages or packs.
 *  - Once a secret is derivable from the public seed it can never be taken back,
 *    so when in doubt, make it secret.
 *
 * The streams are HMAC-SHA-256 (sha256.ts), so seeing outcomes doesn't reveal
 * the key. In the browser's local mode the key is made per browser and kept
 * with the local saves, which is fine because nobody else plays that world.
 */
import { hmacSha256, utf8, hex } from './sha256.js';
import { rng, type Rng } from './hash.js';

export interface SecretKey {
  /** At least 32 random bytes, hex. Never send this to a client. */
  readonly hex: string;
}

export function secretKeyFromHex(h: string): SecretKey {
  if (!/^[0-9a-f]{64,}$/i.test(h)) throw new Error('A secret key must be at least 64 hex characters (32 bytes).');
  return { hex: h.toLowerCase() };
}

/** A key from any random-byte source (crypto.getRandomValues in the browser, randomBytes in Node). */
export function newSecretKey(randomBytes: (n: number) => Uint8Array): SecretKey {
  return { hex: hex(randomBytes(32)) };
}

function keyBytes(k: SecretKey): Uint8Array {
  const out = new Uint8Array(k.hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(k.hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export interface Secrets {
  /** A seeded stream for one secret fact, named like the public streams. */
  stream(system: string, entity: string, purpose: string): Rng;
  /** One draw in [0, 1). */
  draw(system: string, entity: string, purpose: string): number;
}

export function createSecrets(key: SecretKey, worldSeed: string): Secrets {
  const kb = keyBytes(key);
  const cache = new Map<string, number>();
  function seed32(system: string, entity: string, purpose: string): number {
    const id = worldSeed + '\u001f' + system + '\u001f' + entity + '\u001f' + purpose;
    let s = cache.get(id);
    if (s === undefined) {
      const mac = hmacSha256(kb, utf8(id));
      s = ((mac[0]! << 24) | (mac[1]! << 16) | (mac[2]! << 8) | mac[3]!) >>> 0;
      if (cache.size > 4096) cache.clear();
      cache.set(id, s);
    }
    return s;
  }
  return {
    stream: (system, entity, purpose) => rng(seed32(system, entity, purpose)),
    draw: (system, entity, purpose) => rng(seed32(system, entity, purpose))(),
  };
}
