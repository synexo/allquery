/** Every pack validates against its open schema, references resolve, and packs only add. */
import { describe, expect, it } from 'vitest';
import Ajv from 'ajv';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { readPackDir, ROOT } from '../tools/packs.js';
import { checkLock, readLock } from '../tools/lock.js';
import { registryFrom, PackError, currentVersion, type Registry, type KindDef, type BiomeDef, type SiteDef, type VerbDef, type EventDef, type SetpieceDef } from '../engine/index.js';
import { combineSystems, handlerFor } from '../engine/systems.js';
import type { GenreDef, ForceDef, ActionDef, HistoryDef, GuideDef, MaterialDef, StateDef, PersonDef } from '../engine/types.js';
import { coreRegistry, coreSystems, trialRegistry, trialSystems, TRIAL_DIR } from './lib/helpers.js';

const ajv = new Ajv({ allErrors: true, strict: false });
const compiled = new Map<string, ReturnType<typeof ajv.compile> | null>();
const schemaFor = (kind: string) => {
  if (!compiled.has(kind)) {
    const p = join(ROOT, 'schemas', kind + '.schema.json');
    compiled.set(kind, existsSync(p) ? ajv.compile(JSON.parse(readFileSync(p, 'utf8'))) : null);
  }
  return compiled.get(kind)!;
};

const allFiles = [...readPackDir(), ...readPackDir(TRIAL_DIR, 'trial')];

describe('schemas', () => {
  it.each(allFiles.map((f) => [f.source, f] as const))('%s matches its schema', (_s, f) => {
    const validate = schemaFor(f.file.kind);
    expect(validate, 'no schema for kind "' + f.file.kind + '": add schemas/' + f.file.kind + '.schema.json').toBeTruthy();
    const ok = validate!(f.file);
    expect(ok, JSON.stringify(validate!.errors, null, 1)).toBe(true);
  });

  it('every pack folder has a schema for its kind and every schema is valid JSON Schema', () => {
    for (const name of readdirSync(join(ROOT, 'schemas'))) expect(() => new Ajv({ strict: false }).compile(JSON.parse(readFileSync(join(ROOT, 'schemas', name), 'utf8')))).not.toThrow();
    const kinds = new Set(readPackDir().map((f) => f.file.kind));
    for (const k of kinds) expect(existsSync(join(ROOT, 'schemas', k + '.schema.json')), 'schemas/' + k + '.schema.json').toBe(true);
  });
});

function checkReferences(reg: Registry, systems: typeof coreSystems) {
  const problems: string[] = [];
  const tags = new Set(reg.all('tags').map((t) => t.id));
  const kinds = new Set(reg.all('kinds').map((k) => k.id));
  const needKind = (k: string, where: string) => { if (!kinds.has(k)) problems.push(where + ' uses kind "' + k + '", which no pack defines'); };
  for (const k of reg.all<KindDef>('kinds')) {
    for (const t of k.tags ?? []) if (!tags.has(t)) problems.push('kind ' + k.id + ' uses undeclared tag "' + t + '"');
    for (const h of k.container?.holds ?? []) needKind(h, 'container ' + k.id);
  }
  for (const b of reg.all<BiomeDef>('biomes')) {
    for (const t of b.tags ?? []) if (!tags.has(t)) problems.push('biome ' + b.id + ' uses undeclared tag "' + t + '"');
    for (const o of b.objects ?? []) needKind(o, 'biome ' + b.id);
  }
  for (const s of reg.all<SiteDef>('sites')) {
    for (const f of s.fixtures ?? []) needKind(f, 'site ' + s.id);
    for (const e of s.extras ?? []) needKind(e.kind, 'site ' + s.id);
  }
  for (const s of reg.all<SetpieceDef>('setpieces')) {
    for (const f of s.fixtures ?? []) needKind(f, 'set piece ' + s.id);
    for (const sl of s.slots ?? []) for (const k of sl.kinds) needKind(k, 'set piece ' + s.id);
  }
  const combined = combineSystems(systems);
  const { effects } = combined;
  for (const v of reg.all<VerbDef>('verbs')) if (!v.meta && !handlerFor(combined, systems, v.id, reg)) problems.push('verb ' + v.id + ' has no system action or action rule (add one in systems/ or packs/actions)');
  // version 2 kinds of pack
  const needTag = (t: string, where: string) => { if (!tags.has(t)) problems.push(where + ' uses undeclared tag "' + t + '"'); };
  const needPerson = (id: string, where: string) => { if (!reg.get('people', id)) problems.push(where + ' names person "' + id + '", which packs/people does not define'); };
  const needNames = (id: string, where: string) => { if (!reg.get('names', id)) problems.push(where + ' uses name grammar "' + id + '", which no pack defines'); };
  const verbs = new Set(reg.all<VerbDef>('verbs').map((v) => v.id));
  for (const g of reg.all<GenreDef>('genres')) {
    const w = 'genre ' + g.id;
    g.settlement.buildings.forEach((k) => needKind(k, w));
    g.settlement.trades.forEach((t) => needKind(t.kind, w));
    (g.finds ?? []).forEach((f) => needKind(f.kind, w));
    [g.settlement.elder, ...g.settlement.residents, ...g.people].forEach((p) => needPerson(p, w));
    needNames(g.settlement.names, w);
    for (const c of ['currency', 'healer', 'threat', 'ruler', 'faith']) if (!g.costumes[c]) problems.push(w + ' has no costume for ' + c + ' (dialogue reads it)');
  }
  for (const f of reg.all<ForceDef>('forces')) {
    f.genres.forEach((g) => { if (!reg.get('genres', g)) problems.push('force ' + f.id + ' names unknown genre ' + g); });
    (f.kinds ?? []).forEach((k) => needKind(k, 'force ' + f.id));
  }
  for (const a of reg.all<ActionDef>('actions')) {
    const w = 'action ' + a.id;
    if (!verbs.has(a.verb)) problems.push(w + ' is for verb "' + a.verb + '", which no grammar pack defines');
    [...a.needs, ...(a.not ?? []), ...(a.tool ?? []), ...(a.place ?? [])].forEach((t) => needTag(t, w));
    if (a.effect.becomes) needKind(a.effect.becomes, w);
    (a.effect.yields ?? []).forEach((k) => needKind(k, w));
    if (a.effect.state && !reg.get('states', a.effect.state)) problems.push(w + ' sets unknown state ' + a.effect.state);
  }
  for (const m of reg.all<MaterialDef>('materials')) { needTag(m.id, 'material ' + m.id); (m.implies ?? []).forEach((t) => needTag(t, 'material ' + m.id)); }
  for (const st of reg.all<StateDef>('states')) [...(st.adds ?? []), ...(st.removes ?? [])].forEach((t) => needTag(t, 'state ' + st.id));
  for (const h of reg.all<HistoryDef>('history')) { if (!reg.get('genres', h.genre)) problems.push('history ' + h.id + ' names unknown genre ' + h.genre); needNames(h.names, 'history ' + h.id); }
  for (const g of reg.all<GuideDef>('guide')) g.verbs.forEach((v) => { if (!verbs.has(v)) problems.push('guide step ' + g.id + ' waits for unknown verb ' + v); });
  void ({} as PersonDef);
  for (const e of reg.all<EventDef>('events')) for (const eff of e.effects) {
    if (!effects.has(eff.type)) problems.push('event ' + e.id + ' uses effect "' + eff.type + '", which no system handles');
    if (eff.type === 'spawn') needKind(String(eff.kind), 'event ' + e.id);
    if (eff.type === 'awaken' && !reg.get('latent', String(eff.latent))) problems.push('event ' + e.id + ' wakes unknown latent ' + eff.latent);
  }
  // origins and roles lean skills: every skill they name must exist (a missing one crashed train)
  for (const k of ['origins', 'roles']) for (const b of reg.all<{ skills?: Record<string, number> } & { id: string }>(k)) {
    for (const sk of Object.keys(b.skills ?? {})) if (!reg.get('skills', sk)) problems.push(k.slice(0, -1) + ' ' + b.id + ' leans skill "' + sk + '", which no pack defines');
  }
  return problems;
}

