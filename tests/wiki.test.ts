import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { readPackDir, ROOT } from '../tools/packs.js';
import { buildWiki, EXCLUDED, staleFiles, wikiFiles, toMarkdown, type Page, type Span, type Item } from '../tools/wiki.js';

const spansOf = (p: Page): Span[] => {
  const out: Span[] = [];
  const items = (xs: Item[]) => { for (const i of xs) { out.push(...i.line); if (i.sub) items(i.sub); } };
  for (const b of p.blocks) {
    if ('h' in b) out.push(...b.line);
    else if ('p' in b) out.push(...b.p);
    else if ('ul' in b) items(b.ul);
    else for (const r of b.rows) for (const c of r) out.push(...c);
  }
  return out;
};

describe('content wiki', () => {
  const pages = buildWiki();

  it('is up to date with the packs (run npm run wiki after changing a pack)', () => {
    expect(staleFiles(join(ROOT, 'wiki'))).toEqual([]);
  });

  it('has a page for every kind of entry but the excluded ones', () => {
    const kinds = new Set(readPackDir().map((f) => f.file.kind));
    const slugs = new Set(pages.map((p) => p.slug));
    for (const k of kinds) expect(slugs.has(k)).toBe(!EXCLUDED.has(k));
    expect(slugs.has('README')).toBe(true);
  });

  it('every link leads to a page and an entry on it, and no page has two entries with one anchor', () => {
    const anchors = new Map<string, Set<string>>();
    for (const p of pages) {
      const a = new Set<string>();
      for (const b of p.blocks) if ('h' in b && b.id) {
        expect(a.has(b.id), p.slug + '#' + b.id).toBe(false);
        a.add(b.id);
      }
      anchors.set(p.slug, a);
    }
    let links = 0;
    for (const p of pages) for (const s of spansOf(p)) if (s.href !== undefined) {
      const [page, frag] = s.href.split('#') as [string, string | undefined];
      expect(anchors.has(page), p.slug + ' -> ' + s.href).toBe(true);
      if (frag) expect(anchors.get(page)!.has(frag), p.slug + ' -> ' + s.href).toBe(true);
      links++;
    }
    expect(links).toBeGreaterThan(1000);
  });

  it('leaves the secret layer and moderation lists out', () => {
    const files = readPackDir();
    files.push({ source: 'packs/test/secret.json', path: '', file: { pack: 'test', kind: 'tags', since: 1, description: 'test', entries: [{ id: 'zz-hidden-tag', secret: true, description: 'a secret tag' }] } as never });
    files.push({ source: 'packs/test/kinds.json', path: '', file: { pack: 'test', kind: 'kinds', since: 1, description: 'test', entries: [
      { id: 'zz-open-thing', tags: ['small', 'zz-hidden-tag'] },
      { id: 'zz-hidden-thing', secret: true, tags: ['small'] },
    ] } as never });
    const all = [...wikiFiles('md', files).values(), ...wikiFiles('html', files).values()].join('\n');
    expect(all).toContain('zz-open-thing');
    expect(all).not.toContain('zz-hidden-tag');
    expect(all).not.toContain('zz-hidden-thing');
    const mod = files.find((f) => f.file.kind === 'moderation')!.file.entries as Record<string, unknown>[];
    const words = JSON.stringify(mod).match(/"[a-z]{6,}"/g) ?? [];
    expect(words.length).toBeGreaterThan(0);
    for (const p of pages) expect(p.slug).not.toBe('moderation');
  });

  it('writes the same pages as a static site, linked to each other as HTML', () => {
    const html = wikiFiles('html');
    expect(html.has('index.html')).toBe(true);
    for (const p of pages) expect(html.has((p.slug === 'README' ? 'index' : p.slug) + '.html')).toBe(true);
    for (const [n, body] of html) {
      expect(body, n).not.toMatch(/href="[^"]*\.md/);
      expect(body, n).not.toContain('<script');
    }
    expect(toMarkdown(pages[0]!)).toContain('Do not edit by hand');
  });

  it('shows an entry with its fields and links, and who names it', () => {
    const md = wikiFiles('md').get('creatures.md')!;
    expect(md).toContain('<a id="wolf"></a>');
    expect(md).toMatch(/\*\*yields\*\*: \[raw meat\]\(kinds\.md#raw-meat\)/);
    expect(wikiFiles('md').get('kinds.md')!).toMatch(/\*\*Named by\*\*: .*\(creatures\)/);
  });
});
