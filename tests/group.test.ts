/**
 * Group fights (stage 12, generator v11): a party fights side by side, guards
 * its members, and shares what a kill counts for.
 */
import { describe, it, expect } from 'vitest';
import { conservation, type SharedWorld } from '../engine/index.js';
import type { Creature } from '../engine/creatures.js';
import { sharedWorld } from './lib/shared.js';
import { newGame, play } from './lib/helpers.js';
import { swingHooks, angerHooks, creatureHits, kill, creaturesHere } from '../systems/combat.js';
import { partyHere } from '../systems/group.js';
import { ensureLife } from '../engine/life.js';

const text = (r: { lines: { s: string }[] }) => r.lines.map((l) => l.s).join('\n');
const said = (w: SharedWorld, id: string) => w.poll(id).map((l) => l.s).join('\n');
const ctx = (w: SharedWorld, id: string) => w.game(id)!.ctx;
const HOSTILE = new Set(['predator', 'territorial']);

/** Ana and Bo, in one party, standing where a hostile creature is, outside any sanctuary. */
function partyAtCreature(seed: string, party = true): { w: SharedWorld; k: Creature } {
  const { w } = sharedWorld(seed);
  w.join('ana', 'Ana'); w.join('bo', 'Bo');
  w.command('ana', 'wait'); w.command('bo', 'wait');
  if (party) { w.command('ana', 'invite Bo'); w.command('bo', 'join'); }
  const c = ctx(w, 'ana'), [sx, sy] = w.game('ana')!.player.pos!;
  for (let r = 1; r < 120; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = sx + dx, y = sy + dy;
    if (c.world.lawAt(x, y) === 'sanctuary') continue;
    const k = c.creatures.creaturesAt(x, y, 0, c.clock.now()).find((q) => HOSTILE.has(q.def.behaviour) && q.def.hp >= 4);
    if (!k) continue;
    w.game('ana')!.player.pos = [x, y, 0]; w.game('bo')!.player.pos = [x, y, 0];
    for (const id of ['ana', 'bo']) { const b = ensureLife(ctx(w, id)); b.hp = 30; }
    said(w, 'ana'); said(w, 'bo');
    return { w, k };
  }
  throw new Error('no creature near the start');
}

describe('group fights', () => {
  it('party members who strike the same creature find openings, and it fights all of them', () => {
    const { w, k } = partyAtCreature('group-a');
    const a = ctx(w, 'ana'), b = ctx(w, 'bo');
    expect(partyHere(a).map((p) => p.id)).toEqual(['bo']);
    // Ana's first strike is noted on the creature; she has nobody on it yet
    expect(swingHooks.reduce((n, h) => n + h(a, k).bonus, 0)).toBe(0);
    expect(a.store.prop(k.id, 'struck:ana')).toBeTypeOf('number');
    // Bo strikes after her: an opening
    const r = swingHooks.map((h) => h(b, k)).find((x) => x.bonus > 0)!;
    expect(r.bonus).toBe(1);
    expect(r.lines[0]!.s).toContain('Ana');
    // angry at Ana, it fights Bo too while he stands with her
    a.record({ op: 'set', id: k.id, prop: 'angry', value: 'ana' });
    expect(angerHooks.some((h) => h(b, k))).toBe(true);
    expect(conservation(a.store.log).problems).toEqual([]);
  });

  it('a guard takes the attacks meant for a party member', () => {
    const { w, k } = partyAtCreature('group-b');
    const a = ctx(w, 'ana'), b = ctx(w, 'bo');
    expect(text(w.command('bo', 'guard Ana'))).toContain('You stand guard over Ana');
    expect(said(w, 'ana')).toContain('Bo stands guard over you');
    expect(text(w.command('ana', 'look'))).toContain('Bo is guarding you');
    const hpA = a.player.body!.hp;
    let hitBo = false;
    for (let i = 0; i < 12; i++) {
      a.player.turn++;
      const out = creatureHits(a, k).map((l) => l.s).join('\n');
      expect(out).toContain('Bo steps in front of you');
      if (said(w, 'bo').includes('take the ' + k.def.word + '\'s attack')) hitBo = true;
      b.player.body!.hp = 30;
    }
    expect(hitBo).toBe(true);
    expect(a.player.body!.hp).toBe(hpA);
    // the guard lapses, or is put down
    expect(text(w.command('bo', 'guard nobody'))).toContain('You stop guarding');
    expect(creatureHits(a, k).map((l) => l.s).join('\n')).not.toContain('Bo steps in front');
  });

  it('a kill counts for everyone in the party who fought it', () => {
    const { w, k } = partyAtCreature('group-c');
    const a = ctx(w, 'ana'), b = ctx(w, 'bo');
    swingHooks.forEach((h) => h(b, k));
    expect(b.store.prop(k.id, 'struck:bo')).toBeTypeOf('number');
    kill(a, k);
    const got = said(w, 'bo');
    expect(got).toContain('You fought the ' + k.def.word + ' with Ana');
    expect((b.player.journal ?? []).some((j) => j.kind === 'kill')).toBe(true);
    expect((b.player as { slew?: Record<string, number> }).slew?.[k.lair]).toBeTypeOf('number');
  });

  it('outside a party nothing is shared, and alone there is nobody to guard', () => {
    const { w, k } = partyAtCreature('group-d', false);
    const a = ctx(w, 'ana'), b = ctx(w, 'bo');
    expect(partyHere(a)).toEqual([]);
    swingHooks.forEach((h) => h(b, k));
    expect(a.store.prop(k.id, 'struck:bo')).toBeUndefined();
    expect(text(w.command('bo', 'guard Ana'))).toContain('only someone of your party');
    kill(a, k);
    expect(said(w, 'bo')).not.toContain('You fought the');
    const solo = newGame('group-solo');
    expect(play(solo.game, ['guard me']).join('\n')).toContain('nobody here to guard');
    expect(creaturesHere).toBeTypeOf('function');
  });
});
