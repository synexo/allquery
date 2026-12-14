/**
 * Web client: a chat-like scroll of text and pictures over the Session
 * protocol. All world logic lives in the engine (in the page or on the
 * server); this file only shows messages and sends what the player types.
 */
import { renderScene, renderArt, artKit, animates, PIXEL_W, PIXEL_H, type Message, type Session, type TurnResult, type Scene4 } from '../../engine/index.js';
import { localSession, remoteSession, sharedSession, hello, lastSeed, registry } from './sessions.js';
import { loadSettings, saveSettings, applySettings, cue, CHOICES, type Settings } from './settings.js';

const $ = (id: string) => document.getElementById(id)!;
const log = $('log'), scroller = $('scroll'), input = $('cmd') as HTMLInputElement;
const hist: string[] = [];
let hi = 0, busy = false;
let settings: Settings = loadSettings();
applySettings(settings);

function add(el: HTMLElement) { log.appendChild(el); }

const kit = artKit(registry);

/** Light animation: only the newest scene moves, a few frames a second, and never when motion is reduced. */
let animation: { stop(): void } | null = null;
const reduceMotion = () => settings.motion === 'reduced' || (settings.motion === 'system' && matchMedia('(prefers-reduced-motion: reduce)').matches);
function animate(cv: HTMLCanvasElement, sc: Scene4) {
  animation?.stop();
  animation = null;
  if (reduceMotion() || !animates(sc, kit)) return;
  const ctx = cv.getContext('2d')!;
  let frame = 0;
  const timer = setInterval(() => {
    if (!cv.isConnected || reduceMotion()) { clearInterval(timer); return; }
    frame = (frame + 1) % 840;
    ctx.putImageData(new ImageData(new Uint8ClampedArray(renderScene(sc, kit, { frame })), PIXEL_W, PIXEL_H), 0, 0);
  }, 250);
  animation = { stop: () => clearInterval(timer) };
}

function figure(cls: string, alt: string, caption: string | null, draw: (() => HTMLCanvasElement) | null) {
  const fig = document.createElement('figure');
  fig.className = cls;
  if (settings.pictures === 'words' || !draw) {
    const p = document.createElement('p');
    p.className = 'alt';
    p.textContent = alt;
    fig.append(p);
  } else {
    const cv = draw();
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', alt);
    fig.append(cv);
  }
  if (caption) { const cap = document.createElement('figcaption'); cap.textContent = caption; fig.append(cap); }
  add(fig);
}

function showMessage(m: Message) {
  if (m.kind === 'scene') {
    figure('scene', m.alt || 'Picture of ' + m.caption, m.caption, () => {
      const cv = document.createElement('canvas');
      cv.width = PIXEL_W; cv.height = PIXEL_H;
      const sc = m.scene as Scene4;
      cv.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(renderScene(sc, kit)), PIXEL_W, PIXEL_H), 0, 0);
      animate(cv, sc);
      return cv;
    });
    return;
  }
  if (m.kind === 'art') {
    figure('art ' + m.art.view, m.alt, null, () => {
      const pic = renderArt(m.art, kit);
      const cv = document.createElement('canvas');
      cv.width = pic.w; cv.height = pic.h;
      cv.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(pic.d), pic.w, pic.h), 0, 0);
      return cv;
    });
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

/**
 * Where the server is: this page's own server, or one named by an app wrapper (config.js, written at build) or by
 * ?server=https://... (kept for next time). Phone apps wrap this same page (clients/app), so they play the same.
 */
function serverBase(params: URLSearchParams): string {
  const given = params.get('server');
  try { if (given !== null) localStorage.setItem('allquery.server', given); } catch { /* private mode */ }
  let b = given ?? (() => { try { return localStorage.getItem('allquery.server'); } catch { return null; } })() ?? (window as { ALLQUERY?: { server?: string } }).ALLQUERY?.server ?? '';
  b = b.trim().replace(/\/+$/, '');
  return /^https?:\/\/[^\s]+$/.test(b) ? b : '';
}

async function start() {
  const params = new URL(location.href).searchParams;
  const mode = params.get('mode');
  const base = serverBase(params);
  const h = mode === 'local' ? null : await hello(base);
  session = !h ? localSession() : h.shared && mode !== 'solo' ? sharedSession(base) : ((await remoteSession(base)) ?? localSession());
  // installable and offline (production builds): the page and the engine are kept for when there's no network
  if ((window as { ALLQUERY?: { offline?: boolean } }).ALLQUERY?.offline && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* plays without it */ });
  }
  $('mode').textContent = session.where === 'shared' ? 'shared with others on the server' : session.where === 'server' ? 'on the server' : 'in this browser';
  showResult(await session.open(params.get('seed') || lastSeed()));
  input.focus({ preventScroll: true });
  // Shared worlds: what others say and do arrives every few seconds, between turns.
  if (session.poll) {
    setInterval(async () => {
      if (busy || document.hidden) return;
      try {
        const m = await session.poll!();
        if (m.length) { m.forEach(showMessage); scroller.scrollTop = scroller.scrollHeight; }
      } catch { /* the next poll tries again */ }
    }, 4000);
  }
}
void start();
