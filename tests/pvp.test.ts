/**
 * Fights between players (stage 7): opt-in, everywhere. Duels by consent, open
 * fights only between players who both agreed and only outside sanctuaries,
 * local law on open fights, and nobody dies of it.
 */
import { describe, it, expect } from 'vitest';
import { realMsFor, type SharedWorld } from '../engine/index.js';
import { ensureLife } from '../engine/life.js';
import { sharedWorld } from './lib/shared.js';
import { PVP_COOLDOWN } from '../systems/pvp.js';
import { lawsHere } from '../systems/society.js';

const text = (r: { lines: { s: string }[] }) => r.lines.map((l) => l.s).join('\n');
const said = (w: SharedWorld, id: string) => w.poll(id).map((l) => l.s).join('\n');
function two(w: SharedWorld) {
  w.join('ana', 'Ana'); w.join('bo', 'Bo');
  w.command('ana', 'wait'); w.command('bo', 'wait');
}
const hp = (w: SharedWorld, id: string) => ensureLife(w.game(id)!.ctx).hp;
/** Move both players somewhere outside every sanctuary. */
function wilds(w: SharedWorld): [number, number, number] {
  const [sx, sy] = w.game('ana')!.player.pos!;
  for (let d = 40; d < 400; d += 7) {
    const at: [number, number, number] = [sx + d, sy, 0];
    if (w.world.lawAt(at[0], at[1]) !== 'sanctuary') {
      w.game('ana')!.player.pos = [...at]; w.game('bo')!.player.pos = [...at];
      return at;
    }
  }
  throw new Error('no wilds');
}
function fightToEnd(w: SharedWorld, a: string, b: string, name: string): string {
  let last = '';
  for (let i = 0; i < 200; i++) { last = text(w.command(a, 'attack ' + name)); if (/You beat/.test(last)) return last; }
  return last;
}

describe('players fight only by consent', () => {
  it('a newcomer cannot be attacked at the start, even by a player who agreed to fight', () => {
    const { w } = sharedWorld('pv-a');
    two(w);
    const before = hp(w, 'bo');
    expect(text(w.command('ana', 'attack Bo'))).toMatch(/haven't agreed to fight/);
    w.command('ana', 'pvp on');
    expect(text(w.command('ana', 'attack Bo'))).toMatch(/Bo hasn't agreed to fight/);
    w.command('bo', 'pvp on');
    expect(text(w.command('ana', 'attack Bo'))).toMatch(/sanctuary ground/);
    expect(hp(w, 'bo')).toBe(before);
  });

  it('nobody who hasn\'t agreed can be attacked anywhere, lawless country included', () => {
    const { w } = sharedWorld('pv-b');
    two(w);
    wilds(w);
    w.command('ana', 'pvp on');
    const before = hp(w, 'bo');
    for (let i = 0; i < 5; i++) expect(text(w.command('ana', 'hit Bo'))).toMatch(/hasn't agreed/);
    expect(hp(w, 'bo')).toBe(before);
  });

  it('a duel by challenge and answer may be fought on sanctuary ground, ends at the first fall, and kills nobody', () => {
    const { w } = sharedWorld('pv-c');
    two(w);
    expect(text(w.command('ana', 'duel Bo'))).toMatch(/theirs to accept/);
    expect(said(w, 'bo')).toMatch(/challenges you to a duel/);
    expect(text(w.command('bo', 'duel Ana'))).toMatch(/The duel begins/);
    const end = fightToEnd(w, 'ana', 'bo', 'Bo');
    expect(end).toMatch(/You beat Bo/);
    expect(hp(w, 'bo')).toBe(1);
    expect(w.game('bo')!.player.ended).toBeFalsy();
    expect(said(w, 'bo')).toMatch(/Ana beats you/);
    expect(text(w.command('ana', 'attack Bo'))).toMatch(/haven't agreed/);
  });

  it('yield ends a duel', () => {
    const { w } = sharedWorld('pv-d');
    two(w);
    w.command('ana', 'challenge Bo'); w.command('bo', 'accept duel Ana');
    expect(text(w.command('bo', 'yield'))).toMatch(/You yield to Ana/);
    expect(said(w, 'ana')).toMatch(/Bo yields/);
    expect(text(w.command('bo', 'yield'))).toMatch(/aren't in a duel/);
  });

  it('two players who both agreed may fight outside sanctuaries; local law still fines the attacker; pvp off waits for the blows to cool', () => {
    const { w, clock } = sharedWorld('pv-e');
    two(w);
    wilds(w);
    w.command('ana', 'pvp on'); w.command('bo', 'pvp on');
    const r = text(w.command('ana', 'attack Bo'));
    expect(r).toMatch(/You (hit|miss) Bo/);
    // the deed spreads as news, and where the realm forbids violence the attacker is fined
    expect(JSON.stringify(w.save().deltas)).toMatch(/attack-player/);
    const c = w.game('ana')!.ctx;
    if (lawsHere(c).some((l) => l.act === 'attack-person')) expect(r).toMatch(/fine|law|guard/i);
    expect(text(w.command('ana', 'pvp off'))).toMatch(/blows still fresh/);
    expect(text(w.command('bo', 'pvp off'))).toMatch(/blows still fresh/);
    clock.advance(realMsFor(PVP_COOLDOWN + 1));
    expect(text(w.command('bo', 'pvp off'))).toMatch(/no longer agree/);
    expect(text(w.command('ana', 'attack Bo'))).toMatch(/Bo hasn't agreed/);
  });
});
