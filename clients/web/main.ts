/**
 * Web client: a chat-like scroll of text and pictures over the Session
 * protocol. All world logic lives in the engine (in the page or on the
 * server); this file only shows messages and sends what the player types.
 */
import { renderPixels, PIXEL_W, PIXEL_H, type Message, type Session, type TurnResult } from '../../engine/index.js';
import { localSession, remoteSession, lastSeed } from './sessions.js';
import { loadSettings, saveSettings, applySettings, cue, CHOICES, type Settings } from './settings.js';

const $ = (id: string) => document.getElementById(id)!;
const log = $('log'), scroller = $('scroll'), input = $('cmd') as HTMLInputElement;
const hist: string[] = [];
let hi = 0, busy = false;
let settings: Settings = loadSettings();
applySettings(settings);

function add(el: HTMLElement) { log.appendChild(el); }

function showMessage(m: Message) {
  if (m.kind === 'scene') {
    const fig = document.createElement('figure');
    fig.className = 'scene';
    const alt = m.alt || 'Picture of ' + m.caption;
    if (settings.pictures === 'words') {
      const p = document.createElement('p');
      p.className = 'alt';
      p.textContent = alt;
      fig.append(p);
    } else {
      const cv = document.createElement('canvas');
      cv.width = PIXEL_W; cv.height = PIXEL_H;
      cv.setAttribute('role', 'img');
      cv.setAttribute('aria-label', alt);
      const buf = renderPixels(m.scene);
      cv.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(buf), PIXEL_W, PIXEL_H), 0, 0);
      fig.append(cv);
    }
    const cap = document.createElement('figcaption');
    cap.textContent = m.caption;
    fig.append(cap);
    add(fig);
    return;
  }
  if (m.style === 'title') cue('place', settings);
  else if (m.style === 'npc') cue('speech', settings);
  else if (m.style === 'event') cue('event', settings);
  const el = document.createElement(m.style === 'pre' ? 'pre' : 'p');
  const isOpening = m.style === 'title' && m.text.startsWith('You open your eyes, what next');
  el.className = 'msg ' + (isOpening ? 'open' : m.style);
  el.textContent = m.text;
  if (m.style === 'pre') el.setAttribute('aria-hidden', 'true');
  add(el);
  if (m.options?.length) {
    const row = document.createElement('div');
    row.className = 'opts';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', 'Suggestions');
    for (const o of m.options) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = o;
      b.addEventListener('click', () => void send(o));
      row.appendChild(b);
    }
    add(row);
  }
}

/** The settings dialog: built from CHOICES so a new setting needs no new markup. */
function buildSettings() {
  const dlg = $('settings') as HTMLDialogElement, body = $('settings-body');
  body.textContent = '';
  for (const ch of CHOICES) {
    const fs = document.createElement('fieldset');
    const lg = document.createElement('legend');
    lg.textContent = ch.label;
    fs.appendChild(lg);
    for (const [value, label] of ch.options) {
      const id = 'set-' + ch.key + '-' + value;
      const inp = document.createElement('input');
      inp.type = 'radio'; inp.name = ch.key; inp.value = value; inp.id = id;
      inp.checked = String(settings[ch.key]) === value;
      inp.addEventListener('change', () => {
        settings = { ...settings, [ch.key]: value === 'true' ? true : value === 'false' ? false : value } as Settings;
        saveSettings(settings);
        applySettings(settings);
      });
      const lab = document.createElement('label');
      lab.htmlFor = id;
      lab.textContent = label;
      fs.append(inp, lab);
    }
    body.appendChild(fs);
  }
  $('open-settings').addEventListener('click', () => dlg.showModal());
  $('close-settings').addEventListener('click', () => dlg.close());
}
buildSettings();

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
  $('cmd').focus({ preventScroll: true });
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
