# Allquery

One endless world computed from a seed, grown by data packs, never restarted.

Open a world by typing a seed. Walk, look, take, carve, search. Everything you see is computed from the seed;
everything you change is a small delta in the world's history. New packs add new things to the world without
changing anything anyone has already seen.

```
npm ci
npm run build && npm start     # http://localhost:8080 (runs on Windows and Linux)
npm run check                  # typecheck, tests, bot players
```

- `engine/` the world, in TypeScript with no DOM (browsers, server, later apps)
- `systems/` rules that read the packs
- `packs/` the content, as JSON with schemas in `schemas/`
- `server/` the Node server: clock, secret key, saves, operator tools
- `clients/web/` the web client: a chat-like scroll of text and pictures
- `tests/` unit, regression (snapshots, golden hashes, seed sweeps) and simulated play
- `recipes/` how to grow the world: start with `recipes/add-psionics.md`

Read CLAUDE.md before changing anything, SECURITY.md for what is public and secret, GAPS.md for what's missing,
CHANGELOG.md for what changed.
