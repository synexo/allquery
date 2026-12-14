/**
 * Contact sheets for the art packs: every part, kind, creature, culture,
 * weather, body and portrait side by side, written as PNGs.
 *
 *   npm run contact                       # into ./contact
 *   npm run contact -- --out dir --scale 3
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadRegistry } from '../tools/packs.js';
import { artKit } from '../engine/art/kit.js';
import { contactSheets } from '../engine/art/contact.js';
import { encodePng } from '../tools/png.js';

const arg = (name: string, d: string) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] ?? d : d; };
const out = resolve(arg('--out', join(process.cwd(), 'contact')));
const scale = Math.max(1, Number(arg('--scale', '2')) | 0);
mkdirSync(out, { recursive: true });
const reg = loadRegistry();
for (const s of contactSheets(reg, artKit(reg))) {
  writeFileSync(join(out, s.name + '.png'), encodePng(s.w, s.h, s.d, scale));
  writeFileSync(join(out, s.name + '.txt'), s.labels.join('\n') + '\n');
  console.log(s.name + ': ' + s.labels.length + ' tiles');
}
console.log('Written to ' + out);
