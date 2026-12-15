/**
 * The live operator console (stage 15): the operator tools of server/operator.ts on running shared worlds, over
 * HTTP, for the page at /operator.html.
 *
 * Operators are named in <data>/operators.json, each with the hash of a private token (`npm run operator --
 * add-operator <name>` makes one and prints the token once; `remove-operator <name>` takes it away). The server
 * keeps only the hashes. Every call sends the token as `Authorization: Bearer <token>`.
 *
 * A change to a running world is made as a reload is (server/worlds.ts `operate`): the calls running on it finish,
 * everyone's state is kept, the operator's deltas are appended, and the world comes back with everyone where they
 * stood, on one thread or on shards alike. Every change is a delta by "op:<name>" and a line in audit.log, as from
 * the command line; a change needs a reason.
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createSharedWorld, hasten, inBounds, revertCascade, type Clock, type Delta, type Save, type SharedOptions, type WorldSave } from '../engine/index.js';
import { audit, economyReport, freeze, gapsReport, liveEvent, moderate, reports, revert, revertSince } from './operator.js';
import type { Hosted } from './hosts.js';

// ---- operators ----

interface OperatorsFile { operators: Record<string, { hash: string; added: string }> }
const NAME = /^[A-Za-z][A-Za-z0-9_-]{1,23}$/;
const hashOf = (token: string) => createHash('sha256').update('allquery-operator:' + token).digest('hex');
const fileOf = (data: string) => join(data, 'operators.json');

function readOperators(data: string): OperatorsFile {
  const p = fileOf(data);
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) as OperatorsFile : { operators: {} };
}
function writeOperators(data: string, f: OperatorsFile) {
  const p = fileOf(data);
  writeFileSync(p + '.tmp', JSON.stringify(f, null, 2));
  renameSync(p + '.tmp', p);
}

/** Make (or replace) an operator's token. The token is returned once and never stored. */
export function addOperator(data: string, name: string, now = new Date()): string {
  if (!NAME.test(name)) throw new Error('An operator name is 2 to 24 letters, digits, - or _, starting with a letter.');
  const token = randomBytes(32).toString('base64url');
  const f = readOperators(data);
  f.operators[name] = { hash: hashOf(token), added: now.toISOString() };
  writeOperators(data, f);
  return token;
}
export function removeOperator(data: string, name: string): boolean {
  const f = readOperators(data);
  if (!f.operators[name]) return false;
  delete f.operators[name];
  writeOperators(data, f);
  return true;
}
export const operatorNames = (data: string) => Object.keys(readOperators(data).operators).sort();

/** The operator a token belongs to, or null. The file is read on every call (they are few), so a removal holds at once. */
export function operatorChecker(data: string): (token: unknown) => string | null {
  return (token) => {
    if (typeof token !== 'string' || token.length < 20 || token.length > 200) return null;
    const f = readOperators(data);
    const h = Buffer.from(hashOf(token), 'hex');
    for (const [name, o] of Object.entries(f.operators)) if (timingSafeEqual(h, Buffer.from(o.hash, 'hex'))) return name;
    return null;
  };
}

// ---- calls ----

/** What the console needs from server/worlds.ts. */
export interface ConsoleWorlds {
  /** Seeds of the shared worlds on disk or loaded, with how many play there now. */
  list(): Promise<{ seed: string; online: number; loaded: boolean }[]>;
  /** The world as it stands, everyone playing included, and players' names (unsealed); changes nothing. */
  peek(seed: string): Promise<{ save: WorldSave; hosted: Hosted[]; nameOf: (id: string) => string }>;
  /** Change a running world: `f` may append deltas to the save and move hosted players. */
  operate<T>(seed: string, f: (s: { save: WorldSave; hosted: Hosted[] }) => T): Promise<T>;
  /** Options to build a throwaway copy of a world (inspect, revert a player). */
  sharedOptions(seed: string): SharedOptions;
}

export interface ConsoleOptions { data: string; clock: Clock; worlds: ConsoleWorlds }

const READS = new Set(['worlds', 'players', 'inspect', 'log', 'reports', 'gaps', 'economy', 'audit']);
const CHANGES = new Set(['revert', 'hide', 'replace', 'revert-player', 'revert-since', 'freeze', 'unfreeze', 'move', 'live']);
export const CONSOLE_ACTIONS = [...READS, ...CHANGES];

