/**
 * The content wiki: a page for every kind of pack entry (races, origins, roles, kinds of thing, creatures, spells,
 * laws, ...), made from the packs and their schemas and nothing else, so it always says what the game has.
 *
 *   npm run wiki                 # writes wiki/*.md (checked in; GitHub shows them as pages)
 *   npm run wiki -- --check      # exit 1 if wiki/ is out of date (tests/wiki.test.ts does the same)
 *   npm run wiki -- --html DIR   # the same pages as a small static site (the build puts it in dist/web/wiki)
 *
 * Never edit wiki/ by hand. What the wiki leaves out, on purpose:
 * - the secret layer: entries and tags marked `secret: true` are left out, and so is anything a world draws from
 *   the server's key (where caches, traps and artifacts lie, a character's past). The wiki lists what exists, never
 *   where it is in a world.
 * - moderation word lists (`EXCLUDED`), and art data that only a picture can show (`SUMMARY_ONLY`: ids only).
 * Node-only (reads files); the engine never imports it.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { readPackDir, ROOT, type LoadedPack } from './packs.js';

/** Kinds that never appear in the wiki. */
export const EXCLUDED = new Set(['moderation']);
/** Kinds listed by id only: their entries are pixel rows and colours, which a list can't show. */
export const SUMMARY_ONLY = new Set(['parts', 'palettes']);

/** Where each kind goes on the front page. A kind not named here goes under "Everything else". */
const SECTIONS: [string, string[]][] = [
  ['Characters', ['origins', 'races', 'looks', 'roles', 'stats', 'skills', 'abilities', 'traits', 'backstories', 'vows', 'milestones', 'deaths', 'paces', 'rhythms', 'titles', 'virtues']],
  ['Things and making', ['kinds', 'materials', 'states', 'tags', 'actions', 'recipes', 'reagents', 'brews', 'brewstyles', 'brewsides', 'conversions', 'augments', 'structures', 'goods', 'producers', 'crops', 'soils', 'artworks', 'artifacts']],
  ['Creatures and the land', ['creatures', 'natures', 'foodweb', 'biomes', 'genres', 'townscapes', 'forces', 'sites', 'dungeons', 'setpieces', 'hazards', 'traps', 'weather', 'seasons', 'disasters', 'forage', 'gather', 'diseases', 'damage', 'counters', 'tactics']],
  ['People and society', ['people', 'actors', 'jobs', 'needs', 'schedules', 'temperaments', 'values', 'cultures', 'governments', 'charters', 'armies', 'laws', 'factions', 'deeds', 'rumours', 'travellers', 'shops', 'outfits', 'provisions', 'dealers', 'bounties', 'honours', 'trades', 'petitions', 'names']],
  ['Powers', ['sources', 'spells', 'hacks', 'domains', 'portals', 'curses', 'suppressions', 'bindings', 'latent']],
  ['Travel, trade and war', ['transports', 'holds', 'freight', 'hulls', 'raiders', 'regionals']],
  ['Story and lore', ['history', 'events', 'legends', 'myths', 'mysteries', 'songforms', 'artforms', 'drifts', 'seers', 'omens']],
  ['Words and play', ['verbs', 'directions', 'filler', 'paraphrases', 'paraphrase-slots', 'phrases', 'text', 'guide']],
  ['Art', ['parts', 'palettes']],
];

