/**
 * Players together (stage 7): parties, guilds, trade between players, newcomer
 * claims and petitions to a realm's court.
 */
import { describe, it, expect } from 'vitest';
import { realMsFor, conservation, type SharedWorld } from '../engine/index.js';
import { playerAccount, localCurrency } from '../engine/economy.js';
import { sharedWorld } from './lib/shared.js';
import { weekOf } from '../systems/society.js';
import { CLAIM_WEEKS } from '../systems/fellowship.js';

const text = (r: { lines: { s: string }[] }) => r.lines.map((l) => l.s).join('\n');
const said = (w: SharedWorld, id: string) => w.poll(id).map((l) => l.s).join('\n');
let n = 0;
function two(w: SharedWorld) {
  w.join('ana', 'Ana'); w.join('bo', 'Bo');
  w.command('ana', 'wait'); w.command('bo', 'wait');
}
/** Put both players on a town square (the nearest one to their start). */
function toSquare(w: SharedWorld) {
  const g = w.game('ana')!, [sx, sy] = g.player.pos!;
  for (let r = 0; r < 80; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const rm = w.world.room(sx + dx, sy + dy, 0);
    if (rm.settlement?.square) {
      const at: [number, number, number] = [sx + dx, sy + dy, 0];
      w.game('ana')!.player.pos = [...at]; w.game('bo')!.player.pos = [...at];
      return at;
    }
  }
  throw new Error('no square near the start');
}
function give(w: SharedWorld, pid: string, kind: string): string {
  const c = w.game(pid)!.ctx, id = 'test:' + kind + ':' + n++;
  c.record({ op: 'spawn', id, kind, at: c.key(), v: c.version, source: 'faucet:test' });
  c.transfer(id, c.key(), c.invKey);
  return id;
}
function grant(w: SharedWorld, pid: string, amount: number): string {
  const c = w.game(pid)!.ctx, cur = localCurrency(c);
  c.record({ op: 'pay', from: 'faucet:test', to: playerAccount(pid), amount, cur, why: 'test' });
  return cur;
}
const coin = (w: SharedWorld, pid: string, cur: string) => w.game(pid)!.ctx.store.balance(playerAccount(pid), cur);

