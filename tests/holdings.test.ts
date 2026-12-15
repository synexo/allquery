/**
 * Houses and caravans (generator v13): keys to a home for other players, handing a home over, and freight
 * hauled from the towns that make a good to the towns that need it.
 */
import { describe, it, expect } from 'vitest';
import { realMsFor, conservation, type SharedWorld } from '../engine/index.js';
import { newGame, play, coreRegistry } from './lib/helpers.js';
import { sharedWorld } from './lib/shared.js';
import type { GameContext } from '../engine/game.js';
import { localCurrency, playerAccount } from '../engine/economy.js';
import { production } from '../engine/production.js';
import { worldDay } from '../engine/calendar.js';
import { sheltered } from '../systems/survival.js';
import { sellHooks } from '../systems/town.js';
import { weekOf, RUIN_WEEKS } from '../systems/society.js';
import { homeHere, keysOf, holdsKey, MAX_KEYS } from '../systems/homes.js';
import { holdOf, ON_FOOT, TAKES, type FreightDef, type HoldDef } from '../systems/freight.js';
import { townHere } from '../systems/production.js';
import { createParser } from '../engine/grammar.js';
import type { KindDef } from '../engine/types.js';

const text = (r: { lines: { s: string }[] }) => r.lines.map((l) => l.s).join('\n');
const said = (w: SharedWorld, id: string) => w.poll(id).map((l) => l.s).join('\n');

/** Ana and Bo in one world, standing together in Ana's new hut. */
function hut(seed: string) {
  const { w, clock } = sharedWorld(seed);
  w.join('ana', 'Ana'); w.join('bo', 'Bo'); w.join('cy', 'Cy');
  w.command('ana', 'wait'); w.command('bo', 'wait'); w.command('cy', 'wait');
  const at = w.game('ana')!.player.pos!;
  w.game('bo')!.player.pos = [...at]; w.game('cy')!.player.pos = [...at];
  const c = w.game('ana')!.ctx, home = 'build:ana:1';
  c.record({ op: 'spawn', id: home, kind: 'hut', at: c.key(), v: c.version, source: 'build' });
  c.record({ op: 'set', id: home, prop: 'owner', value: { pid: 'ana', week: weekOf(c), built: true } });
  c.record({ op: 'set', id: home, prop: 'rules', value: 'closed' });
  w.poll('ana'); w.poll('bo'); w.poll('cy');
  return { w, clock, c, home };
}

describe('words', () => {
  it('home and key words reach the right verbs, and a guild still claims a home', () => {
    const reg = coreRegistry(), p = createParser(reg, reg.latest);
    const verb = (s: string) => (p.parse(s)[0] as { verb?: string } | undefined)?.verb;
    expect(verb('give home to guild')).toBe('gclaim');
    expect(verb('give home to Ana')).toBe('handover');
    expect(verb('give key to Bo')).toBe('key');
    expect(verb('take back key from Bo')).toBe('unkey');
    expect(verb('give apple to Bo')).toBe('give');
    expect(verb('load food')).toBe('load');
    expect(verb('deliver crate')).toBe('unload');
    expect((createParser(reg, 12).parse('load food')[0] as { verb?: string } | undefined)?.verb).not.toBe('load');
  });
});

describe('keys to a home', () => {
  it('a keyholder shelters in a closed home; taking the key back shuts them out', () => {
    const { w, home } = hut('ho-a');
    const bo = w.game('bo')!.ctx;
    expect(sheltered(bo)).toBe(false);
    expect(text(w.command('ana', 'key'))).toMatch(/Only you hold a key/);
    expect(text(w.command('ana', 'key Bo'))).toMatch(/You cut a key to your [a-z ]*hut for Bo/);
    expect(said(w, 'bo')).toMatch(/Ana has given you a key to their [a-z ]*hut/);
    expect(holdsKey(bo, home, 'bo')).toBe(true);
    expect(sheltered(bo)).toBe(true);
    expect(sheltered(w.game('cy')!.ctx)).toBe(false);
    expect(text(w.command('ana', 'key Bo'))).toMatch(/already holds a key/);
    expect(text(w.command('ana', 'keys'))).toMatch(/with Bo/);
    expect(text(w.command('bo', 'key Cy'))).toMatch(/Only they can give keys/);
    expect(text(w.command('ana', 'take back key from Bo'))).toMatch(/You change the lock/);
    expect(said(w, 'bo')).toMatch(/taken back your key/);
    expect(sheltered(bo)).toBe(false);
    expect(keysOf(bo, home)).toEqual([]);
    expect(text(w.command('ana', 'key Zed'))).toMatch(/Nobody called Zed/);
    expect(text(w.command('ana', 'key Ana'))).toMatch(/That is you/);
  });

  it('a keyholder\'s visits keep a built home from falling to ruin', () => {
    const { w, clock, home } = hut('ho-b');
    w.command('ana', 'key Bo');
    w.leave('ana');
    for (let i = 0; i < RUIN_WEEKS + 1; i++) {
      clock.advance(realMsFor(60 * 24 * 6));
      expect(text(w.command('bo', 'look')), 'week ' + i).toMatch(/You hold a key to this [a-z ]*hut/);
    }
    const bo = w.game('bo')!.ctx;
    expect(homeHere(bo)?.own.pid).toBe('ana');
    expect(weekOf(bo) - homeHere(bo)!.own.week).toBeLessThan(RUIN_WEEKS);
    expect(home).toBe(homeHere(bo)!.o.id);
  });

  it('no more than MAX_KEYS keys, and only the owner gives them', () => {
    const { w } = hut('ho-c');
    for (let i = 0; i < MAX_KEYS; i++) { w.join('p' + i, 'Pal' + i); w.command('p' + i, 'wait'); }
    for (let i = 0; i < MAX_KEYS; i++) expect(text(w.command('ana', 'key Pal' + i))).toMatch(/You cut a key/);
    expect(text(w.command('ana', 'key Bo'))).toMatch(/Take one back first/);
    expect(text(w.command('cy', 'key Bo'))).toMatch(/belongs to Ana/);
  });
});

