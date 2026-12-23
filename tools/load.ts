/**
 * Load test (stage 8 gate): many players across many regions, over HTTP, against a running server.
 *
 * Each player has their own account and character, wakes at a start (newcomers spread over several starts
 * once one is crowded) and walks away from it, mostly in one direction, talking now and then, so the players
 * end up spread over many regions (and, with ALLQUERY_SHARDS, over many shards). The report gives the
 * latency of every command, the errors, how many were slowed by busy regions, and how many regions the
 * players stood in at the end.
 */
export interface LoadOptions {
  base: string;
  seed: string;
  players: number;
  turns: number;
  /** Players acting at once (each still waits for their own answer before the next command). */
  concurrency?: number;
  /** Say something every this many turns (0: never). */
  talkEvery?: number;
  log?: (s: string) => void;
  /** Least time between one player's commands (the server allows about 4 a second). */
  paceMs?: number;
}
export interface LoadReport {
  players: number; commands: number; errors: string[]; throttled: number; slowed: number;
  ms: { p50: number; p95: number; p99: number; max: number; mean: number };
  wallMs: number; perSecond: number; regions: number; positions: Record<string, [number, number, number]>;
}

const DIRS = ['north', 'east', 'south', 'west'];
/** How long one call may keep being told to slow down before the load test gives up on it. */
const THROTTLE_MS = 180_000;
const REGION = 16;

export async function runLoad(o: LoadOptions): Promise<LoadReport> {
  const errors: string[] = [], times: number[] = [];
  let throttled = 0, slowed = 0;
  async function post<T>(path: string, body: unknown): Promise<T> {
    // New accounts all come from one address, so they share the server's anonymous rate limit (4 a second): with
    // `concurrency` players asking at once, one of them could lose a hundred tries in a row now and then (issue #248).
    // So the limit on waiting is time, not tries, and long enough for every player to get an account in turn.
    const until = Date.now() + THROTTLE_MS;
    while (Date.now() < until) {
      const r = await fetch(o.base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (r.status === 429) { throttled++; await sleep(250); continue; }
      const j = (await r.json()) as T & { error?: string };
      if (r.status !== 200 || j.error) throw new Error(path + ' ' + r.status + ' ' + (j.error ?? ''));
      return j;
    }
    throw new Error(path + ': rate limited for too long');
  }
  type Turn = { messages: { kind: string; text?: string }[]; status: { x: number; y: number; z: number }; wait?: number };

  const t0 = Date.now();
  // accounts and characters
  const people = await pool(o.players, o.concurrency ?? 16, async (i) => {
    const { token } = await post<{ token: string }>('/api/account', {});
    const c = await post<{ id: string }>('/api/character', { token, name: 'Loader ' + letters(i) });
    return { token, id: c.id, i, dir: i % 4, pos: [0, 0, 0] as [number, number, number] };
  });
  // everyone wakes, then walks
  await pool(people.length, o.concurrency ?? people.length, async (k) => {
    const p = people[k]!;
    const first = await post<Turn>('/api/play', { token: p.token, character: p.id, seed: o.seed });
    p.pos = [first.status.x, first.status.y, first.status.z];
    let last = 0;
    for (let t = 0; t < o.turns; t++) {
      // a person types at most a few commands a second (the server's rate limit); keep under it
      const gap = (o.paceMs ?? 300) - (Date.now() - last);
      if (gap > 0) await sleep(gap);
      last = Date.now();
      const talk = o.talkEvery && t % o.talkEvery === o.talkEvery - 1;
      const input = talk ? 'say on my way ' + (t + 1) : t % 6 === 5 ? DIRS[(p.dir + 1) % 4]! : DIRS[p.dir]!;
      const s = performance.now();
      let r: Turn;
      try { r = await post<Turn>('/api/act', { token: p.token, character: p.id, seed: o.seed, input }); } catch (e) { errors.push((e as Error).message); continue; }
      times.push(performance.now() - s);
      if (!r.status || !Array.isArray(r.messages)) { errors.push('a turn came back without a status'); continue; }
      if (r.wait) { slowed++; await sleep(Math.min(r.wait, 2000)); }
      const said = r.messages.map((m) => m.text ?? '').join('\n');
      if (/blocks the way|can't go|no way/i.test(said)) p.dir = (p.dir + 1 + (t % 2)) % 4;
      p.pos = [r.status.x, r.status.y, r.status.z];
      if (t % 10 === 9) await post('/api/poll', { token: p.token, character: p.id, seed: o.seed }).catch((e: Error) => errors.push(e.message));
    }
  });
  const wallMs = Date.now() - t0;
  times.sort((a, b) => a - b);
  const q = (f: number) => Math.round(times[Math.min(times.length - 1, Math.floor(f * times.length))] ?? 0);
  const regions = new Set(people.map((p) => Math.floor(p.pos[0] / REGION) + ',' + Math.floor(p.pos[1] / REGION)));
  const report: LoadReport = {
    players: people.length, commands: times.length, errors, throttled, slowed,
    ms: { p50: q(0.5), p95: q(0.95), p99: q(0.99), max: Math.round(times[times.length - 1] ?? 0), mean: Math.round(times.reduce((a, b) => a + b, 0) / Math.max(1, times.length)) },
    wallMs, perSecond: Math.round((times.length / Math.max(1, wallMs)) * 1000), regions: regions.size,
    positions: Object.fromEntries(people.map((p) => [p.id, p.pos])),
  };
  o.log?.(`${report.players} players, ${report.commands} commands in ${(wallMs / 1000).toFixed(1)} s (${report.perSecond}/s), ` +
    `latency p50 ${report.ms.p50} ms, p95 ${report.ms.p95} ms, max ${report.ms.max} ms; ${report.regions} regions; ` +
    `${errors.length} errors, ${slowed} slowed, ${throttled} rate-limited`);
  return report;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** A name made of letters only (names may not hold digits). */
function letters(i: number): string { let s = ''; do { s = String.fromCharCode(97 + (i % 26)) + s; i = Math.floor(i / 26); } while (i > 0); return 'Q' + s; }
/** Run n jobs, at most `width` at once, keeping their results in order. */
async function pool<T>(n: number, width: number, job: (i: number) => Promise<T>): Promise<T[]> {
  const out: T[] = new Array(n);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(width, n) }, async () => { while (next < n) { const i = next++; out[i] = await job(i); } }));
  return out;
}
