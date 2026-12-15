/**
 * Version 27: something to hunt near town, and fights that can be followed. Gentle game (creatures that run or
 * watch) is commoner on a stream of its own; a blow says how the creature is; a wary creature struck at runs, and
 * the player is told which way; small animals are drawn as themselves; the map's key names each site; and the way
 * shown for someone you escort leads where they are going.
 */
import { describe, expect, it } from 'vitest';
import { coreRegistry, newGame, play } from './lib/helpers.js';
import { COMMONS_V } from '../engine/creatures.js';
import { FIGHT_V } from '../systems/combat.js';
import { KEY_V } from '../systems/core.js';
import { artKit, CREATURE_ART_V } from '../engine/art/kit.js';

const gentle = (game: ReturnType<typeof newGame>['game']) => {
  const ctx = game.ctx as unknown as { creatures: { lairsAt(x: number, y: number, z: number): { def: { behaviour: string } }[] } };
  let n = 0;
  for (let x = -40; x <= 40; x++) for (let y = -40; y <= 40; y++) n += ctx.creatures.lairsAt(x, y, 0).filter((l) => l.def.behaviour === 'wary' || l.def.behaviour === 'curious').length;
  return n;
};

describe('something to hunt (version 27)', () => {
  it('gentle game is commoner in new regions, and older regions are unchanged', () => {
    const now = newGame('hunt-1'), old = newGame('hunt-1', { fixedVersion: COMMONS_V - 1 });
    play(now.game, ['look']); play(old.game, ['look']);
    expect(gentle(now.game)).toBeGreaterThan(gentle(old.game) * 1.8);
  });

  it('a blow says how the creature is, and a wary creature runs and says which way', () => {
    let seen = false;
    for (let s = 0; s < 40 && !seen; s++) {
      const { game } = newGame('hunt-' + s);
      const out = play(game, ['look']).join('\n');
      const prey = /^The (hare|deer|crow|blight-beetle) (?:looks|would|could)/m.exec(out);
      if (!prey) { const walk = play(game, ['go n', 'go n', 'go e', 'go e', 'go s', 'go s', 'go w']).join('\n'); if (!/^The (hare|deer) (?:looks|would|could)/m.test(walk)) continue; }
      const words = play(game, ['look']).join('\n');
      const w = /^The (hare|deer) (?:looks|would|could)/m.exec(words);
      if (!w) continue;
      const hit = play(game, ['attack ' + w[1]]).join('\n');
      if (/goes still|^It leaves/m.test(hit)) continue;
      expect(hit).toMatch(/It is gone to the (?:north|south|east|west)\./);
      seen = true;
    }
    expect(seen).toBe(true);
  });

  it('the new fight lines arrive with version 27', () => {
    expect(FIGHT_V).toBe(27);
    const reg = coreRegistry();
    expect(reg.get('phrases', 'wound.bolt')?.since).toBe(FIGHT_V);
  });

  it('hares, rats, deer and beetles have shapes of their own; older kits keep the shared ones', () => {
    const reg = coreRegistry(), now = artKit(reg, CREATURE_ART_V), old = artKit(reg, CREATURE_ART_V - 1);
    for (const [k, id] of [['hare', 'creature:hare'], ['rad-rat', 'creature:rat'], ['deer', 'creature:deer'], ['blight-beetle', 'creature:beetle']] as const) {
      expect(now.creaturePart(k, []).id).toBe(id);
      expect(old.creaturePart(k, []).id).not.toBe(id);
    }
  });

  it('the map key names the sites it draws', () => {
    for (let s = 0; s < 30; s++) {
      const { game } = newGame('key-' + s);
      const out = play(game, ['look', 'map']).join('\n');
      if (!/ o /.test(out.split('Key:')[0]!.split('\n').slice(-8).join('\n')) && !/\bo\b a /.test(out)) continue;
      const key = /^Key: .*$/m.exec(out)?.[0] ?? '';
      if (!/\bo /.test(key)) continue;
      expect(key).not.toMatch(/o a site/);
      const old = newGame('key-' + s, { fixedVersion: KEY_V - 1 }).game;
      expect(play(old, ['look', 'map']).join('\n')).toMatch(/o a site/);
      return;
    }
    throw new Error('no site drawn on any map');
  });
});
