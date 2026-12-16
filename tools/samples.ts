/**
 * Sample play sessions: bots from tools/sim.ts play real worlds, and every turn is written out as a page that reads
 * like the web client (the command, then the text and pictures the game sent back), so people can see what playing
 * looks like before they install anything.
 *
 * The runs are deterministic (fixed seeds, the sim's manual clock, bots seeded from the seed), so the pages change
 * only when the game does. Each sample plays `played` turns and shows the liveliest `shown` of them (the most
 * different commands, not counting steps, and the fewest fumbles), always after the opening turn, so a page isn't a hundred steps through a meadow.
 *
 *   npm run samples                     # into ./samples
 *   npm run samples -- --out _site/samples
 *
 * The site build (.github/workflows/wiki.yml) runs this on every merge to main and publishes the pages beside the
 * wiki. To change what is shown, edit SAMPLES below.
 */
import { createHash } from 'node:crypto';
import { loadRegistry } from './packs.js';
import { systems } from '../systems/index.js';
import { simulate } from './sim.js';
import { encodePng } from './png.js';
import { renderScene, renderArt, artKit, PIXEL_W, PIXEL_H, type Message, type TurnResult, type Scene4 } from '../engine/index.js';

export interface SampleDef {
  /** File name of the page (no extension). */
  slug: string;
  title: string;
  /** One or two sentences on who is playing and what to look for. */
  blurb: string;
  seed: string;
  /** A bot from BOTS in tools/sim.ts. */
  bot: string;
  /** Turns played, and how many of them the page shows. */
  played: number;
  shown: number;
  /** The world hour the session starts at, so the pages show different times of day. */
  hour: number;
}

/** What each page's blurb promises, as commands its window should hold (round 7). The window is chosen to hold them, and the review checks it does. */
export const PROMISES: Record<string, [string, RegExp][]> = {
  'market-day': [['selling', /^sell\b/i], ['buying', /^buy\b/i], ['loading freight', /^load\b/i]],
  'court-and-companions': [['tongues', /^(?:learn|study|tongues)\b/i], ['brews', /^(?:brews?|drink|mix)\b/i], ['the court', /^(?:court|petition|stand|honours)\b/i]],
  'a-working-life': [['work', /^(?:work|job)\b/i], ['talk', /^(?:talk|ask)\b/i], ['sleep', /^(?:sleep|rest)\b/i]],
  'gods-and-spells': [['spells', /^(?:learn|cast|spells)\b/i], ['prayer', /^pray\b/i]],
  'going-down': [['the way to a dungeon', /^where is\b/i], ['going down', /^(?:go )?d(?:own)?$/i], ['a fight', /^(?:attack|fight|hit)\b/i]],
  'making-a-start': [['searching', /^search\b/i], ['asking the way', /^where is\b/i], ['work', /^(?:work|job)\b/i]],
};

/** The sessions on the site. Change a seed or a bot here to get a fresh adventure. */
export const SAMPLES: SampleDef[] = [
  { slug: 'first-hour', title: 'A first hour', seed: 'allquery-1', bot: 'guided', played: 100, shown: 100, hour: 8,
    blurb: 'A newcomer who reads only the text, follows the tips and taps the suggestions, starting out in a steam-age town.' },
  { slug: 'making-a-start', title: 'Making a start', seed: 'river', bot: 'adventurer', played: 400, shown: 100, hour: 10,
    blurb: 'A goal-driven player on the edge of a cyberpunk country: searching for supplies, asking the way to town and looking for work.' },
  { slug: 'market-day', title: 'Market day', seed: 'spice', bot: 'trader', played: 400, shown: 100, hour: 12,
    blurb: 'A trader in a rain-soaked neon sprawl who gathers what they find, sells it in town, buys from passing merchants and loads freight.' },
  { slug: 'a-working-life', title: 'A working life', seed: 'violet', bot: 'worker', played: 400, shown: 100, hour: 7,
    blurb: 'A worker in a walled scrap town of the wastes who takes jobs, talks to the locals, sleeps it off and saves for a house.' },
  { slug: 'gods-and-spells', title: 'Gods and spells', seed: 'lantern', bot: 'mage', played: 400, shown: 100, hour: 19,
    blurb: 'A would-be mage in the nuclear wastes, at nightfall, who learns spells, prays to the gods and casts.' },
  { slug: 'going-down', title: 'Going down', seed: 'copper', bot: 'delver', played: 400, shown: 100, hour: 15,
    blurb: 'A delver in a sword-and-sorcery land who asks the way to a dungeon, loots what they find and fights what they meet.' },
  { slug: 'just-tapping', title: 'Just tapping', seed: 'moss', bot: 'tapper', played: 400, shown: 100, hour: 9,
    blurb: 'A player who types nothing and only taps the command the game offers after every turn, to show how far that alone goes.' },
  { slug: 'court-and-companions', title: 'Court and companions', seed: 'beacon', bot: 'courtier', played: 100, shown: 100, hour: 17,
    blurb: 'A would-be courtier on a pirate coast who roams the harbour town and its wilds, learns the tongues there and tries brews.' },
];

