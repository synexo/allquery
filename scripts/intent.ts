/**
 * The intent model behind the advisor, for designers: what it makes of a
 * sentence, and how well it reads paraphrases it was not trained on.
 *
 *   npm run intent -- "grab that rock"      # the verbs it would offer, best first
 *   npm run intent -- --check               # five-fold check over packs/paraphrases
 */
import { loadRegistry, readPackDir } from '../tools/packs.js';
import { registryFrom, type PackFile } from '../engine/packs.js';
import { createParser } from '../engine/grammar.js';
import { currentVersion } from '../engine/game.js';
import { intentModel, classify, type ParaphraseDef } from '../engine/intent.js';

const reg = loadRegistry();
const v = currentVersion(reg);
const parser = createParser(reg, v);
const args = process.argv.slice(2);
if (args[0] === '--check') {
  const fill = (p: string) => p.replace(/\{thing\}/g, 'stone').replace(/\{creature\}/g, 'wolf').replace(/\{ware\}/g, 'spear').replace(/\{dir\}/g, 'north').replace(/\{person\}/g, 'the guard').replace(/\{topic\}/g, 'the river');
  let n = 0, top1 = 0, top3 = 0;
  const missed = new Map<string, number>();
  for (let k = 0; k < 5; k++) {
    const files = readPackDir().map((p) => (p.file.kind === 'paraphrases' ? { ...p, file: { ...p.file, entries: (p.file.entries as ParaphraseDef[]).map((e) => ({ ...e, phrases: e.phrases.filter((_, i) => i % 5 !== k) })) } as PackFile } : p));
    const r2 = registryFrom(files);
    const m = intentModel(r2, createParser(r2, v).verbs, parser.filler);
    for (const e of reg.all<ParaphraseDef>('paraphrases')) e.phrases.forEach((ph, i) => {
      if (i % 5 !== k) return;
      const g = classify(m, fill(ph), parser.filler).map((x) => x.verb);
      n++;
      if (g[0] === e.verb) top1++; else missed.set(e.verb, (missed.get(e.verb) ?? 0) + 1);
      if (g.slice(0, 3).includes(e.verb)) top3++;
    });
  }
  console.log(`Read ${n} paraphrases it was not trained on: ${Math.round((top1 / n) * 100)}% first guess right, ${Math.round((top3 / n) * 100)}% in the first three.`);
  console.log('Most missed (add paraphrases for these): ' + [...missed].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, c]) => k + ' ' + c).join(', '));
} else {
  const m = intentModel(reg, parser.verbs, parser.filler);
  const text = args.join(' ');
  console.log(`Generator ${v}: trained on ${m.phrases} phrases.`);
  const g = classify(m, text, parser.filler).slice(0, 5);
  console.log(g.length ? g.map((x) => x.verb + ' ' + x.p.toFixed(2)).join('\n') : 'No word of that was ever seen; the advisor would offer nothing.');
}