describe('parties', () => {
  it('invite and join; the party channel reaches members anywhere; fellows lists them; the leader sets loot', () => {
    const { w } = sharedWorld('fe-a');
    two(w);
    expect(text(w.command('ana', 'invite Bo'))).toMatch(/You invite Bo to join your party/);
    expect(said(w, 'bo')).toMatch(/Ana invites you to join their party/);
    expect(text(w.command('bo', 'join'))).toMatch(/You join the party/);
    expect(said(w, 'ana')).toMatch(/Bo joins the party/);
    w.game('bo')!.player.pos = [w.game('bo')!.player.pos![0] + 40, w.game('bo')!.player.pos![1], 0];
    w.command('ana', 'party say meet at the mill. bring rope');
    expect(said(w, 'bo')).toBe('[party] Ana: "meet at the mill. bring rope"');
    expect(text(w.command('ana', 'fellows'))).toMatch(/Your party: you \(leader\) and Bo/);
    expect(text(w.command('bo', 'loot turns'))).toMatch(/Only the party's leader/);
    expect(text(w.command('ana', 'loot turns'))).toMatch(/loot is now turns/);
    // what a kill left, held for Ana by the party's turns
    w.game('bo')!.player.pos = [...w.game('ana')!.player.pos!];
    const c = w.game('ana')!.ctx, id = 'test:held:' + n++;
    c.record({ op: 'spawn', id, kind: 'stone', at: c.key(), v: c.version, source: 'faucet:test' });
    c.record({ op: 'set', id, prop: 'heldFor', value: { pid: 'ana', until: c.clock.now() + realMsFor(60) } });
    expect(text(w.command('bo', 'take stone'))).toMatch(/Ana's, by your party's turns/);
    expect(text(w.command('ana', 'take stone'))).toMatch(/You take the .*stone/);
    expect(text(w.command('bo', 'leave party'))).toMatch(/You leave the party/);
    expect(text(w.command('bo', 'party say hello'))).toMatch(/You are in no party/);
  });
});

describe('guilds', () => {
  it('a charter from the court founds a guild, with ranks, a treasury and a channel', () => {
    const { w } = sharedWorld('fe-b');
    two(w);
    toSquare(w);
    const cur = grant(w, 'ana', 30), had = coin(w, 'ana', cur);
    expect(text(w.command('ana', 'petition charter Lantern Guild'))).toMatch(/Lantern Guild is chartered, and you lead it/);
    expect(coin(w, 'ana', cur)).toBe(had - 20);
    expect(text(w.command('bo', 'petition charter Lantern Guild'))).toMatch(/A charter costs|already a guild/);
    expect(text(w.command('ana', 'guild invite Bo'))).toMatch(/You invite Bo to join Lantern Guild/);
    expect(text(w.command('bo', 'join guild'))).toMatch(/You join Lantern Guild/);
    said(w, 'ana');
    grant(w, 'bo', 5);
    const bo0 = coin(w, 'bo', cur);
    expect(text(w.command('bo', 'tithe 3'))).toMatch(/You put .* into the treasury of Lantern Guild/);
    expect(text(w.command('bo', 'draw 1'))).toMatch(/Only officers draw/);
    expect(text(w.command('ana', 'promote Bo'))).toMatch(/Bo is now an officer of Lantern Guild/);
    expect(text(w.command('bo', 'draw 2'))).toMatch(/You draw/);
    expect(coin(w, 'bo', cur)).toBe(bo0 - 1);
    said(w, 'ana');
    w.command('bo', 'guild say well met');
    expect(said(w, 'ana')).toBe('[Lantern Guild] Bo: "well met"');
    expect(text(w.command('ana', 'fellows'))).toMatch(/Lantern Guild: you \(leader\) and Bo \(officer\)/);
    expect(text(w.command('ana', 'leave guild'))).toMatch(/Promote someone/);
    expect(conservation(w.save().deltas).problems).toEqual([]);
  });
});

describe('trade between players', () => {
  it('both sides offer and accept, any change unaccepts, and everything moves at once', () => {
    const { w } = sharedWorld('fe-c');
    two(w);
    const rope = give(w, 'ana', 'rope');
    const cur = grant(w, 'bo', 9), a0 = coin(w, 'ana', cur), b0 = coin(w, 'bo', cur);
    expect(text(w.command('ana', 'trade with Bo'))).toMatch(/You open a trade with Bo/);
    expect(text(w.command('ana', 'trade offer rope'))).toMatch(/You offer .*rope \(worth about \d+\)/);
    w.command('bo', 'trade offer 5 coin');
    expect(text(w.command('ana', 'trade accept'))).toMatch(/Waiting for Bo/);
    w.command('bo', 'trade offer 1 coin');
    expect(text(w.command('ana', 'trade'))).not.toMatch(/has accepted/);
    w.command('ana', 'trade accept');
    expect(text(w.command('bo', 'trade accept'))).toMatch(/The trade is done/);
    expect(w.game('bo')!.ctx.inventory().map((o) => o.id)).toContain(rope);
    expect(coin(w, 'ana', cur)).toBe(a0 + 6);
    expect(coin(w, 'bo', cur)).toBe(b0 - 6);
    expect(text(w.command('bo', 'trade accept'))).toMatch(/aren't trading/);
    expect(conservation(w.save().deltas).problems).toEqual([]);
  });

  it('a trade falls through if something offered is gone', () => {
    const { w } = sharedWorld('fe-d');
    two(w);
    give(w, 'ana', 'rope');
    w.command('ana', 'trade with Bo'); w.command('ana', 'trade offer rope');
    w.command('ana', 'drop rope');
    w.command('ana', 'trade accept');
    expect(text(w.command('bo', 'trade accept'))).toMatch(/falls through/);
  });
});

describe('claims', () => {
  it('a newcomer\'s first home is claimed: others can\'t take from it or take over its ruin until the claim ends', () => {
    const { w, clock } = sharedWorld('fe-e');
    two(w);
    const c = w.game('ana')!.ctx, home = 'build:ana:1';
    c.record({ op: 'spawn', id: home, kind: 'hut', at: c.key(), v: c.version, source: 'build' });
    c.record({ op: 'set', id: home, prop: 'owner', value: { pid: 'ana', week: weekOf(c), built: true } });
    expect(text(w.command('ana', 'wait'))).toMatch(/newcomer's claim/);
    give(w, 'ana', 'stone'); w.command('ana', 'drop stone');
    expect(text(w.command('bo', 'take stone'))).toMatch(/Ana's home\. What is kept here isn't yours/);
    w.leave('ana');
    clock.advance(realMsFor(60 * 24 * 7 * 5));
    for (let i = 0; i < 6; i++) give(w, 'bo', 'club');
    expect(text(w.command('bo', 'repair hut'))).toMatch(/still under Ana's claim/);
    clock.advance(realMsFor(60 * 24 * 7 * CLAIM_WEEKS));
    expect(text(w.command('bo', 'take stone'))).toMatch(/You take the .*stone/);
    expect(text(w.command('bo', 'repair hut'))).toMatch(/is yours now/);
  });
});

describe('petitions', () => {
  it('a pardon settles a fine for half, if the realm thinks well enough of you', () => {
    const { w } = sharedWorld('fe-f');
    two(w);
    toSquare(w);
    const c = w.game('ana')!.ctx;
    const [rx, ry] = c.world.regionCoords(c.pos()[0], c.pos()[1]);
    const R = c.world.society.realmOf(rx, ry);
    expect(text(w.command('ana', 'petition pardon'))).toMatch(/nothing to pardon/);
    c.record({ op: 'set', id: R.faction, prop: 'fine:ana', value: 10 });
    const cur = grant(w, 'ana', 8), had = coin(w, 'ana', cur);
    expect(text(w.command('ana', 'petition for a pardon'))).toMatch(/You pay .* rest of your fines are forgiven/);
    expect(coin(w, 'ana', cur)).toBe(had - 5);
    expect(text(w.command('ana', 'petition hearing about the bridge'))).toMatch(/clerk writes down/);
  });
});