/** Field names that name another kind of entry, beyond the obvious (a field named for a kind, or its singular). */
const FIELD_KINDS: Record<string, string[]> = {
  yields: ['kinds'], thing: ['kinds'], things: ['kinds'], kind: ['kinds'], ware: ['kinds'], wares: ['kinds'],
  stock: ['kinds'], makes: ['kinds', 'goods'], gives: ['kinds'], drops: ['kinds'], fixtures: ['kinds'],
  output: ['kinds', 'goods'], inputs: ['kinds', 'goods', 'materials'], input: ['kinds', 'goods', 'materials'],
  resist: ['damage'], weak: ['damage'], adds: ['tags'], removes: ['tags'], requires: ['tags'], needs: ['tags', 'goods', 'needs'],
  verb: ['verbs'], role: ['roles'], origin: ['origins'], race: ['races'], genre: ['genres'], biome: ['biomes'],
  power: ['sources'], means: ['sources'], creature: ['creatures'], prey: ['creatures'], predator: ['creatures'],
  government: ['governments'], culture: ['cultures'], disease: ['diseases'], skill: ['skills'], stat: ['stats'],
  ability: ['abilities'], material: ['materials'], state: ['states'], deed: ['deeds'], good: ['goods'], hull: ['hulls'],
  foes: ['creatures'], guardians: ['creatures'], loot: ['kinds'], key: ['kinds'], door: ['kinds'], hoard: ['kinds'], crate: ['kinds'],
};

/** A piece of text in a line, maybe a link to another page (`races#human`) or a word in bold or code. */
export interface Span { t: string; href?: string; b?: boolean; code?: boolean }
export interface Item { line: Span[]; sub?: Item[] }
export type Block =
  | { h: 1 | 2 | 3; id?: string; line: Span[] }
  | { p: Span[] }
  | { ul: Item[] }
  | { table: string[]; rows: Span[][][] };
export interface Page { slug: string; title: string; blocks: Block[] }

interface Entry { kind: string; id: string; since: number; pack: string; source: string; data: Record<string, unknown> }

const GENERIC = /^Open schema/;
const txt = (t: string): Span => ({ t });

function schemaOf(kind: string): { title?: string; description?: string; fields: Record<string, { type?: string; description?: string }> } {
  const p = join(ROOT, 'schemas', kind + '.schema.json');
  try {
    statSync(p);
  } catch {
    return { fields: {} };
  }
  const s = JSON.parse(readFileSync(p, 'utf8')) as Record<string, any>;
  const props = s.properties?.entries?.items?.properties ?? {};
  const fields: Record<string, { type?: string; description?: string }> = {};
  for (const [k, v] of Object.entries(props as Record<string, any>)) {
    const t = v.type === 'array' ? (v.items?.type ? 'list of ' + v.items.type + 's' : 'list') : v.type;
    fields[k] = { type: typeof t === 'string' ? t : undefined, description: v.description };
  }
  return { title: s.title, description: GENERIC.test(s.description ?? '') ? undefined : s.description, fields };
}

/** Everything the wiki is made from: the pack files, less what it leaves out. */
export function collect(files: LoadedPack[] = readPackDir()) {
  const byKind = new Map<string, Entry[]>();
  const packs = new Map<string, { source: string; pack: string; since: number; description: string; n: number }[]>();
  const secretTags = new Set<string>();
  for (const f of files) if (f.file.kind === 'tags') for (const e of f.file.entries as Record<string, unknown>[]) if (e.secret === true) secretTags.add(String(e.id));
  for (const f of [...files].sort((a, b) => a.source.localeCompare(b.source))) {
    const kind = f.file.kind;
    if (EXCLUDED.has(kind)) continue;
    const list = byKind.get(kind) ?? [];
    let n = 0;
    for (const raw of f.file.entries as Record<string, unknown>[]) {
      if (raw.secret === true) continue;
      const data: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(raw)) {
        if (k === 'secret') continue;
        data[k] = k === 'tags' && Array.isArray(v) ? v.filter((t) => !secretTags.has(String(t))) : v;
      }
      list.push({ kind, id: String(raw.id), since: typeof raw.since === 'number' ? raw.since : f.file.since, pack: f.file.pack, source: f.source, data });
      n++;
    }
    byKind.set(kind, list);
    const ps = packs.get(kind) ?? [];
    ps.push({ source: f.source, pack: f.file.pack, since: f.file.since, description: f.file.description ?? '', n });
    packs.set(kind, ps);
  }
  for (const list of byKind.values()) list.sort((a, b) => a.id.localeCompare(b.id));
  return { byKind, packs };
}