describe('handing a home over', () => {
  it('the new owner must be there; the giver keeps a key and both journals say so', () => {
    const { w, c, home } = hut('ho-d');
    w.game('cy')!.player.pos = [9999, 9999, 0];
    expect(text(w.command('ana', 'give home to Cy'))).toMatch(/must be here with you/);
    w.command('ana', 'key Bo');
    expect(text(w.command('ana', 'give home to Bo'))).toMatch(/You hand the [a-z ]*hut to Bo\. It is theirs now, and you keep a key/);
    expect(said(w, 'bo')).toMatch(/Ana hands you the [a-z ]*hut/);
    expect((c.store.prop(home, 'owner') as { pid: string }).pid).toBe('bo');
    expect(holdsKey(c, home, 'ana')).toBe(true);
    expect(holdsKey(c, home, 'bo')).toBe(false);
    expect(w.game('bo')!.player.journal!.some((j) => /Was given a [a-z ]*hut by Ana/.test(j.text))).toBe(true);
    expect(text(w.command('ana', 'key Cy'))).toMatch(/belongs to Bo/);
    expect(text(w.command('bo', 'take back key from Ana'))).toMatch(/You change the lock/);
    expect(conservation(c.store.log).problems).toEqual([]);
  });

  it('alone, or before version 13, there is nobody to share with', () => {
    const { game } = newGame('ho-e');
    expect(play(game, ['key Bo']).join('\n')).toMatch(/no home of yours here|nobody else/);
    const old = newGame('ho-e', { fixedVersion: 12 }).game;
    expect(play(old, ['key Bo']).join('\n')).not.toMatch(/You cut a key/);
  });
});

// ---- freight ----

type G = ReturnType<typeof newGame>['game'];
const ctxOf = (g: G) => (g as unknown as { ctx: GameContext }).ctx;
const at = (g: G, x: number, y: number) => { g.player.pos = [x, y, 0]; g.player.seen[x + ',' + y + ',0'] = 1; };

/** A town that makes a good (working today) and a town near it that needs that good and doesn't make it. */
function route(seed: string) {
  const { game, clock } = newGame(seed);
  play(game, ['look', 'wait']);
  const c = ctxOf(game), P = production(c), d = worldDay(clock.now());
  const [sx, sy] = game.world.start(), [rx, ry] = game.world.regionCoords(sx, sy);
  const goods = new Set(c.registry.all<FreightDef>('freight').map((F) => F.id));
  const towns: { rx: number; ry: number }[] = [];
  for (let dx = -6; dx <= 6; dx++) for (let dy = -6; dy <= 6; dy++) if (P.producersOf(rx + dx, ry + dy).length) towns.push({ rx: rx + dx, ry: ry + dy });
  for (const A of towns) for (const p of P.producersOf(A.rx, A.ry)) {
    if (!goods.has(p.def.makes) || !P.working(p, d)) continue;
    const B = towns.find((t) => { const ps = P.producersOf(t.rx, t.ry); return !ps.some((q) => q.def.makes === p.def.makes) && ps.some((q) => q.def.needs.includes(p.def.makes)); });
    if (B) {
      const cell = (t: { rx: number; ry: number }) => game.world.places.settlement(t.rx, t.ry)!.cells[0]!.split(',').map(Number) as [number, number];
      return { game, clock, c, good: p.def.makes, A: cell(A), B: cell(B), Bt: B };
    }
  }
  throw new Error('no freight route near the start of ' + seed);
}
const grant = (c: GameContext, n: number) => c.record({ op: 'pay', from: 'faucet:test', to: playerAccount(c.player.id), amount: n, cur: localCurrency(c), why: 'test ' + c.store.log.length });
const crateCount = (c: GameContext) => c.inventory().filter((o) => o.tags.includes('freight')).length;

