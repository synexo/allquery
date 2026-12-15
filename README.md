# Allquery

One endless world computed from a seed, grown by data packs, never restarted.

Open a world by typing a seed. Walk, look, take, carve, search. Everything you see is computed from the seed;
everything you change is a small delta in the world's history. New packs add new things to the world without
changing anything anyone has already seen.

## Quickstart

You need [Node.js](https://nodejs.org/) 20 or newer (it comes with npm) and [git](https://git-scm.com/). The
same steps work on Windows (PowerShell or Command Prompt) and Linux (any shell).

1. Get the code and install what it needs:

   ```
   git clone https://github.com/synexo/allquery.git
   cd allquery
   npm ci
   ```

2. Build it and start the server:

   ```
   npm run build
   npm start
   ```

   The server says `Allquery server on http://127.0.0.1:8080/`. Leave it running; stop it with Ctrl+C.
   Worlds and saves are kept in `./data` (set `ALLQUERY_DATA` to keep them elsewhere, `PORT` for another port).

3. Play: open <http://localhost:8080> in a browser. You wake in a world straight away: type `look` or `help` and
   press Enter, or tap the suggestions. `seed <any word>` opens another world. The content wiki is at
   <http://localhost:8080/wiki/>.

4. Play on a phone on the same network: start the server so other devices can reach it, then open
   `http://<this computer's address>:8080` on the phone. `ipconfig` (Windows) or `hostname -I` (Linux) shows the
   address; on Windows, allow Node through the firewall on private networks when it asks.

   Linux:

   ```
   HOST=0.0.0.0 npm start
   ```

   Windows PowerShell:

   ```
   $env:HOST="0.0.0.0"
   npm start
   ```

   Windows Command Prompt:

   ```
   set HOST=0.0.0.0
   npm start
   ```

   To put it on the home screen, choose **Add to Home Screen** (iPhone, Safari) or **Install app** (Android,
   Chrome). Phones only install it as a full app, which also plays offline, when the page comes over `https://`;
   over plain `http://` on your network it is a home-screen shortcut. Native app builds are in
   `clients/app/README.md`.

5. If you change anything, run the checks first: `npm run check` (types, every test and a short bot run).

Without the server: `npm run dev` serves the page alone at <http://localhost:8000>, with the world running in
the browser.

## Sample play sessions

To see what playing looks like before installing anything, read the
[sample play sessions](https://synexo.github.io/allquery/samples/): test bots playing real worlds, turn by turn, with
the game's text and pictures as a player sees them. They are rebuilt with every merge to main (`npm run samples`).

## Content wiki

Every race, origin, role, kind of thing, creature, spell, law and the rest, with all their fields and links between
them, is listed in the [content wiki](wiki/README.md). It is written from the packs by `npm run wiki`, the tests
fail if it falls out of date, and every merge to main publishes it to GitHub Pages. The running server also shows
it at `/wiki/`.

## What's where

- `engine/` the world, in TypeScript with no DOM (browsers, server, later apps)
- `systems/` rules that read the packs
- `packs/` the content, as JSON with schemas in `schemas/`
- `server/` the Node server: clock, secret key, saves, operator tools
- `clients/web/` the web client: a chat-like scroll of text and pictures
- `tests/` unit, regression (snapshots, golden hashes, seed sweeps) and simulated play
- `recipes/` how to grow the world: start with `recipes/add-psionics.md`

Read CLAUDE.md before changing anything, SECURITY.md for what is public and secret, GAPS.md for what's missing,
CHANGELOG.md for what changed.