const slugOf = (kind: string) => kind;
const anchor = (id: string) => id.replace(/[^a-z0-9_-]/gi, '-').toLowerCase();

/** Every page of the wiki, front page first. */
export function buildWiki(files?: LoadedPack[]): Page[] {
  const { byKind, packs } = collect(files);
  const kinds = [...byKind.keys()].sort();
  const ids = new Map<string, Set<string>>();
  for (const [k, list] of byKind) ids.set(k, new Set(list.map((e) => e.id)));
  const anchors = new Map<string, Set<string>>();
  for (const [k, list] of byKind) anchors.set(k, new Set(list.map((e) => anchor(e.id))));
  const titleOf = (k: string) => schemaOf(k).title ?? k;

  const kindsFor = (field: string): string[] => {
    const out = new Set<string>(FIELD_KINDS[field] ?? []);
    for (const c of [field, field + 's', field.replace(/y$/, 'ies'), field.replace(/s$/, '')]) if (ids.has(c)) out.add(c);
    return [...out];
  };
  const refs = new Map<string, Map<string, Set<string>>>(); // kind -> id -> "kind#id" of entries that name it
  const linkFor = (field: string, value: string, from: Entry): string | undefined => {
    for (const k of kindsFor(field)) {
      if (ids.get(k)?.has(value) && !(k === from.kind && value === from.id)) {
        const m = refs.get(k) ?? new Map<string, Set<string>>();
        const s = m.get(value) ?? new Set<string>();
        s.add(from.kind + '#' + from.id);
        m.set(value, s);
        refs.set(k, m);
        return slugOf(k) + '#' + anchor(value);
      }
    }
    return undefined;
  };

  const scalar = (v: unknown): v is string | number | boolean | null => v === null || ['string', 'number', 'boolean'].includes(typeof v);
  const valueSpans = (field: string, v: unknown, from: Entry): Span[] => {
    if (typeof v === 'string') {
      const href = linkFor(field, v, from);
      return [href ? { t: v, href } : txt(v)];
    }
    if (scalar(v)) return [txt(String(v))];
    if (Array.isArray(v) && v.every(scalar)) {
      const out: Span[] = [];
      v.forEach((x, i) => { if (i) out.push(txt(', ')); out.push(...valueSpans(field, x, from)); });
      return out.length ? out : [txt('none')];
    }
    if (v && typeof v === 'object' && !Array.isArray(v) && Object.values(v).every((x) => typeof x !== 'string' && scalar(x))) {
      const out: Span[] = [];
      const es = Object.entries(v);
      es.forEach(([k, x], i) => {
        if (i) out.push(txt(', '));
        const href = linkFor(field, k, from);
        out.push(href ? { t: k, href } : txt(k), txt(' ' + String(x)));
      });
      return out.length ? out : [txt('none')];
    }
    return [{ t: JSON.stringify(v), code: true }];
  };
  const small = (o: Record<string, unknown>) => Object.keys(o).length <= 4 && Object.values(o).every((x) => scalar(x) || (Array.isArray(x) && x.every(scalar)));
  const smallLine = (field: string, o: Record<string, unknown>, from: Entry): Span[] => {
    const out: Span[] = [];
    Object.entries(o).forEach(([k, x], i) => {
      if (i) out.push(txt('; '));
      out.push({ t: k, b: true }, txt(': '), ...valueSpans(field in FIELD_KINDS || ids.has(field) ? field : k, x, from));
    });
    return out;
  };
  const fieldItems = (data: Record<string, unknown>, from: Entry, depth: number): Item[] => {
    const items: Item[] = [];
    for (const [k, v] of Object.entries(data)) {
      if (depth === 0 && (k === 'id' || k === 'since' || k === 'deprecated')) continue;
      const head: Span[] = [{ t: k, b: true }, txt(': ')];
      const nested = (v && typeof v === 'object' && !Array.isArray(v) && !Object.values(v).every((x) => typeof x !== 'string' && scalar(x)))
        || (Array.isArray(v) && !v.every(scalar));
      if (nested && depth < 3) {
        const sub: Item[] = Array.isArray(v)
          ? v.map((x, i) => (x && typeof x === 'object' && !Array.isArray(x)
            ? (small(x as Record<string, unknown>)
              ? { line: smallLine(k, x as Record<string, unknown>, from) }
              : { line: [txt(String(i + 1))], sub: fieldItems(x as Record<string, unknown>, from, depth + 1) })
            : { line: [txt(String(i + 1) + ': '), ...valueSpans(k, x, from)] }))
          : fieldItems(v as Record<string, unknown>, from, depth + 1);
        items.push({ line: [{ t: k, b: true }], sub });
      } else items.push({ line: [...head, ...valueSpans(k, v, from)] });
    }
    return items;
  };

  // kind pages (built first, so the references are known before any "Named by" lines are written)
  const pages = new Map<string, Page>();
  const entryBlocks = new Map<string, Map<string, Block[]>>();
  for (const k of kinds) {
    const list = byKind.get(k)!;
    const sc = schemaOf(k);
    const blocks: Block[] = [{ h: 1, line: [txt(titleOf(k))] }];
    blocks.push({ p: [txt('Kind '), { t: k, code: true }, txt(`: ${list.length} ${list.length === 1 ? 'entry' : 'entries'}. `), { t: 'All kinds', href: 'README' }, txt('.')] });
    if (sc.description) blocks.push({ p: [txt(sc.description)] });
    blocks.push({ h: 2, line: [txt('Packs')] });
    blocks.push({ table: ['File', 'Since', 'Entries', 'What it adds'], rows: packs.get(k)!.map((p) => [[{ t: p.source, code: true }], [txt('v' + p.since)], [txt(String(p.n))], [txt(p.description)]]) });
    const fields = Object.entries(sc.fields).filter(([f, d]) => !['id', 'since', 'deprecated'].includes(f) && (d.description || d.type));
    if (fields.length) {
      blocks.push({ h: 2, line: [txt('Fields')] });
      blocks.push({ table: ['Field', 'Type', 'Meaning'], rows: fields.map(([f, d]) => [[{ t: f, code: true }], [txt(d.type ?? '')], [txt(d.description ?? '')]]) });
    }
    blocks.push({ h: 2, line: [txt('Entries')] });
    blocks.push({
      table: ['Id', 'Name', 'Since'],
      rows: list.map((e) => {
        const name = typeof e.data.word === 'string' ? e.data.word : typeof e.data.name === 'string' ? e.data.name : typeof e.data.title === 'string' ? e.data.title : '';
        return [[SUMMARY_ONLY.has(k) ? { t: e.id, code: true } : { t: e.id, href: slugOf(k) + '#' + anchor(e.id) }], [txt(name)], [txt('v' + e.since + (typeof e.data.deprecated === 'number' ? ', retired at v' + e.data.deprecated : ''))]];
      }),
    });
    const per = new Map<string, Block[]>();
    if (!SUMMARY_ONLY.has(k)) for (const e of list) {
      const meta: Span[] = [txt('Since v' + e.since)];
      if (typeof e.data.deprecated === 'number') meta.push(txt(', no longer drawn from v' + e.data.deprecated));
      meta.push(txt('. Pack '), { t: e.pack, b: true }, txt(' ('), { t: e.source, code: true }, txt(').'));
      per.set(e.id, [{ h: 3, id: anchor(e.id), line: [txt(e.id)] }, { p: meta }, { ul: fieldItems(e.data, e, 0) }]);
    }
    entryBlocks.set(k, per);
    pages.set(k, { slug: slugOf(k), title: titleOf(k), blocks });
  }
  for (const k of kinds) {
    const per = entryBlocks.get(k)!;
    const page = pages.get(k)!;
    for (const [id, bl] of per) {
      const by = refs.get(k)?.get(id);
      if (by?.size) {
        const spans: Span[] = [{ t: 'Named by', b: true }, txt(': ')];
        [...by].sort().forEach((r, i) => {
          const [rk, rid] = r.split('#') as [string, string];
          if (i) spans.push(txt(', '));
          spans.push({ t: rid + ' (' + rk + ')', href: slugOf(rk) + '#' + anchor(rid) });
        });
        bl.push({ p: spans });
      }
      page.blocks.push(...bl);
    }
  }

  // the front page
  const total = kinds.reduce((n, k) => n + byKind.get(k)!.length, 0);
  const front: Block[] = [
    { h: 1, line: [txt('Allquery content wiki')] },
    { p: [txt(`Everything the game is made of: ${total} entries in ${kinds.length} kinds, made from the packs (`), { t: 'packs/', code: true }, txt(') and their schemas. A page for each kind lists every entry with all its fields, links to the entries it names, and the entries that name it.')] },
    { p: [txt('This wiki is written by '), { t: 'npm run wiki', code: true }, txt(' and checked by the tests, so it always matches the code. Never edit it by hand: change a pack, then run the command.')] },
    { p: [txt('What it leaves out on purpose: the secret layer (where caches, traps and lost artifacts lie in a world, a character\'s past, anything marked secret), which is drawn from the server\'s key and spoils play if known; and moderation word lists. Art parts and palettes are listed by id; '), { t: 'npm run contact', code: true }, txt(' draws them.')] },
  ];
  const placed = new Set<string>();
  const sections = SECTIONS.map(([name, ks]) => [name, ks.filter((x) => byKind.has(x))] as [string, string[]]);
  for (const [, ks] of sections) for (const x of ks) placed.add(x);
  const rest = kinds.filter((x) => !placed.has(x));
  if (rest.length) sections.push(['Everything else', rest]);
  for (const [name, ks] of sections) {
    if (!ks.length) continue;
    front.push({ h: 2, line: [txt(name)] });
    front.push({
      table: ['Kind', 'Entries', 'First pack says'],
      rows: ks.map((x) => [[{ t: titleOf(x), href: slugOf(x) }], [txt(String(byKind.get(x)!.length))], [txt(firstSentence(packs.get(x)![0]!.description))]]),
    });
  }
  return [{ slug: 'README', title: 'Allquery content wiki', blocks: front }, ...kinds.map((k) => pages.get(k)!)];
}

