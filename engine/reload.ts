/**
 * New packs on a running server (stage 8): the checks before a reload. Packs only add, so a reload may bring new
 * entries and nothing else: every entry already loaded must be there unchanged (only `deprecated` may be added),
 * and every new entry must draw from a version above the one already running, so no region anyone has seen can
 * change (regions are pinned to the version that first drew them). The same rules as packs.lock.json, checked
 * against what the server runs rather than what has shipped.
 */
import { hashValue } from './hash.js';
import { currentVersion } from './game.js';
import type { Registry } from './packs.js';

/** A fingerprint of every pack entry: kind/id -> hash of what it says (load order, source and deprecation aside). */
export function fingerprint(reg: Registry): Record<string, string> {
  const out: Record<string, string> = {};
  for (const kind of reg.kinds()) for (const e of reg.all(kind)) {
    const { source: _s, order: _o, deprecated: _d, ...rest } = e;
    out[kind + '/' + e.id] = hashValue(rest);
  }
  return out;
}

/** Why the server can't swap `running` for `next` without a restart (empty: it can). */
export function reloadProblems(running: Registry, next: Registry): string[] {
  const was = fingerprint(running), now = fingerprint(next), v = currentVersion(running), problems: string[] = [];
  for (const [k, h] of Object.entries(was)) {
    if (!(k in now)) problems.push(k + ' would be removed. Packs only add: mark it deprecated instead.');
    else if (now[k] !== h) problems.push(k + ' would change. Packs only add: give the new version its own id and a higher since.');
  }
  for (const k of Object.keys(now)) {
    if (k in was) continue;
    const [kind, ...rest] = k.split('/');
    const e = next.get(kind!, rest.join('/'))!;
    if (e.since <= v) problems.push(k + ' is new but has since ' + e.since + ', and this world already runs version ' + v + '. New content needs since ' + (v + 1) + ' or later.');
  }
  return problems;
}
