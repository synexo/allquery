/**
 * Provisions (generator v20): in every genre's towns each shop the townsfolk keep always sells something to eat and
 * something to drink, in that genre's own style, so a newcomer with coin never walks out of town hungry. Towns drawn
 * earlier keep the stock they had.
 */
import { describe, it, expect } from 'vitest';
import { newGame, coreRegistry } from './lib/helpers.js';
import { stock, provisionsOf, PROVISION_V, type ProvisionDef } from '../systems/town.js';
import type { Actor } from '../engine/world.js';
import type { GenreDef, KindDef, ShopDef } from '../engine/types.js';
import { kindTags } from '../engine/world.js';
import { worth } from '../engine/economy.js';

const reg = coreRegistry();
/** A keeper of a shop in a town of genre G, far out in fresh country (the region is drawn when the stock is read). */
const keeper = (G: string, i: number): Actor => ({ id: 'actor:' + (-5000 - i * 40) + ',' + (3000 + i * 40), name: 'K', role: 'keeper', trait: '', cloak: 0, genre: G });

describe('provisions (version 20)', () => {
  it('every genre with towns has provisions: food and drink, sold by every shop its townsfolk keep', () => {
    for (const G of reg.all<GenreDef & { settlement?: { residents: string[]; elder: string } }>('genres')) {
      if (!G.settlement) continue;
      const P = reg.get<ProvisionDef>('provisions', G.id);
      expect(P, G.id).toBeTruthy();
      const Ks = P!.kinds.map((k) => reg.require<KindDef>('kinds', k));
      expect(Ks.some((K) => (K.nourish?.hunger ?? 0) >= 15), G.id + ' food').toBe(true);
      expect(Ks.some((K) => (K.nourish?.thirst ?? 0) >= 20), G.id + ' drink').toBe(true);
      // cheap enough for a newcomer to buy with a day's wage
      for (const K of Ks) expect(worth(reg, K, kindTags(reg, K).tags), K.id).toBeLessThanOrEqual(7);
      // every shop a resident keeps carries them, and nothing else
      const kept = reg.all<ShopDef>('shops').filter((s) => s.jobs.some((j) => G.settlement!.residents.includes(j))).map((s) => s.id);
      expect(kept.length, G.id).toBeGreaterThan(0);
      expect([...P!.shops].sort(), G.id).toEqual([...new Set(kept)].sort());
      // nothing the genre shuns
      const shuns = G.id === 'high-fantasy' ? ['tech'] : G.id === 'post-apocalypse' ? ['magic'] : (G as { shuns?: string[] }).shuns ?? [];
      for (const K of Ks) expect(kindTags(reg, K).tags.some((x) => shuns.includes(x)), G.id + ' ' + K.id).toBe(false);
    }
  });
  it('a shop in a new town always has both for sale', () => {
    const { game } = newGame('provisions');
    game.command('look');
    expect(game.ctx.version).toBeGreaterThanOrEqual(PROVISION_V);
    let i = 0;
    for (const P of reg.all<ProvisionDef>('provisions')) for (const s of P.shops) {
      const offers = stock(game.ctx, keeper(P.id, i++), reg.require<ShopDef>('shops', s)).map((o) => o.kind);
      for (const k of P.kinds) expect(offers, P.id + ' ' + s).toContain(k);
    }
  });
  it('towns drawn before version 20 keep their old stock', () => {
    const { game } = newGame('provisions', { fixedVersion: PROVISION_V - 1 });
    game.command('look');
    expect(provisionsOf(game.ctx, 'high-fantasy', 'forge', PROVISION_V - 1)).toEqual([]);
    // a smith in an old region: the forge's stock is drawn as before, with no bread put first
    const offers = stock(game.ctx, keeper('high-fantasy', 99), reg.require<ShopDef>('shops', 'forge')).map((o) => o.kind);
    expect(offers.includes('bread') || offers.includes('waterskin')).toBe(false);
    expect(provisionsOf(game.ctx, 'high-fantasy', 'forge', PROVISION_V)).toEqual(['bread', 'waterskin']);
  });
  it('provisions sell at the price of things made in town', () => {
    const { game } = newGame('provisions');
    game.command('look');
    const offers = stock(game.ctx, keeper('post-apocalypse', 7), reg.require<ShopDef>('shops', 'infirmary'));
    const jerky = offers.find((o) => o.kind === 'strip of jerky')!;
    expect(jerky.price).toBeLessThanOrEqual(6);
  });
  it('each player finds their own provisions: one buyer never empties the shelf for the next', () => {
    const { game } = newGame('provisions');
    game.command('look');
    const a = keeper('post-apocalypse', 8), S = reg.require<ShopDef>('shops', 'infirmary');
    let bought = 0;
    for (let i = 0; i < 4; i++) { const o = stock(game.ctx, a, S).find((x) => x.kind === 'strip of jerky'); if (o?.take()) bought++; }
    expect(bought).toBe(4);
    const id = game.ctx.store.movedInto(game.ctx.invKey).find((t) => t.includes('strip of jerky'))!;
    expect(id.endsWith(':' + game.ctx.player.id)).toBe(true);
  });
});