function firstSentence(s: string): string {
  const m = /^(.*?[.!?])(\s|$)/.exec(s);
  return (m ? m[1]! : s).slice(0, 200);
}

// ---------------------------------------------------------------- Markdown

const mdEsc = (s: string) => s.replace(/([\\`*_[\]<>|#])/g, '\\$1').replace(/\n/g, ' ');
function mdSpans(spans: Span[]): string {
  return spans.map((s) => {
    if (s.code) return '`' + s.t.replace(/`/g, "'").replace(/\|/g, '\\|') + '`';
    let t = mdEsc(s.t);
    if (s.b) t = '**' + t + '**';
    if (s.href !== undefined) {
      const [page, frag] = s.href.split('#');
      t = '[' + t + '](' + (page || '') + '.md' + (frag ? '#' + frag : '') + ')';
    }
    return t;
  }).join('');
}
function mdItems(items: Item[], depth: number): string[] {
  const out: string[] = [];
  for (const it of items) {
    out.push('  '.repeat(depth) + '- ' + mdSpans(it.line));
    if (it.sub) out.push(...mdItems(it.sub, depth + 1));
  }
  return out;
}
export function toMarkdown(page: Page): string {
  const out: string[] = ['<!-- Written by npm run wiki from the packs. Do not edit by hand. -->', ''];
  for (const b of page.blocks) {
    if ('h' in b) {
      if (b.id) out.push('<a id="' + b.id + '"></a>', '');
      out.push('#'.repeat(b.h) + ' ' + mdSpans(b.line), '');
    } else if ('p' in b) out.push(mdSpans(b.p), '');
    else if ('ul' in b) out.push(...mdItems(b.ul, 0), '');
    else {
      out.push('| ' + b.table.join(' | ') + ' |', '|' + b.table.map(() => ' --- |').join(''));
      for (const r of b.rows) out.push('| ' + r.map(mdSpans).join(' | ') + ' |');
      out.push('');
    }
  }
  return out.join('\n');
}

