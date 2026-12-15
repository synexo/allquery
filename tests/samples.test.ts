/** Sample play sessions (tools/samples.ts): the pages the site publishes, and the pictures they draw. */
import { describe, expect, it } from 'vitest';
import { liveliest, buildSamples, SAMPLES, type Turn } from '../tools/samples.js';
import { BOTS } from '../tools/sim.js';
import { loadRegistry } from '../tools/packs.js';
import { renderScene, artKit, PIXEL_W, PIXEL_H, type TurnResult } from '../engine/index.js';

const turn = (n: number, input: string, text = 'Fine.'): Turn => ({ n, input, result: { messages: [{ kind: 'text', style: 'text', text }], queries: [], status: {} as TurnResult['status'] } as TurnResult });

describe('sample sessions', () => {
  it('every sample names a bot that exists and a unique page', () => {
    for (const s of SAMPLES) expect(BOTS[s.bot], s.slug).toBeTruthy();
    expect(new Set(SAMPLES.map((s) => s.slug)).size).toBe(SAMPLES.length);
  });

  it('picks the window with the most different commands, not steps or fumbles', () => {
    const turns = [turn(0, 'look')];
    for (let i = 1; i <= 30; i++) turns.push(turn(i, 'go n'));
    for (let i = 31; i <= 40; i++) turns.push(turn(i, 'take sky', 'You see no sky here.'));
    for (let i = 41; i <= 50; i++) turns.push(turn(i, ['talk', 'work', 'map', 'wares', 'read note'][i % 5]!));
    for (let i = 51; i <= 60; i++) turns.push(turn(i, 'go e'));
    const s = liveliest(turns, 10);
    expect(s).toBeGreaterThanOrEqual(41);
    expect(turns.slice(s, s + 10).filter((t) => t.input !== 'go e' && t.input !== 'go n').length).toBeGreaterThanOrEqual(8);
    expect(liveliest(turns.slice(0, 8), 10)).toBe(1);
  });

  it('every underground biome draws (a dungeon room once crashed the picture)', () => {
    const reg = loadRegistry(), kit = artKit(reg);
    const biomes = reg.all<{ id: string; biome?: string } & import('../engine/packs.js').Entry>('dungeons').map((d) => d.biome).filter((b): b is string => !!b);
    expect(biomes.length).toBeGreaterThan(0);
    for (const biome of [...biomes, 'cave', 'barrow']) {
      const px = renderScene({ z: -1, v: 1, biome, site: null, phase: 'day', objs: [], actor: null, regionSeed: 1, roomSeed: 2, carved: false } as never, kit);
      expect(px.length, biome).toBe(PIXEL_W * PIXEL_H * 4);
    }
  });

  it('the first hour becomes a readable page with words for every picture', async () => {
    const files = await buildSamples({ ref: 'test', only: ['first-hour'] });
    const page = files.get('first-hour.html') as string;
    expect(page).toContain('<meta name="viewport"');
    expect((page.match(/<p class="me" id="t\d+">/g) ?? []).length).toBe(SAMPLES.find((s) => s.slug === 'first-hour')!.shown);
    // every turn can be linked to, and a view seen twice in a row points back instead of repeating
    expect(page).toContain('<a href="#t1">1</a>');
    for (const m of page.matchAll(/class="same"><a href="#t(\d+)"/g)) expect(page).toContain('id="t' + m[1] + '"');
    const imgs = page.match(/<img [^>]*>/g) ?? [];
    expect(imgs.length).toBeGreaterThan(10);
    for (const img of imgs) {
      expect(img).toMatch(/alt="[^"]{10,}"/);
      expect(files.has(/src="([^"]+)"/.exec(img)![1]!)).toBe(true);
    }
    expect(page).not.toMatch(/undefined|NaN|\[object /);
    expect(files.get('index.html')).toContain('first-hour.html');
  }, 60_000);
});
