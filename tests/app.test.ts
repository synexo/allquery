/**
 * Phone apps (stage 8): the web page installs as an app and native shells wrap the same page. These check the
 * pieces that make that work, so a change to the page doesn't quietly break the apps.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../tools/packs.js';

const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('the page as an app', () => {
  it('has a manifest with a name, a start page, standalone display and an icon', () => {
    const m = JSON.parse(read('clients/web/manifest.webmanifest')) as { name: string; start_url: string; display: string; icons: { src: string }[] };
    expect(m.name).toBe('Allquery');
    expect(m.start_url).toBe('./');
    expect(m.display).toBe('standalone');
    for (const i of m.icons) expect(read(join('clients/web', i.src))).toMatch(/<svg/);
  });

  it('links the manifest, the icon and the app config before the app', () => {
    const html = read('clients/web/index.html');
    expect(html).toMatch(/rel="manifest" href="manifest.webmanifest"/);
    expect(html).toMatch(/viewport-fit=cover/);
    expect(html.indexOf('config.js')).toBeLessThan(html.indexOf('app.js'));
  });

  it('keeps the app shell offline but never caches the world (/api)', () => {
    const sw = read('clients/web/sw.js');
    expect(sw).toMatch(/__BUILD__/);
    expect(sw).toMatch(/\/api\//);
    for (const f of ['index.html', 'app.css', 'app.js', 'config.js']) expect(sw).toContain('./' + f);
  });

  it('wraps the same built page in the native shells', () => {
    const cap = JSON.parse(read('clients/app/capacitor.config.json')) as { webDir: string; appName: string };
    expect(cap.webDir).toBe('../../dist/web');
    expect(cap.appName).toBe('Allquery');
    const pkg = JSON.parse(read('package.json')) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
    // the game itself never depends on the app shell
    expect(Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).some((k) => k.startsWith('@capacitor/'))).toBe(false);
  });
});