export interface Turn { n: number; input: string; result: TurnResult }

const MOVE = /^(?:go\s+)?(?:n|s|e|w|u|d|north|south|east|west|up|down)$/i;
/** Answers that mean the bot fumbled (a word picked out of the scenery, a command half typed): a page with many is no fun. */
const FUMBLE = /^(?:You see no |You aren't carrying |I don't know the word|What do you mean|\w+ what\?$|Convert how much|You have no home here)/;
const fumbled = (t: Turn) => t.result.messages.some((m) => m.kind === 'text' && FUMBLE.test(m.text));
/** Someone speaks: a person's words, not just that they are here. */
const talked = (t: Turn) => t.result.messages.some((m) => m.kind === 'text' && m.style === 'npc' && !/ is here\.$| is waiting /.test(m.text));
/** Something happens: an event, coin changing hands, a fight, something learned or made. */
const happened = (t: Turn) => t.result.messages.some((m) => m.kind === 'text' && (m.style === 'event' || /\b(?:coin|coins|you (?:buy|sell|earn|learn|make|strike|hit|kill|tame|cast|pray)|wages?|bounty|you take on)\b/i.test(m.text)));
/** A view too dark to see anything in. */
const dark = (t: Turn) => t.result.messages.some((m) => m.kind === 'text' && /too dark to see|pitch dark|can't see a thing/i.test(m.text));

/**
 * The window of `shown` turns (after the opening) that shows the most of the game: the most kinds of command,
 * people talking, things happening and new places, with few fumbles, dark views or walks back and forth.
 */
export function liveliest(turns: Turn[], shown: number, promised: RegExp[] = []): number {
  const rest = turns.length - 1;
  if (rest <= shown) return 1;
  let best = 1, bestScore = -Infinity;
  for (let s = 1; s + shown <= turns.length; s++) {
    const win = turns.slice(s, s + shown);
    const verbs = new Set(win.map((t) => t.input.split(/\s+/)[0]!.toLowerCase()));
    // distinct commands, so a bot repeating the same few things in a loop doesn't look lively
    const acts = new Set(win.map((t) => t.input.trim().toLowerCase()).filter((i) => !MOVE.test(i)));
    const places = new Set(win.map((t) => t.result.status.x + ',' + t.result.status.y + ',' + t.result.status.z));
    const steps = win.filter((t) => MOVE.test(t.input.trim())).length;
    const score = acts.size + 2 * verbs.size - 3 * win.filter(fumbled).length + 2 * win.filter(talked).length
      + 2 * win.filter(happened).length - 2 * win.filter(dark).length + places.size - steps - Math.max(0, steps - 2 * places.size)
      // round 7: a window that shows what the blurb promises (a trader selling, a delver going down) wins over one that doesn't
      + 25 * promised.filter((re) => win.some((t) => re.test(t.input.trim()) && !fumbled(t))).length;
    if (score > bestScore) { best = s; bestScore = score; }
  }
  return best;
}

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The client's colours and type, cut down to what a read-only page needs; narrow screens first. */
const CSS = `:root{color-scheme:dark;--bg:#13201a;--panel:#0d1612;--ink:#ece6d2;--dim:#9fb3a2;--moss:#8fc46a;--accent:#ff8a5c;--line:#2a3a31;--npc:#f2c98a;--me:#2c3a2f}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 ui-monospace,"IBM Plex Mono",Menlo,Consolas,monospace;-webkit-text-size-adjust:100%}
header,main,footer{max-width:760px;margin:0 auto;padding:12px max(14px,3vw)}
header{border-bottom:1px solid var(--line);padding-top:calc(12px + env(safe-area-inset-top))}
h1{font:700 24px/1.15 system-ui,sans-serif;margin:4px 0 6px}
h2{font:700 18px/1.2 system-ui,sans-serif;margin:0 0 4px}
a{color:var(--moss)}
.crumb{font-size:13px}
.meta,.blurb{color:var(--dim);font-size:13px;margin:4px 0}
.blurb{color:var(--ink);font-size:14px}
#log{display:flex;flex-direction:column;gap:6px}
.msg{margin:0;max-width:68ch;overflow-wrap:anywhere}
.msg.title{color:var(--moss);font-weight:600;margin-top:6px}
.msg.dim,.msg.exits{color:var(--dim)}
.msg.npc,.msg.event{color:var(--npc)}
.msg.event{font-style:italic}
.msg.hint{color:var(--moss);font-size:14px}
.msg.hint::before{content:"Tip: ";font-weight:600}
.msg.suggest{color:var(--dim)}
.msg.open{font:600 20px/1.3 system-ui,sans-serif;margin:8px 0}
pre.msg{color:var(--moss);font:14px/1.15 ui-monospace,Menlo,Consolas,"DejaVu Sans Mono",monospace;overflow-x:auto}
.me{align-self:flex-end;background:var(--me);color:var(--accent);border-radius:14px 14px 4px 14px;padding:6px 12px;margin:14px 0 2px;max-width:85%;overflow-wrap:anywhere}
.me small{color:var(--dim);margin-right:8px}
.opts{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 6px}
.opts span{font-size:13px;border:1px solid var(--moss);border-radius:999px;padding:4px 10px}
.same{align-self:flex-start;color:var(--dim);font-size:12px;margin:2px 0 6px}
.same a{color:inherit}
.me small a{color:inherit;text-decoration:none}
.gap{align-self:center;color:var(--dim);font-size:13px;margin:16px 0 4px;border-top:1px dashed var(--line);padding-top:8px;width:100%;text-align:center}
figure{margin:6px 0;align-self:flex-start}
figure img{display:block;image-rendering:pixelated;border-radius:10px;background:#000;box-shadow:0 0 0 1px var(--line);height:auto}
figure.scene{width:min(100%,384px)}
figure.scene img,figure.map img{width:100%}
figure.map{width:min(100%,384px)}
.maps{display:flex;flex-wrap:wrap;gap:10px;align-items:center;align-self:flex-start;max-width:100%}
.maps figure,.maps pre{margin:0}
.maps figure.map{width:min(60%,288px)!important}
figure.closeup img,figure.portrait img{width:144px}
figcaption{font-size:12px;color:var(--dim);margin-top:4px}
details{font-size:13px;color:var(--dim);margin-top:4px}
summary{cursor:pointer}
.cards{list-style:none;padding:0;margin:0;display:grid;gap:14px}
.cards li{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:12px;display:flex;gap:12px;align-items:flex-start}
.cards img{width:128px;flex:0 0 auto;image-rendering:pixelated;border-radius:8px}
@media(max-width:480px){.cards li{flex-direction:column}.cards img{width:100%}}
table{border-collapse:collapse;font-size:13px;width:100%;margin:8px 0}th,td{border-bottom:1px solid var(--line);padding:4px 6px;text-align:left;vertical-align:top}th{color:var(--dim);font-weight:600}.wrap{overflow-x:auto}
footer{color:var(--dim);font-size:12px;border-top:1px solid var(--line);padding-bottom:calc(16px + env(safe-area-inset-bottom))}`;

export function page(title: string, body: string): string {
  return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
    + '<meta name="theme-color" content="#13201a"><title>' + esc(title) + '</title><style>' + CSS + '</style></head><body>\n' + body + '\n</body></html>\n';
}

/** Draws pictures once each, named by their bytes, so a scene seen twice is one file. */
export class Pictures {
  readonly files = new Map<string, Buffer>();
  constructor(private kit: ReturnType<typeof artKit>) {}
  private put(w: number, h: number, d: Uint8ClampedArray | number[]): { src: string; w: number; h: number } {
    const png = encodePng(w, h, d instanceof Uint8ClampedArray ? d : new Uint8ClampedArray(d));
    const name = 'img/' + createHash('sha1').update(png).digest('hex').slice(0, 16) + '.png';
    this.files.set(name, png);
    return { src: name, w, h };
  }
  scene(sc: Scene4) { return this.put(PIXEL_W, PIXEL_H, renderScene(sc, this.kit)); }
  art(spec: Parameters<typeof renderArt>[0]) { const p = renderArt(spec, this.kit); return this.put(p.w, p.h, p.d); }
}

export function messageHtml(m: Message, pics: Pictures): string {
  if (m.kind === 'scene') {
    const p = pics.scene(m.scene as Scene4);
    return `<figure class="scene"><img src="${p.src}" width="${p.w}" height="${p.h}" alt="${esc(m.alt || 'Picture of ' + m.caption)}" loading="lazy"><figcaption>${esc(m.caption)}</figcaption></figure>`;
  }
  if (m.kind === 'art') {
    const p = pics.art(m.art);
    const wide = m.art.view === 'map' ? ` style="width:min(100%,${Math.min(384, p.w * 4)}px)"` : '';
    return `<figure class="${esc(m.art.view)}"${wide}><img src="${p.src}" width="${p.w}" height="${p.h}" alt="${esc(m.alt)}" loading="lazy"></figure>`;
  }
  const isOpening = m.style === 'title' && m.text.startsWith('You open your eyes, what next');
  const tag = m.style === 'pre' ? 'pre' : 'p';
  let out = `<${tag} class="msg ${isOpening ? 'open' : esc(m.style)}"${m.style === 'pre' ? ' aria-hidden="true"' : ''}>${esc(m.text)}</${tag}>`;
  if (m.options?.length) out += '<div class="opts" aria-label="Suggestions">' + m.options.map((o) => '<span>' + esc(o) + '</span>').join('') + '</div>';
  return out;
}

/** How much a view shows besides the land: people and creatures most, then a town, then things. */
function sightsOf(sc: Scene4): number {
  const a = sc.art4;
  if (!a || (a as { dark?: boolean }).dark) return 0;
  return (a.person ? 4 : 0) + a.creatures.length * 4 + (a.town ? 3 : 0) + a.travellers.length * 2 + Math.min(4, a.things.length);
}

export interface BuiltSample { def: SampleDef; html: string; thumb: string | null; from: number; to: number; genre: string | null; places: number; turns: Turn[]; shown: Turn[] }

/** Plays one sample and writes its page. */
async function buildSample(def: SampleDef, reg: ReturnType<typeof loadRegistry>, pics: Pictures, ref: string, botSeed?: number): Promise<BuiltSample> {
  const turns: Turn[] = [];
  const report = await simulate({ registry: reg, systems, seed: def.seed, bot: def.bot, turns: def.played, heed: true, startHour: def.hour, ...(botSeed !== undefined ? { botSeed } : {}), record: (n, input, result) => { turns.push({ n, input, result }); } });
  if (report.failures.length) throw new Error('Sample "' + def.slug + '" broke the game: ' + report.failures.join('; '));
  const start = liveliest(turns, def.shown, (PROMISES[def.slug] ?? []).map(([, re]) => re));
  const shown = start === 1 ? turns.slice(0, def.shown) : [turns[0]!, ...turns.slice(start, start + def.shown)];
  let thumb: string | null = null, genre: string | null = null;
  const places = new Set<string>();
  const parts: string[] = [];
  // the same view twice in a row is shown once, and the index shows the busiest view, not the first
  let lastView = null as { src: string; turn: number } | null, best = -1;
  for (const t of shown) {
    if (t.n === start && start > 1) parts.push(`<p class="gap">${start - 1} turns later</p>`);
    const s = t.result.status;
    places.add(s.x + ',' + s.y + ',' + s.z);
    parts.push(`<p class="me" id="t${t.n + 1}"><small><a href="#t${t.n + 1}">${t.n + 1}</a></small>${esc(t.input)}</p>`);
    const msgs = t.result.messages;
    for (let i = 0; i < msgs.length; i++) {
      const m = msgs[i]!;
      // a map's picture and its text grid side by side, and the key and the line under it below both
      const next = msgs[i + 1];
      if (m.kind === 'art' && m.art.view === 'map' && next?.kind === 'text' && next.style === 'pre') {
        parts.push('<div class="maps">' + messageHtml(m, pics) + messageHtml(next, pics) + '</div>');
        i++;
        continue;
      }
      if (m.kind === 'scene') {
        const sc = m.scene as Scene4, src = pics.scene(sc).src;
        genre ??= sc.art4?.genre ?? null;
        const busy = sightsOf(sc);
        if (busy > best && (t.n >= start || !thumb)) { best = busy; thumb = src; }
        if (lastView?.src === src) { parts.push(`<p class="same"><a href="#t${lastView.turn}">The same view as turn ${lastView.turn}</a>: ${esc(m.caption)}</p>`); continue; }
        lastView = { src, turn: t.n + 1 };
      }
      parts.push(messageHtml(m, pics));
    }
  }
  const genreName = genre ? (reg.get<{ name?: string } & import('../engine/packs.js').Entry>('genres', genre)?.name ?? genre) : null;
  const last = shown[shown.length - 1]!.n;
  const span = start > 1 ? `the opening turn and turns ${start + 1} to ${last + 1} of ${def.played}` : `turns 1 to ${last + 1}` + (def.played > last + 1 ? ` of ${def.played}` : '');
  const html = page(def.title + ' - Allquery sample session', `<header><p class="crumb"><a href="index.html">All sample sessions</a></p>
<h1>${esc(def.title)}</h1>
<p class="blurb">${esc(def.blurb)}</p>
<p class="meta">World seed <b>${esc(def.seed)}</b>${genreName ? ' · ' + esc(genreName) : ''} · ${esc(span)} · played by the <b>${esc(def.bot)}</b> test bot</p>
<details><summary>About this page</summary><p>A test bot played this through the same commands a player types, and this is exactly what the game sent back: the text, the tips, the suggestions (shown as chips, which a player can tap) and the pictures. The bot's commands are on the right, numbered by turn. To visit this world yourself, type <b>seed ${esc(def.seed)}</b> in the game.</p></details>
</header>
<main id="log">
${parts.join('\n')}
</main>
<footer>Made by <code>npm run samples</code> from Allquery ${esc(ref)}. <a href="index.html">More sample sessions</a></footer>`);
  return { def, html, thumb, from: start, to: last, genre: genreName, places: places.size, turns, shown };
}

/** Plays every sample and returns the site's files (pages, the index and the pictures) by path. */
export async function buildSamples(opts: { ref?: string; only?: string[]; runs?: BuiltSample[]; botSeed?: number; rounds?: string | false; roundTurns?: number } = {}): Promise<Map<string, string | Buffer>> {
  const reg = loadRegistry();
  const pics = new Pictures(artKit(reg));
  const ref = opts.ref ?? 'dev';
  const out = new Map<string, string | Buffer>();
  const built: BuiltSample[] = [];
  for (const def of SAMPLES.filter((d) => !opts.only?.length || opts.only.includes(d.slug))) {
    const b = await buildSample(def, reg, pics, ref, opts.botSeed);
    built.push(b);
    opts.runs?.push(b);
    out.set(def.slug + '.html', b.html);
  }
  // the destiny review rounds (tools/rounds.ts): the Destiny run and each round's results
  const { buildRounds } = await import('./rounds.js');
  const rounds = opts.rounds === false || (opts.only?.length && opts.rounds === undefined) ? { files: new Map<string, string>(), links: [] } : await buildRounds(reg, pics, ref, opts.rounds, opts.roundTurns);
  for (const [k, v] of rounds.files) out.set(k, v);
  const roundList = rounds.links.length ? `<h2>Destinies</h2>
<p class="blurb">Each round, a player who only taps sets their heart on a destiny (Power, Skill, Lineage, Wealth, Renown or Artistry) and plays about a week of game time.</p>
<ul class="rounds">${rounds.links.map((l) => `<li><a href="${esc(l.href)}">${esc(l.title)}</a>: ${esc(l.blurb)}</li>`).join('\n')}</ul>
<h2>Sample sessions</h2>` : '';
  const cards = built.map((b) => `<li>${b.thumb ? `<img src="${b.thumb}" alt="" width="${PIXEL_W}" height="${PIXEL_H}" loading="lazy">` : ''}<div><h2><a href="${esc(b.def.slug)}.html">${esc(b.def.title)}</a></h2>
<p class="blurb">${esc(b.def.blurb)}</p><p class="meta">${b.genre ? esc(b.genre) + ' · ' : ''}${b.def.shown} turns · ${b.places} places</p></div></li>`).join('\n');
  out.set('index.html', page('Allquery: sample play sessions', `<header><p class="crumb"><a href="../index.html">Allquery content wiki</a></p>
<h1>What playing Allquery looks like</h1>
<p class="blurb">Allquery is one endless world computed from a seed: you type what you want to do, and the world answers in words and small pictures. Each page below is a real session, played by one of the game's test bots and shown exactly as the game answered it.</p>
</header>
<main>${roundList}<ul class="cards">
${cards}
</ul></main>
<footer>Made by <code>npm run samples</code> from Allquery ${esc(ref)}. The sessions are replayed from fixed seeds, so they change only when the game does.</footer>`));
  for (const [k, v] of pics.files) out.set(k, v);
  return out;
}
