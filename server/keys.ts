/**
 * The secret key service. The key that drives the secret layer
 * (engine/secrets.ts) is made once per server, kept in the data folder and
 * never sent anywhere. Delete it and every hidden thing moves: treat it like a
 * database password and back it up with the saves.
 *
 * ALLQUERY_SECRET_KEY (64+ hex characters) overrides the file, for hosts that
 * keep secrets in the environment.
 */
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { newSecretKey, secretKeyFromHex, type SecretKey } from '../engine/index.js';

export function loadSecretKey(dataDir: string): SecretKey {
  const env = process.env.ALLQUERY_SECRET_KEY;
  if (env) return secretKeyFromHex(env.trim());
  const p = join(dataDir, 'secret.key');
  if (existsSync(p)) return secretKeyFromHex(readFileSync(p, 'utf8').trim());
  const key = newSecretKey((n) => new Uint8Array(randomBytes(n)));
  writeFileSync(p, key.hex + '\n', { mode: 0o600 });
  return key;
}