describe('freight', () => {
  const reg = coreRegistry();

  it('every crate is a kind of thing, every good has one, and every transport has a hold', () => {
    const kinds = new Set(reg.all<KindDef>('kinds').map((k) => k.id));
    for (const F of reg.all<FreightDef>('freight')) {
      expect(kinds.has(F.crate), F.crate).toBe(true);
      expect(reg.get('goods', F.id), F.id).toBeTruthy();
      expect(F.price).toBeGreaterThan(0);
    }
    for (const T of reg.all('transports')) expect(reg.get<HoldDef>('holds', T.id)?.crates, T.id).toBeGreaterThan(ON_FOOT);
  });

  it('load where it is made, carry one on foot, unload where it is needed, paid by how short they are', () => {
    const { game, c, good, A, B, Bt } = route('fr-a');
    at(game, ...A);
    expect(townHere(c)).toBeTruthy();
    grant(c, 200);
    const cur = localCurrency(c), before = c.store.balance(playerAccount(c.player.id), cur);
    expect(play(game, ['freight']).join('\n')).toMatch(/To load here: .* a crate/);
    const word = c.registry.get<{ id: string; word: string }>('goods', good)!.word;
    expect(play(game, ['load ' + word]).join('\n')).toMatch(/You pay .* and load a crate of/);
    expect(crateCount(c)).toBe(1);
    expect(c.store.balance(playerAccount(c.player.id), cur)).toBeLessThan(before);
    expect(play(game, ['load ' + word]).join('\n')).toMatch(/one crate on foot/);
    expect(play(game, ['unload']).join('\n')).toMatch(/makes its own/);
    // shops don't buy crates
    const crate = c.inventory().find((o) => o.tags.includes('freight'))!;
    expect(sellHooks.map((h) => h(c, crate)).find(Boolean)?.[0]?.s).toMatch(/don't buy crates/);
    at(game, ...B);
    const d = worldDay(c.clock.now()), was = production(c).supply(Bt.rx, Bt.ry, good, d);
    const bcur = localCurrency(c), mid = c.store.balance(playerAccount(c.player.id), bcur);
    expect(play(game, ['unload']).join('\n')).toMatch(/You unload the crate of .* and are paid/);
    expect(crateCount(c)).toBe(0);
    expect(c.store.balance(playerAccount(c.player.id), bcur)).toBeGreaterThan(mid);
    expect(c.store.locationOf(crate.id)).toBe('delivered');
    // the delivery counts as a source of the good there now
    expect(production(c).supply(Bt.rx, Bt.ry, good, d)).toBe(was + 1);
    expect(game.player.journal!.some((j) => j.kind === 'haul')).toBe(true);
    expect(conservation(c.store.log).problems).toEqual([]);
  });

  it('a town takes TAKES crates of a good a day, and a mount carries its hold', () => {
    const { game, clock, c, good, A, B } = route('fr-b');
    at(game, ...A);
    grant(c, 500);
    const horse = 'test:horse';
    c.record({ op: 'spawn', id: horse, kind: 'horse', at: c.key(), v: c.version, source: 'faucet:test' });
    game.player.riding = horse;
    const hold = holdOf(c);
    expect(hold).toBe(reg.get<HoldDef>('holds', 'horse')!.crates);
    const word = c.registry.get<{ id: string; word: string }>('goods', good)!.word;
    for (let i = 0; i < hold; i++) expect(play(game, ['load ' + word]).join('\n')).toMatch(/load a crate/);
    expect(play(game, ['load ' + word]).join('\n')).toMatch(/loaded as full as it goes/);
    at(game, ...B);
    const out: string[] = [];
    for (let i = 0; i < hold; i++) out.push(play(game, ['unload']).join('\n'));
    for (let i = 0; i < Math.min(hold, TAKES); i++) expect(out[i]).toMatch(/You unload/);
    if (hold > TAKES) expect(out[TAKES]).toMatch(/taken all the .* it wants today/);
    expect(play(game, ['freight']).join('\n')).toMatch(/had all the freight it wants today|would pay for/);
    clock.advance(realMsFor(60 * 24));
    if (hold > TAKES) expect(play(game, ['unload']).join('\n')).toMatch(/You unload/);
    expect(conservation(c.store.log).problems).toEqual([]);
  });

  it('looking at freight changes nothing, and before version 13 there is none', () => {
    const { game, c, A } = route('fr-c');
    at(game, ...A);
    play(game, ['freight']);
    const n = c.store.log.length;
    expect(play(game, ['freight']).join('\n')).toMatch(/To load here/);
    expect(c.store.log.length).toBe(n);
    const old = newGame('fr-c', { fixedVersion: 12 }).game;
    expect(play(old, ['freight']).join('\n')).not.toMatch(/To load here/);
  });
});
