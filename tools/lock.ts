/**
 * packs.lock.json: a fingerprint of every pack entry that has shipped.
 *
 * Packs only add. Once an entry is in the lock, changing it (other than adding
 * `deprecated`) would change places players have already seen, so the lock test
 * fails. To change content, add a new entry with a new id and a higher `since`,
 * and deprecate the old one.
 */
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { hashValue } from '../engine/hash.js';
import type { Registry } from '../engine/packs.js';
import { ROOT } from './packs.js';

export const LOCK_PATH = join(ROOT, 'packs.lock.json');

export interface Lock { version: number; entries: Record<string, string> }

export function fingerprint(reg: Registry): Record<string, string> {
  const out: Record<string, string> = {};
  for (const kind of reg.kinds()) for (const e of reg.all(kind)) {
    const { source: _s, order: _o, deprecated: _d, ...rest } = e;
    out[kind + '/' + e.id] = hashValue(rest);
  }
  return out;
}

export function readLock(): Lock {
  if (!existsSync(LOCK_PATH)) return { version: 0, entries: {} };
  return JSON.parse(readFileSync(LOCK_PATH, 'utf8')) as Lock;
}

/** Problems with the current packs against the lock (empty = fine). */
export function checkLock(reg: Registry, lock: Lock): string[] {
  const now = fingerprint(reg), problems: string[] = [];
  for (const [k, h] of Object.entries(lock.entries)) {
    if (!(k in now)) problems.push(k + ' was removed. Packs only add: mark it deprecated instead.');
    else if (now[k] !== h) problems.push(k + ' changed. Packs only add: give the new version its own id and a higher since, and deprecate this one.');
  }
  for (const k of Object.keys(now)) {
    if (k in lock.entries) continue;
    const [kind, ...rest] = k.split('/');
    const e = reg.get(kind!, rest.join('/'))!;
    if (e.since <= lock.version) problems.push(k + ' is new but has since ' + e.since + ', and version ' + lock.version + ' has already shipped. New content needs since ' + (lock.version + 1) + ' or later.');
  }
  return problems;
}
