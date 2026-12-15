/**
 * Operator tools. Every operator action is a delta written as "op:<name>", so
 * it shows in the world's history, and a line in the audit log. Players will
 * distrust admin power whatever admins do (Koster's laws), so nothing an
 * operator does is silent.
 *
 * Inspect an address, revert a delta (or everything a player did, or everything
 * since a time), hide or replace player text, list reports, freeze or move a
 * player, run a live event in character, and read the gap log. The console is
 * scripts/operator.ts; a live console in the server comes with accounts.
 */
import { flowReport, type FlowReport } from '../engine/economy.js';
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { createGame, systemClock, worldClock, hasten, type Clock, type Delta, type Registry, type Save, type System } from '../engine/index.js';

export interface AuditEntry { at: string; operator: string; action: string; target: string; reason: string; world: string }

export function audit(dataDir: string, e: Omit<AuditEntry, 'at'>, clock: Clock = systemClock): void {
  appendFileSync(join(dataDir, 'audit.log'), JSON.stringify({ at: new Date(clock.now()).toISOString(), ...e }) + '\n');
}

/** Base generation and every delta for one room address. Changes nothing (no pins are written). */
export function inspect(save: Save, address: string, registry: Registry, systems: System[]) {
  const [x, y, z] = address.split(',').map(Number) as [number, number, number];
  const g = createGame(structuredClone(save), { registry, systems, fixedVersion: undefined });
  const room = g.world.room(x, y, z);
  const touching = save.deltas.filter((d) => JSON.stringify(d).includes('"' + address + '"') || JSON.stringify(d).includes(address + '#'));
  return {
    address, region: g.world.regionOf(x, y).name, version: room.v, biome: room.biome, site: room.site?.id ?? null,
    generated: room.objs.map((o) => o.id), actor: room.actor?.name ?? null, law: g.world.lawAt(x, y),
    deltas: touching,
  };
}

function opDelta(save: Save, body: Record<string, unknown>, operator: string, clock: Clock): Delta {
  const by = 'op:' + operator;
  const n = save.deltas.filter((d) => d.by === by).length + 1;
  const gv = Math.max(0, ...save.deltas.map((d) => (typeof d.gv === 'number' ? d.gv : 0)));
  return { ...body, did: by + '.' + n, by, t: clock.now(), sv: 1, gv } as Delta;
}

/** Undo one delta. Returns the new save; the original is untouched. */
export function revert(save: Save, did: string, operator: string, reason: string, clock: Clock = worldClock): Save {
  const t = save.deltas.find((d) => d.did === did);
  if (!t) throw new Error('No delta ' + did);
  if (t.op === 'pin') throw new Error('A region pin can never be reverted.');
  return { ...save, deltas: [...save.deltas, opDelta(save, { op: 'revert', target: did, reason }, operator, clock)] };
}

/** Hide or replace a carving or a place name. */
export function moderate(save: Save, did: string, action: 'hide' | 'replace', operator: string, reason: string, text?: string, clock: Clock = worldClock): Save {
  const t = save.deltas.find((d) => d.did === did);
  if (!t || (t.op !== 'carve' && t.op !== 'name')) throw new Error('No player text with id ' + did);
  return { ...save, deltas: [...save.deltas, opDelta(save, { op: 'moderate', target: did, action, ...(text ? { text } : {}), reason }, operator, clock)] };
}

/** Undo every change one player made (rollback after griefing). */
export function revertPlayer(save: Save, player: string, operator: string, reason: string, clock: Clock = worldClock): Save {
  let out = save;
  for (const d of save.deltas) if (d.by === player && d.did && d.op !== 'pin') out = revert(out, d.did, operator, reason, clock);
  return out;
}

export function reports(save: Save): Delta[] {
  return save.deltas.filter((d) => d.op === 'report');
}

/** Undo every player change made at or after a world-clock time (rollback after an exploit). Pins and operator deltas stay. */
export function revertSince(save: Save, since: number, operator: string, reason: string, clock: Clock = worldClock): Save {
  let out = save;
  const done = new Set(save.deltas.filter((d) => d.op === 'revert').map((d) => (d as { target?: string }).target));
  for (const d of save.deltas) {
    if (!d.did || d.op === 'pin' || d.op === 'revert' || String(d.by).startsWith('op:') || done.has(d.did)) continue;
    if (typeof d.t === 'number' && d.t >= since) out = revert(out, d.did, operator, reason, clock);
  }
  return out;
}

/** Hold a player still (on) or let them go (off). A frozen player can look but not act. */
export function freeze(save: Save, player: string, on: boolean, operator: string, reason: string, clock: Clock = worldClock): Save {
  return { ...save, deltas: [...save.deltas, opDelta(save, { op: 'freeze', player, on, reason }, operator, clock)] };
}

/** Move the player to an address (a stuck or trapped player). The delta records where from. */
export function movePlayer(save: Save, to: [number, number, number], operator: string, reason: string, clock: Clock = worldClock): Save {
  const from = save.player.pos;
  const next = { ...save, player: { ...save.player, pos: to }, deltas: [...save.deltas, opDelta(save, { op: 'relocate', player: save.player.id, from, to, reason }, operator, clock)] };
  return next;
}

/** A live event, spoken in character (a deity, a faction), recorded as canon. Players hear it within a world day. */
export function liveEvent(save: Save, voice: string, text: string, operator: string, reason: string, clock: Clock = worldClock): Save {
  if (!voice.trim() || !text.trim()) throw new Error('A live event needs a voice and words.');
  return { ...save, deltas: [...save.deltas, opDelta(save, { op: 'live', voice: voice.trim(), text: text.trim(), reason }, operator, clock)] };
}

/** The gap log, grouped: what players typed or asked that the game answered badly, most common first. */
export function gapsReport(save: Save): { kind: string; text: string; count: number; last: string }[] {
  const by = new Map<string, { kind: string; text: string; count: number; last: string }>();
  for (const g of save.gaps ?? []) {
    const k = g.kind + '|' + g.text.toLowerCase();
    const e = by.get(k) ?? { kind: g.kind, text: g.text.toLowerCase(), count: 0, last: g.at };
    e.count++; e.last = g.at;
    by.set(k, e);
  }
  return [...by.values()].sort((a, b) => b.count - a.count || (a.text < b.text ? -1 : 1));
}

/** Live faucet and sink report per currency and region (stage 4): where money is made and destroyed. */
export function economyReport(save: Save, sinceIso?: string): FlowReport {
  return flowReport(save.deltas, sinceIso ? hasten(Date.parse(sinceIso)) : -Infinity);
}
