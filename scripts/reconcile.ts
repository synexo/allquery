/**
 * Nightly reconciliation (see server/reconcile.ts). Exits 1 if any world has a
 * problem, so a scheduler can raise an alarm.
 *
 *   npm run reconcile                 # ALLQUERY_DATA picks the folder (default ./data)
 *   npm run reconcile -- --json       # the whole report as JSON
 */
import { join, resolve } from 'node:path';
import { reconcile } from '../server/reconcile.js';

const data = resolve(process.env.ALLQUERY_DATA ?? join(process.cwd(), 'data'));
const r = reconcile(data);
if (process.argv.includes('--json')) console.log(JSON.stringify(r, null, 2));
else {
  console.log(`Checked ${r.worlds} worlds in ${r.sessions} sessions (${data}).`);
  console.log('Made: ' + (Object.entries(r.created).map(([k, n]) => k + ' ' + n).join(', ') || 'nothing'));
  console.log('Minted: ' + (Object.entries(r.minted).map(([k, n]) => k + ' ' + n).join(', ') || 'nothing') + '. Sunk: ' + (Object.entries(r.sunk).map(([k, n]) => k + ' ' + n).join(', ') || 'nothing') + '.');
  console.log(r.problems.length ? r.problems.length + ' problems:\n' + r.problems.join('\n') : 'No problems.');
}
process.exit(r.problems.length ? 1 : 0);
