/**
 * The intent model behind the advisor (stage 4): trained from the paraphrase
 * packs, ranks only the grammar's verbs, and the advisor turns its guesses
 * into real commands for what is here.
 */
import { describe, expect, it } from 'vitest';
import { coreRegistry, newGame } from './lib/helpers.js';
import { readPackDir } from '../tools/packs.js';
import { registryFrom, type PackFile } from '../engine/packs.js';
import { createParser } from '../engine/grammar.js';
import { intentModel, classify, type ParaphraseDef } from '../engine/intent.js';
import { modelPicks } from '../engine/advisor.js';

const reg = coreRegistry();
const parser = createParser(reg, reg.latest);
const model = intentModel(reg, parser.verbs, parser.filler);
const fillSlots = (p: string) => p.replace('{thing}', 'stone').replace('{creature}', 'wolf').replace('{ware}', 'spear').replace('{dir}', 'north').replace('{person}', 'the guard').replace('{topic}', 'the river');

describe('the intent model', () => {
  it('has paraphrases for every command a player can type, and only for real commands', () => {
    const verbs = new Set(parser.verbs.map((v) => v.id));
    const by = new Map<string, number>();
    for (const P of reg.all<ParaphraseDef>('paraphrases')) {
      expect(verbs.has(P.verb), P.id + ' names a verb').toBe(true);
      by.set(P.verb, (by.get(P.verb) ?? 0) + P.phrases.length);
    }
    for (const v of parser.verbs) if (!v.meta) expect(by.get(v.id) ?? 0, v.id + ' needs paraphrases (packs/paraphrases)').toBeGreaterThanOrEqual(4);
  });
  it('ranks only the verbs of the grammar it was built for', () => {
    expect(new Set(model.verbs)).toEqual(new Set(parser.verbs.filter((v) => !v.meta).map((v) => v.id)));
    const v3 = createParser(reg, 3);
    const m3 = intentModel(reg, v3.verbs, v3.filler);
    expect(m3.verbs).not.toContain('news');
  });
  it('reads everyday wording', () => {
    const cases: [string, string][] = [
      ["i'm thirsty", 'drink'], ['grab that rock', 'take'], ['any gossip', 'news'], ['who rules here', 'laws'],
      ['how am i doing', 'status'], ['put the fire out', 'douse'], ['let us head north', 'go'], ['set up camp', 'sleep'],
      ['what time is it', 'time'], ['show me the map', 'map'], ['where can i find water', 'locate'], ['run away', 'flee'],
    ];
    for (const [s, verb] of cases) expect(classify(model, s, parser.filler)[0]?.verb, s).toBe(verb);
  });
  it('says nothing about words it has never seen', () => {
    expect(classify(model, 'xyzzy plugh', parser.filler)).toEqual([]);
  });
  it('generalises: trained without a fifth of the paraphrases, it still reads most of them', () => {
    const files = readPackDir().map((p) => (p.file.kind === 'paraphrases'
      ? { ...p, file: { ...p.file, entries: (p.file.entries as ParaphraseDef[]).map((e) => ({ ...e, phrases: e.phrases.filter((_, i) => i % 5 !== 2) })) } as PackFile }
      : p));
    const held = reg.all<ParaphraseDef>('paraphrases').flatMap((e) => e.phrases.filter((_, i) => i % 5 === 2).map((ph) => [fillSlots(ph), e.verb] as const));
    const r2 = registryFrom(files);
    const m = intentModel(r2, createParser(r2, r2.latest).verbs, parser.filler);
    let top1 = 0, top3 = 0;
    for (const [s, verb] of held) {
      const g = classify(m, s, parser.filler).map((x) => x.verb);
      if (g[0] === verb) top1++;
      if (g.slice(0, 3).includes(verb)) top3++;
    }
    expect(held.length).toBeGreaterThan(80);
    expect(top1 / held.length, 'top 1').toBeGreaterThan(0.4);
    expect(top3 / held.length, 'top 3').toBeGreaterThan(0.55);
  });
  it('is the same every time', () => {
    const again = intentModel(coreRegistry(), parser.verbs, parser.filler);
    for (const s of ['grab that rock', 'whats going on', 'hit the wolf']) expect(classify(again, s, parser.filler)).toEqual(classify(model, s, parser.filler));
  });
  it('learns a new pack’s verb from its paraphrases, with no other step', () => {
    const extra = { source: 'packs-test/psi.json', file: { pack: 'psi-test', kind: 'verbs', since: 5, description: 't', entries: [{ id: 'probe', words: ['probe'], args: 'text', help: 'probe' }] } as PackFile };
    const para = { source: 'packs-test/psi-p.json', file: { pack: 'psi-test', kind: 'paraphrases', since: 5, description: 't', entries: [{ id: 'probe', verb: 'probe', phrases: ['read their mind', 'peer into their thoughts', 'sense what they think', 'touch their mind'] }] } as PackFile };
    const r2 = registryFrom([...readPackDir(), extra, para]);
    const p5 = createParser(r2, 5);
    const m = intentModel(r2, p5.verbs, p5.filler);
    expect(classify(m, 'read his mind', p5.filler)[0]?.verb).toBe('probe');
    // and a game of version 4 never hears of it
    expect(intentModel(r2, createParser(r2, 4).verbs, p5.filler).verbs).not.toContain('probe');
  });
});

describe('the advisor reads looser wording in version 4', () => {
  it('offers real commands for what is here, each of which parses back to its verb', () => {
    const { game } = newGame('allquery-1');
    game.command('look'); game.command('n');
    const picks = modelPicks(game.ctx, 'could you pick up the flint');
    expect(picks[0]).toBe('take the flint');
    for (const s of ["i'm thirsty", 'how am i doing', 'whats going on', 'nab the stone', 'lets head north']) {
      for (const cmd of modelPicks(game.ctx, s)) {
        const p = game.parser.parseOne(cmd);
        expect(p && !('error' in p), cmd).toBe(true);
      }
    }
    const lines = game.command("i'm thirsty").lines;
    expect(lines.find((l) => l.t === 'suggest')?.opts).toContain('drink');
  });
  it('offers nothing that needs someone who is not here', () => {
    const { game } = newGame('allquery-1');
    game.command('look');
    expect(game.ctx.actorHere()).toBeNull();
    expect(modelPicks(game.ctx, 'any jobs going')).not.toContain('quests');
  });
  it('leaves version 3 games as they were', () => {
    const { game } = newGame('allquery-1', { fixedVersion: 3 });
    game.command('look');
    const lines = game.command('how am i doing').lines;
    expect(lines.find((l) => l.t === 'suggest')?.opts ?? []).not.toContain('status');
  });
});
