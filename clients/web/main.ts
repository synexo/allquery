/**
 * Web client: a chat-like scroll of text and pictures over the Session
 * protocol. All world logic lives in the engine (in the page or on the
 * server); this file only shows messages and sends what the player types.
 */
import { renderPixels, PIXEL_W, PIXEL_H, type Message, type Session, type TurnResult } from '../../engine/index.js';
import { localSession, remoteSession, lastSeed } from './sessions.js';

const $ = (id: string) => document.getElementById(id)!;
const log = $('log'), scroller = $('scroll'), input = $('cmd') as HTMLInputElement;
const hist: string[] = [];
let hi = 0, busy = false;

function add(el: HTMLElement) { log.appendChild(el); }

function showMessage(m: Message) {
  if (m.kind === 'scene') {
    const fig = document.createElement('figure');
    fig.className = 'scene';
    const cv = document.createElement('canvas');
    cv.width = PIXEL_W; cv.height = PIXEL_H;
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', 'Picture of ' + m.caption);
    const buf = renderPixels(m.scene);
    cv.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(buf), PIXEL_W, PIXEL_H), 0, 0);
    const cap = document.createElement('figcaption');
    cap.textContent = m.caption;
    fig.append(cv, cap);
    add(fig);
    return;
  }
  const el = document.createElement(m.style === 'pre' ? 'pre' : 'p');
  const isOpening = m.style === 'title' && m.text.startsWith('You open your eyes, what next');
  el.className = 'msg ' + (isOpening ? 'open' : m.style);
  el.textContent = m.text;
  add(el);
}

function showQueries(qs: string[]) {
  if (!qs.length) return;
  const d = document.createElement('details');
  d.className = 'q';
  const s = document.createElement('summary');
  const uniq = [...new Set(qs)];
  s.textContent = 'What the world was asked (' + uniq.length + ')';
  const ol = document.createElement('ol');
  for (const q of uniq.slice(0, 12)) { const li = document.createElement('li'); li.textContent = q; ol.appendChild(li); }
  d.append(s, ol);
  add(d);
}

function showResult(r: TurnResult) {
  r.messages.forEach(showMessage);
  showQueries(r.queries);
  const st = r.status;
  $('where').textContent = st.woke ? st.region + ' · room ' + st.x + ', ' + st.y + (st.z ? ', ' + st.z : '') : 'Eyes closed';
  $('seedname').textContent = st.seed;
  $('gen').textContent = String(st.v);
  $('dc').textContent = st.changes ? 'Changes saved for this world: ' + st.changes + '.' : 'No changes yet.';
  const url = new URL(location.href);
  if (url.searchParams.get('seed') !== st.seed) { url.searchParams.set('seed', st.seed); history.replaceState(null, '', url); }
  scroller.scrollTop = scroller.scrollHeight;
}

let session: Session;

async function send(text: string) {
  if (busy) return;
  busy = true;
  const me = document.createElement('p');
  me.className = 'me';
  me.textContent = text;
  add(me);
  try { showResult(await session.send(text)); }
  catch (e) { showMessage({ kind: 'text', style: 'dim', text: 'The world did not answer (' + (e as Error).message + ').' }); }
  finally { busy = false; }
}

$('f').addEventListener('submit', (e) => {
  e.preventDefault();
  const t = input.value.trim();
  input.value = '';
  if (t) { hist.push(t); hi = hist.length; }
  void send(t || 'look');
});
input.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp' && hi > 0) { hi--; input.value = hist[hi]!; e.preventDefault(); }
  if (e.key === 'ArrowDown') { hi = Math.min(hist.length, hi + 1); input.value = hist[hi] || ''; e.preventDefault(); }
});
$('pad').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b?.dataset.c) void send(b.dataset.c); });

async function start() {
  const params = new URL(location.href).searchParams;
  const wantLocal = params.get('mode') === 'local';
  session = (!wantLocal && (await remoteSession())) || localSession();
  $('mode').textContent = session.where === 'server' ? 'on the server' : 'in this browser';
  showResult(await session.open(params.get('seed') || lastSeed()));
  input.focus({ preventScroll: true });
}
void start();