describe('references', () => {
  it('core packs only refer to things that exist', () => expect(checkReferences(coreRegistry(), coreSystems)).toEqual([]));
  it('the trial pack only refers to things that exist', () => expect(checkReferences(trialRegistry(), trialSystems)).toEqual([]));
});

describe('packs only add', () => {
  it('packs.lock.json matches: nothing locked was changed or removed', () => {
    expect(checkLock(coreRegistry(), readLock())).toEqual([]);
  });
  it('a pack that redefines an id is refused', () => {
    const files = readPackDir();
    const dup = { source: 'x/dup.json', file: { pack: 'x', kind: 'kinds', since: 2, entries: [{ id: 'stone', adjectives: [], portable: true, examine: [] }] } };
    expect(() => registryFrom([...files, dup])).toThrow(/Packs only add/);
  });
  it('a pack that needs a missing pack is refused', () => {
    const f = { source: 'y/a.json', file: { pack: 'y', kind: 'tags', since: 2, requires: ['nope'], entries: [{ id: 'yy' }] } };
    expect(() => registryFrom([...readPackDir(), f])).toThrow(PackError);
  });
  it('dependencies load first, whatever the file names', () => {
    const a = { source: 'a/a.json', file: { pack: 'aaa', kind: 'tags', since: 2, requires: ['zzz'], entries: [{ id: 'a1' }] } };
    const z = { source: 'z/z.json', file: { pack: 'zzz', kind: 'tags', since: 2, entries: [{ id: 'z1' }] } };
    const reg = registryFrom([a, z]);
    expect(reg.all('tags').map((t) => t.id)).toEqual(['z1', 'a1']);
  });
  it('the trial pack lands without reordering anything already there', () => {
    const core = coreRegistry(), trial = trialRegistry();
    for (const k of core.kinds()) expect(trial.all(k).slice(0, core.all(k).length).map((e) => e.id)).toEqual(core.all(k).map((e) => e.id));
  });
});

describe('versions', () => {
  it('CHANGELOG.md has an entry for every generator version', () => {
    const log = readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8');
    // the open version (one above the newest heading) is written up as fragments in changes/ until a test pass releases it
    const cur = currentVersion(coreRegistry()), dir = join(ROOT, 'changes');
    const open = existsSync(dir) && readdirSync(dir).some((f) => f.endsWith('.md') && f !== 'README.md');
    for (let v = 1; v <= cur; v++) {
      if (v === cur && open && !new RegExp('^## Generator v' + v + '\\b', 'm').test(log)) continue;
      expect(log, 'CHANGELOG.md needs "## Generator v' + v + '"').toMatch(new RegExp('^## Generator v' + v + '\\b', 'm'));
    }
  });
});
