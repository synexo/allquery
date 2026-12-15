/**
 * Outfitting (generator v16): in every genre's towns some shops always sell a light and something warm, in that
 * genre's own style, so a newcomer anywhere can buy their way out of the dark and the cold. Towns drawn earlier keep
 * the stock they had.
 */
import { describe, it, expect } from 'vitest';
import { newGame, coreRegistry } from './lib/helpers.js';
import { stock, outfitOf, OUTFIT_V, type OutfitDef } from '../systems/town.js';
import type { Actor } from '../engine/world.js';
import type { GenreDef, KindDef, ShopDef } from '../engine/types.js';
import { kindTags } from '../engine/world.js';

const reg = coreRegistry();
/** A keeper of shop S in a town of genre G, far out in fresh country (the region is drawn when the stock is read). */
const keeper = (G: string, i: number): Actor => ({ id: 'actor:' + (4000 + i * 40) + ',' + (-3000 - i * 40), name: 'K', role: 'keeper', trait: '', cloak: 0, genre: G });

describe('outfitting (version 16)', () => {
  it('every genre with towns has an outfit: a light and something warm, sold by shops its townsfolk keep', () => {
    for (const G of reg.all<GenreDef & { settlement?: { residents: string[]; elder: string } }>('genres')) {
      if (!G.settlement) continue;
      const O = reg.get<OutfitDef>('outfits', G.id);
      expect(O, G.id).toBeTruthy();
      const tags = O!.kinds.map((k) => kindTags(reg, reg.require<KindDef>('kinds', k)).tags);
      expect(tags.some((t) => t.includes('light-source')), G.id + ' light').toBe(true);
      expect(tags.some((t) => t.includes('warm')), G.id + ' warm').toBe(true);
      const folk = [...G.settlement.residents, G.settlement.elder];
      for (const s of O!.shops) expect(reg.require<ShopDef>('shops', s).jobs.some((j) => folk.includes(j)), G.id + ' keeps ' + s).toBe(true);
      // nothing the genre shuns
      const shuns = G.id === 'high-fantasy' ? ['tech'] : G.id === 'post-apocalypse' ? ['magic'] : (G as { shuns?: string[] }).shuns ?? [];
      for (const t of tags) expect(t.some((x) => shuns.includes(x)), G.id).toBe(false);
    }
  });
  it('an outfitter in a new town always has both for sale', () => {
    const { game } = newGame('outfits');
    game.command('look');
    expect(game.ctx.version).toBeGreaterThanOrEqual(OUTFIT_V);
    let i = 0;
    for (const O of reg.all<OutfitDef>('outfits')) for (const s of O.shops) {
      const offers = stock(game.ctx, keeper(O.id, i++), reg.require<ShopDef>('shops', s)).map((o) => o.kind);
      for (const k of O.kinds) expect(offers, O.id + ' ' + s).toContain(k);
    }
  });
  it('towns drawn before version 16 keep their old stock', () => {
    const { game } = newGame('outfits', { fixedVersion: OUTFIT_V - 1 });
    game.command('look');
    expect(outfitOf(game.ctx, 'cyberpunk', 'fixer', OUTFIT_V - 1)).toEqual([]);
    // a cyberpunk fixer in an old region: its stock is drawn as before, with no glowstick put first
    const offers = stock(game.ctx, keeper('cyberpunk', 99), reg.require<ShopDef>('shops', 'fixer')).map((o) => o.kind);
    expect(offers.includes('glowstick')).toBe(false);
    expect(outfitOf(game.ctx, 'cyberpunk', 'fixer', OUTFIT_V)).toEqual(['glowstick', 'thermal jacket']);
  });
});