// ---------------------------------------------------------------- HTML

const htmlEsc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function htmlSpans(spans: Span[]): string {
  return spans.map((s) => {
    let t = htmlEsc(s.t);
    if (s.code) t = '<code>' + t + '</code>';
    if (s.b) t = '<strong>' + t + '</strong>';
    if (s.href !== undefined) {
      const [page, frag] = s.href.split('#');
      t = '<a href="' + htmlEsc((page === 'README' ? 'index' : page || 'index') + '.html' + (frag ? '#' + frag : '')) + '">' + t + '</a>';
    }
    return t;
  }).join('');
}
function htmlItems(items: Item[]): string {
  return '<ul>' + items.map((it) => '<li>' + htmlSpans(it.line) + (it.sub ? htmlItems(it.sub) : '') + '</li>').join('') + '</ul>';
}
const CSS = `body{font:16px/1.5 system-ui,sans-serif;max-width:60rem;margin:0 auto;padding:1rem;color:#1d1d1f;background:#fff}
a{color:#2457a6}code{font-size:.9em;background:#f0f0f2;padding:0 .25em;border-radius:3px}
table{border-collapse:collapse;margin:.5rem 0 1rem;width:100%}th,td{border:1px solid #ccc;padding:.25rem .5rem;text-align:left;vertical-align:top}
h3{margin-top:2rem;border-top:1px solid #ddd;padding-top:1rem}nav{margin-bottom:1rem}
@media (prefers-color-scheme:dark){body{color:#e8e8ea;background:#141416}a{color:#8ab4ff}code{background:#2a2a2e}th,td{border-color:#444}h3{border-color:#333}}`;
export function toHtml(page: Page): string {
  const body = page.blocks.map((b) => {
    if ('h' in b) return '<h' + b.h + (b.id ? ' id="' + b.id + '"' : '') + '>' + htmlSpans(b.line) + '</h' + b.h + '>';
    if ('p' in b) return '<p>' + htmlSpans(b.p) + '</p>';
    if ('ul' in b) return htmlItems(b.ul);
    return '<table><thead><tr>' + b.table.map((h) => '<th>' + htmlEsc(h) + '</th>').join('') + '</tr></thead><tbody>'
      + b.rows.map((r) => '<tr>' + r.map((c) => '<td>' + htmlSpans(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
  }).join('\n');
  const nav = page.slug === 'README' ? '' : '<nav><a href="index.html">All kinds</a></nav>';
  return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
    + '<title>' + htmlEsc(page.slug === 'README' ? page.title : page.title + ' - Allquery wiki') + '</title><style>' + CSS + '</style></head><body>' + nav + '\n' + body + '\n</body></html>\n';
}

/** File name and contents of every page, as Markdown (`md`) or HTML. */
export function wikiFiles(format: 'md' | 'html', files?: LoadedPack[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const p of buildWiki(files)) {
    if (format === 'md') out.set(p.slug + '.md', toMarkdown(p));
    else out.set((p.slug === 'README' ? 'index' : p.slug) + '.html', toHtml(p));
  }
  return out;
}

/** Names of files in `dir` that differ from what the wiki would write, or are missing, or shouldn't be there. */
export function staleFiles(dir: string, files?: LoadedPack[]): string[] {
  const want = wikiFiles('md', files);
  const have = new Set<string>();
  try {
    for (const n of readdirSync(dir)) if (n.endsWith('.md')) have.add(n);
  } catch { /* no wiki yet */ }
  const bad: string[] = [];
  for (const [n, body] of want) {
    let cur: string | null = null;
    try { cur = readFileSync(join(dir, n), 'utf8').replace(/\r\n/g, '\n'); } catch { /* missing */ }
    if (cur !== body) bad.push(n);
  }
  for (const n of have) if (!want.has(n)) bad.push(n);
  return bad.sort();
}
