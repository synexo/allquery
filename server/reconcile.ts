/**
 * Nightly reconciliation: read every saved world and check that nothing was
 * duplicated and no coin was made from nothing. Each save is checked with the
 * engine's own `conservation()`: every thing came from a named faucet and was
 * made once, every move started where the thing really was, no purse ever went
 * below zero, and coin held equals coin minted less coin sunk. It also reports
 * how much each faucet made, so a faucet that suddenly makes far more than usual
 * can be spotted. It only reads; fixing is an operator's job (revert).
 *
 * Run by scripts/reconcile.ts (a scheduled job, once a world day or once a night).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { conservation, type Save } from '../engine/index.js';

export interface ReconcileReport {
  sessions: number;
  worlds: number;
  problems: string[];
  /** Things made, per faucet, across all worlds. */
  created: Record<string, number>;
  /** Coin minted and sunk, per faucet or sink and currency. */
  minted: Record<string, number>;
  sunk: Record<string, number>;
}

export function reconcile(dataDir: string): ReconcileReport {
  const dir = join(dataDir, 'sessions');
  const report: ReconcileReport = { sessions: 0, worlds: 0, problems: [], created: {}, minted: {}, sunk: {} };
  let files: string[] = [];
  try { files = readdirSync(dir).filter((f) => f.endsWith('.json')); } catch { return report; }
  const add = (into: Record<string, number>, from: Record<string, number>) => { for (const [k, n] of Object.entries(from)) into[k] = (into[k] ?? 0) + n; };
  for (const f of files) {
    report.sessions++;
    let file: { saves?: Record<string, Save> };
    try { file = JSON.parse(readFileSync(join(dir, f), 'utf8')); }
    catch (e) { report.problems.push(f + ': unreadable (' + (e as Error).message + ')'); continue; }
    for (const [seed, save] of Object.entries(file.saves ?? {})) {
      report.worlds++;
      const c = conservation(save.deltas ?? []);
      for (const p of c.problems) report.problems.push(f + ' world ' + seed + ': ' + p);
      add(report.created, c.created);
      add(report.minted, c.minted);
      add(report.sunk, c.sunk);
    }
  }
  return report;
}
