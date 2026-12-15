/**
 * The operator console page (stage 15): a thin page over POST /api/op (server/console.ts). It shows what the
 * server sends and invents nothing. The token stays in this tab (sessionStorage) and goes only in the
 * Authorization header.
 */
declare global { interface Window { ALLQUERY?: { server?: string } } }

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const base = (window.ALLQUERY?.server ?? '').replace(/\/$/, '');
const KEY = 'allquery-operator-token';
let token = sessionStorage.getItem(KEY) ?? '';

function status(s: string, bad = false) { const el = $('status'); el.textContent = s; el.classList.toggle('bad', bad); }

async function call(body: Record<string, unknown>): Promise<Record<string, unknown> | null> {
  status('Working…');
  try {
    const r = await fetch(base + '/api/op', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify(body) });
    const j = await r.json() as Record<string, unknown>;
    if (r.status === 401) { signOut(); status(String(j.error ?? 'Not signed in.'), true); return null; }
    if (j.error) { status(String(j.error), true); return null; }
    status('Done.');
    return j;
  } catch (e) { status('The server didn\'t answer: ' + (e as Error).message, true); return null; }
}

const seed = () => ($('seed') as HTMLSelectElement).value;
function show(v: unknown) { $('players').replaceChildren(); $('out').textContent = JSON.stringify(v, null, 2); }

async function worlds() {
  const r = await call({ action: 'worlds' });
  if (!r) return;
  $('who').textContent = 'Signed in as ' + String(r.operator);
  const sel = $('seed') as HTMLSelectElement, was = sel.value;
  sel.replaceChildren(...(r.worlds as { seed: string; online: number; loaded: boolean }[]).map((w) => {
    const o = document.createElement('option');
    o.value = w.seed;
    o.textContent = w.seed + (w.loaded ? ' (' + w.online + ' online)' : '');
    return o;
  }));
  if (was) sel.value = was;
  if (!sel.options.length) status('No shared world has been played on this server yet.');
}

function players(list: { id: string; name: string; online: boolean; pos: number[] | null; turn: number; frozen: boolean }[]) {
  const t = document.createElement('table');
  const head = t.createTHead().insertRow();
  for (const h of ['Name', 'Id', 'Online', 'Where', 'Turns', 'Frozen', '']) { const th = document.createElement('th'); th.textContent = h; head.append(th); }
  const tb = t.createTBody();
  for (const p of list) {
    const tr = tb.insertRow();
    for (const v of [p.name, p.id, p.online ? 'yes' : '', p.pos ? p.pos.join(',') : '', String(p.turn), p.frozen ? 'frozen' : '']) tr.insertCell().textContent = v;
    const td = tr.insertCell();
    for (const [label, action] of [['freeze', p.frozen ? 'unfreeze' : 'freeze'], ['move', 'move'], ['log', 'log']] as const) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label === 'freeze' ? action : label;
      b.setAttribute('aria-label', b.textContent + ' ' + p.name);
      b.onclick = () => {
        if (action === 'log') { ($('log-player') as HTMLInputElement).value = p.id; $('log-form').dispatchEvent(new Event('submit', { cancelable: true })); return; }
        ($('action') as HTMLSelectElement).value = action; ($('target') as HTMLInputElement).value = p.id; fields(); ($('reason') as HTMLInputElement).focus();
      };
      td.append(b);
    }
  }
  $('out').textContent = '';
  $('players').replaceChildren(t);
}

/** Show only the fields the chosen change takes. */
function fields() {
  const a = ($('action') as HTMLSelectElement).value;
  $('to-l').classList.toggle('hide', a !== 'move');
  $('voice-l').classList.toggle('hide', a !== 'live');
  $('text-l').classList.toggle('hide', a !== 'live' && a !== 'replace');
  $('target-l').classList.toggle('hide', a === 'live');
  ($('target') as HTMLInputElement).placeholder = a === 'revert-since' ? '2026-12-14T06:00:00Z' : a === 'revert' || a === 'hide' || a === 'replace' ? 'delta id' : 'player id';
}

function signOut() {
  token = ''; sessionStorage.removeItem(KEY);
  $('console').classList.add('hide'); $('signin').classList.remove('hide');
  $('who').textContent = 'Not signed in';
}
async function signIn() {
  $('signin').classList.add('hide'); $('console').classList.remove('hide');
  await worlds();
}

$('signin-form').addEventListener('submit', (e) => {
  e.preventDefault();
  token = ($('token') as HTMLInputElement).value.trim();
  ($('token') as HTMLInputElement).value = '';
  sessionStorage.setItem(KEY, token);
  void signIn();
});
$('signout').onclick = signOut;
$('refresh').onclick = () => void worlds();
for (const b of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-read]'))) b.onclick = async () => {
  const action = b.dataset.read!;
  const r = await call({ action, seed: seed() });
  if (!r) return;
  if (action === 'players') players(r.players as Parameters<typeof players>[0]);
  else { const { operator: _o, ...rest } = r; show(rest); }
};
$('inspect-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const r = await call({ action: 'inspect', seed: seed(), target: ($('inspect-at') as HTMLInputElement).value });
  if (r) { const { operator: _o, ...rest } = r; show(rest); }
});
$('log-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const r = await call({ action: 'log', seed: seed(), player: ($('log-player') as HTMLInputElement).value, op: ($('log-op') as HTMLInputElement).value, limit: Number(($('log-limit') as HTMLInputElement).value) });
  if (r) { const { operator: _o, ...rest } = r; show(rest); }
});
$('action').addEventListener('change', fields);
$('change-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const v = (id: string) => ($(id) as HTMLInputElement).value.trim();
  const body = { action: v('action'), seed: seed(), target: v('target'), to: v('to'), voice: v('voice'), text: v('text'), reason: v('reason') };
  if (!confirm('Do "' + body.action + '" in world ' + body.seed + (body.target ? ' to ' + body.target : '') + '? It is logged as yours.')) return;
  const r = await call(body);
  if (r) { const { operator: _o, ...rest } = r; show(rest); ($('reason') as HTMLInputElement).value = ''; }
});

fields();
if (token) void signIn();
export {};
