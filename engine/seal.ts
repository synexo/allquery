/**
 * Erasure by key (stage 7). Each person has a key of their own, held by the
 * server beside their account and never written into a world. What they write
 * that names or is them (their display name, carvings, place names, letters)
 * is stored in the log sealed under that key. Deleting the key erases them
 * everywhere at once, history included, without rewriting the log: the sealed
 * text stays, but nobody can read it any more, and it reads as ERASED.
 *
 * The cipher is HMAC-SHA-256 in counter mode (the keystream block i is
 * HMAC(key, nonce:i)), so it needs nothing but engine/sha256.ts and runs the
 * same in browsers and Node. Sealing is for erasure, not secrecy from the
 * server: the server holds every key while the person exists.
 *
 * Sealed text looks like "\u0001s1:<person>:<nonce>:<hex>". Player text can't
 * contain control characters (engine/moderation.ts), so no carving can pass as
 * sealed.
 */
import { hmacSha256, utf8, hex } from './sha256.js';

export const ERASED = '[erased]';
const PREFIX = '\u0001s1:';

/** The keys the server holds, by person (player id). A missing key means the person was erased. */
export interface KeyRing { get(person: string): Uint8Array | undefined }

function stream(key: Uint8Array, nonce: string, n: number): Uint8Array {
  const out = new Uint8Array(n);
  for (let i = 0, b = 0; i < n; b++) {
    const block = hmacSha256(key, utf8(nonce + ':' + b));
    for (let j = 0; j < block.length && i < n; j++, i++) out[i] = block[j]!;
  }
  return out;
}

export const isSealed = (s: string) => s.startsWith(PREFIX);

/** Seal a person's text under their key. The nonce must never repeat for one key (a delta id does). */
export function seal(key: Uint8Array, person: string, nonce: string, text: string): string {
  const plain = utf8(text), ks = stream(key, person + ':' + nonce, plain.length);
  for (let i = 0; i < plain.length; i++) plain[i]! ^= ks[i]!;
  return PREFIX + person + ':' + nonce + ':' + hex(plain);
}

/** Read text that may be sealed: plain text comes back as it is, and text whose key is gone as ERASED. */
export function unseal(ring: KeyRing | undefined, s: string): string {
  if (!isSealed(s)) return s;
  const [person, nonce, body] = s.slice(PREFIX.length).split(':') as [string, string, string];
  const key = ring?.get(person);
  if (!key || !body) return ERASED;
  const bytes = new Uint8Array(body.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(body.slice(i * 2, i * 2 + 2), 16);
  const ks = stream(key, person + ':' + nonce, bytes.length);
  for (let i = 0; i < bytes.length; i++) bytes[i]! ^= ks[i]!;
  return new TextDecoder().decode(bytes);
}