const str = (v: unknown, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const asSave = (s: WorldSave) => s as unknown as Save;

/** One console call by one operator. Returns a JSON value, or { error }. */
export async function consoleCall(o: ConsoleOptions, operator: string, b: Record<string, unknown>): Promise<unknown> {
  const action = str(b.action, 40);
  if (!READS.has(action) && !CHANGES.has(action)) return { error: 'No such action. Actions: ' + CONSOLE_ACTIONS.join(', ') + '.' };
  if (action === 'worlds') return { worlds: await o.worlds.list() };
  if (action === 'audit') return { audit: tailAudit(o.data, Number(b.limit) || 50) };
  const seed = str(b.seed, 64);
  if (!seed) return { error: 'Which world? Give its seed.' };
  if (READS.has(action)) return read(o, action, seed, b);

  const reason = str(b.reason);
  if (!reason) return { error: 'A change needs a reason; it goes in the audit log.' };
  const a = str(b.target), text = str(b.text);
  const log = (target: string) => audit(o.data, { operator, action, target, reason, world: 'world/' + seed });
  const append = (s: { save: WorldSave }, next: Save) => { s.save.deltas = next.deltas; };

  switch (action) {
    case 'revert': case 'hide': case 'replace': {
      if (!a) return { error: 'Which delta? Give its id.' };
      const r = await o.worlds.operate(seed, (s) => {
        append(s, action === 'revert' ? revert(asSave(s.save), a, operator, reason) : moderate(asSave(s.save), a, action, operator, reason, action === 'replace' ? text : undefined));
        return { done: true };
      });
      log(a);
      return r;
    }
    case 'revert-since': {
      const t = Date.parse(a);
      if (!Number.isFinite(t)) return { error: 'Give a time like 2026-12-14T06:00:00Z.' };
      const r = await o.worlds.operate(seed, (s) => {
        const before = s.save.deltas.length;
        append(s, revertSince(asSave(s.save), hasten(t), operator, reason));
        return { reverted: s.save.deltas.length - before };
      });
      log(a);
      return r;
    }
    case 'revert-player': {
      if (!a) return { error: 'Which character? Give their id.' };
      const r = await o.worlds.operate(seed, (s) => {
        // as from the command line: what others did with this player's things goes too, so the log still conserves
        const mine = s.save.deltas.filter((d) => d.by === a && d.did && d.op !== 'pin' && d.op !== 'revert' && d.op !== 'ident').map((d) => d.did!);
        const all = revertCascade(s.save.deltas, mine);
        const by = new Map(s.save.deltas.map((d) => [d.did, d.by] as const));
        let next = asSave(s.save);
        for (const did of all) if (by.has(did)) next = revert(next, did, operator, reason);
        append(s, next);
        return { reverted: all.size, others: [...all].filter((x) => by.get(x) !== a).length };
      });
      log(a);
      return r;
    }
    case 'freeze': case 'unfreeze': {
      if (!a) return { error: 'Which character? Give their id.' };
      const r = await o.worlds.operate(seed, (s) => {
        if (!s.save.players[a] && !s.hosted.some((h) => h.id === a)) return { error: 'Nobody with that id plays in this world.' };
        append(s, freeze(asSave(s.save), a, action === 'freeze', operator, reason));
        return { done: true };
      });
      if (!('error' in r)) log(a);
      return r;
    }
    case 'move': {
      const to = str(b.to).split(',').map(Number) as [number, number, number];
      if (!a) return { error: 'Which character? Give their id.' };
      if (to.length !== 3 || to.some((n) => !Number.isInteger(n)) || !inBounds(to[0], to[1], to[2])) return { error: 'Give an address inside the world, like 3,-4,0.' };
      const r = await o.worlds.operate(seed, (s) => {
        const h = s.hosted.find((x) => x.id === a);
        const p = h?.player ?? s.save.players[a];
        if (!p) return { error: 'Nobody with that id plays in this world.' };
        const from = p.pos ? [...p.pos] : null;
        p.pos = [...to];
        p.seen[to.join(',')] = 1;
        if (!h) s.save.players[a] = p;
        const by = 'op:' + operator, n = s.save.deltas.filter((d) => d.by === by).length + 1;
        const gv = Math.max(0, ...s.save.deltas.map((d) => (typeof d.gv === 'number' ? d.gv : 0)));
        s.save.deltas.push({ op: 'relocate', player: a, from, to, reason, did: by + '.' + n, by, t: o.clock.now(), sv: 1, gv } as unknown as Delta);
        return { done: true, from };
      });
      if (!('error' in r)) log(a + ' to ' + to.join(','));
      return r;
    }
    case 'live': {
      const voice = str(b.voice, 80);
      if (!voice || !text) return { error: 'A live event needs a voice and words.' };
      const r = await o.worlds.operate(seed, (s) => { append(s, liveEvent(asSave(s.save), voice, text, operator, reason)); return { done: true }; });
      log(voice + ': ' + text);
      return r;
    }
  }
  return { error: 'No such action.' };
}

async function read(o: ConsoleOptions, action: string, seed: string, b: Record<string, unknown>): Promise<unknown> {
  const { save, hosted, nameOf } = await o.worlds.peek(seed);
  switch (action) {
    case 'players': {
      const online = new Map(hosted.map((h) => [h.id, h.player]));
      const frozen = new Map<string, boolean>();
      for (const d of save.deltas) if (d.op === 'freeze') frozen.set((d as { player?: string }).player ?? '', !!(d as { on?: boolean }).on);
      const ids = new Set([...Object.keys(save.players), ...online.keys()]);
      return {
        players: [...ids].map((id) => {
          const p = online.get(id) ?? save.players[id]!;
          return { id, name: nameOf(id), online: online.has(id), pos: p?.pos ?? null, turn: p?.turn ?? 0, frozen: frozen.get(id) ?? false };
        }).sort((x, y) => Number(y.online) - Number(x.online) || x.name.localeCompare(y.name)),
      };
    }
    case 'inspect': {
      const at = str(b.target).split(',').map(Number) as [number, number, number];
      if (at.length !== 3 || at.some((n) => !Number.isInteger(n)) || !inBounds(at[0], at[1], at[2])) return { error: 'Give an address inside the world, like 3,-4,0.' };
      // a throwaway copy: reading a room in the live world could pin its region
      const w = createSharedWorld(structuredClone(save), o.worlds.sharedOptions(seed));
      const address = at.join(','), room = w.world.room(...at);
      return {
        address, region: w.world.regionOf(at[0], at[1]).name, version: room.v, biome: room.biome, site: room.site?.id ?? null,
        generated: room.objs.map((x) => x.id), actor: room.actor?.name ?? null, law: w.world.lawAt(at[0], at[1]),
        here: hosted.filter((h) => h.player.pos?.join(',') === address).map((h) => ({ id: h.id, name: nameOf(h.id) })),
        deltas: save.deltas.filter((d) => { const j = JSON.stringify(d); return j.includes('"' + address + '"') || j.includes(address + '#'); }).slice(-200),
      };
    }
    case 'log': {
      const who = str(b.player, 64), what = str(b.op, 32), limit = Math.min(500, Math.max(1, Number(b.limit) || 100));
      const out: Delta[] = [];
      for (let i = save.deltas.length - 1; i >= 0 && out.length < limit; i--) {
        const d = save.deltas[i]!;
        if (who && d.by !== who && (d as { player?: string }).player !== who) continue;
        if (what && d.op !== what) continue;
        out.push(d);
      }
      return { total: save.deltas.length, deltas: out };
    }
    case 'reports': return { reports: reports(asSave(save)) };
    case 'gaps': return { gaps: gapsReport(asSave(save)).slice(0, 200) };
    case 'economy': return economyReport(asSave(save), str(b.since) || undefined);
  }
  return { error: 'No such action.' };
}

/** The newest lines of the audit log, newest first. */
function tailAudit(data: string, limit: number): unknown[] {
  const p = join(data, 'audit.log');
  if (!existsSync(p)) return [];
  const lines = readFileSync(p, 'utf8').split('\n').filter(Boolean);
  return lines.slice(-Math.min(500, Math.max(1, limit))).reverse().map((l) => { try { return JSON.parse(l); } catch { return { line: l }; } });
}
