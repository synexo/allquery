/**
 * Operator tools. Every operator action is a delta written as "op:<name>", so
 * it shows in the world's history, and a line in the audit log. Players will
 * distrust admin power whatever admins do (Koster's laws), so nothing an
 * operator does is silent.
 *
 * Stage 1 has the building blocks (inspect an address, revert a delta, hide or
 * replace player text, list reports) and a command-line console
 * (scripts/operator.ts). Freeze, move player and live events come in stage 2.
 */
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { createGame, systemClock, type Clock, type Delta, type Registry, type Save, type System } from '../engine/index.js';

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
export function revert(save: Save, did: string, operator: string, reason: string, clock: Clock = systemClock): Save {
  const t = save.deltas.find((d) => d.did === did);
  if (!t) throw new Error('No delta ' + did);
  if (t.op === 'pin') throw new Error('A region pin can never be reverted.');
  return { ...save, deltas: [...save.deltas, opDelta(save, { op: 'revert', target: did, reason }, operator, clock)] };
}

/** Hide or replace a carving or a place name. */
export function moderate(save: Save, did: string, action: 'hide' | 'replace', operator: string, reason: string, text?: string, clock: Clock = systemClock): Save {
  const t = save.deltas.find((d) => d.did === did);
  if (!t || (t.op !== 'carve' && t.op !== 'name')) throw new Error('No player text with id ' + did);
  return { ...save, deltas: [...save.deltas, opDelta(save, { op: 'moderate', target: did, action, ...(text ? { text } : {}), reason }, operator, clock)] };
}

/** Undo every change one player made (rollback after griefing). */
export function revertPlayer(save: Save, player: string, operator: string, reason: string, clock: Clock = systemClock): Save {
  let out = save;
  for (const d of save.deltas) if (d.by === player && d.did && d.op !== 'pin') out = revert(out, d.did, operator, reason, clock);
  return out;
}

export function reports(save: Save): Delta[] {
  return save.deltas.filter((d) => d.op === 'report');
}
