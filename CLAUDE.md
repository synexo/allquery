# Allquery: notes for every session that works here

Allquery is one endless world computed from a seed, grown by data packs and never restarted.
The design doc is the source of truth for what to build; this file says how to build it here.
Read it all before changing anything. When you learn something the next session needs, add it here.

## The two rules

### Rule one: the world grows, it never restarts

- Every change is additive. A place a player has seen must look the same forever.
- New content draws from its **own named random stream**, so adding it never shifts any other draw.
- New content reaches places already seen **only through in-world events** (`packs/events/`): a starfall,
  an awakening, refugees arriving. Unvisited places simply generate with the new content.
- Never edit `tests/snapshots/` or `tests/golden/`. If a snapshot breaks, your change is wrong.
- Never rename a stream, reorder a pack entry's meaning, or reuse an id. Deprecate instead (`deprecated: N`).
- "Add psionics" must be a pack plus, at most, a small system. If it seems to need a restart, the design is
  wrong: use a latent property, an event or a new stream instead. `recipes/add-psionics.md` is the model.

### Rule two: every detail matters

- A new attribute ships only with a rule, query or grammar that reads it. No decorative data.
- Every new system declares which of its facts belong in the **secret layer** (see SECURITY.md and
  `secret: true` on tags). If a fact would spoil play when computed from the public seed, it is secret.

## How the world works (stage 1)

- `answer = generate(worldSeed, address, aspect)`: pure functions, integer hashing only (`engine/hash.ts`).
  No `Math.random`, no `Date.now()` in generation, no trig or locale-dependent calls. Same answer in
  Chrome, Safari, Firefox and Node (checked by the golden test).
- **Named streams** (`engine/streams.ts`): `stream(S, system, entity, purpose)`. Each system owns its names.
  v1 stream names are frozen. A new system picks new names, e.g. `stream(S, 'psi', actorId, 'potential')`.
- **Packs** (`packs/<kind>/*.json`, schemas in `schemas/`): `{ pack, kind, since, requires?, description, entries }`.
  Schemas are open (extra fields allowed). Ids are unique per kind across all packs; a duplicate is refused.
  `requires` lists packs that must load first. `packs.lock.json` fingerprints every entry; `npm run lock`
  adds new ones and refuses to change existing ones.
- **Generator version** = the highest `since` of any pack (or the code version). Every region is **pinned**
  to the version that first drew it (a `pin` delta), so new packs only affect regions nobody has seen.
- **Latent properties** (`packs/latent/`): dormant properties drawn from their own stream, invisible until
  an event awakens them. This is how a new pack gives old people new depths.
- **Set pieces** (`packs/setpieces/`): rare authored rooms with their own stream `setpiece:<id>`.
- **Deltas** (`engine/deltas.ts`): the only mutable state, an append-only log. Every delta carries
  `did` (unique id `<author>.<n>`), `by` (player id, `world`, `event:<id>` or `op:<name>`), `t` (world clock),
  `sv` (delta schema) and `gv` (generator version). Appends are idempotent by `did`.
- **Conservation**: things move only by `move` deltas that state `from`; a stale move is refused
  (`TransferConflict`), so nothing is ever in two places. Things are created only by `spawn` deltas that name
  a faucet (`source`). `conservation(log)` checks a whole log.
- **People by id**: history stores player ids; names are looked up when read (`ident` deltas). Player text
  (carvings, place names) goes through `engine/moderation.ts`.
- **Secret layer** (`engine/secrets.ts`): HMAC-SHA-256 keyed by the server's secret key. Hidden caches found
  with SEARCH are the first secret facts. The key never leaves the server and never enters a save.
- **Clock** (`engine/clock.ts`): world time comes from the server's clock (1 world day = 2 real hours).
- **Addresses** (`engine/coords.ts`): integers, |x|,|y| ≤ 2^20, z in [-1, 1]. The world ends at the edge.
- **Law** (`lawAt`): the start region and its neighbours are a sanctuary, so newcomers start somewhere safe.
- **Systems** (`systems/`, API in `engine/systems.ts`): verb and effect handlers. Content stays in packs;
  a system holds only the rules that read it. Two systems may not handle the same verb or effect.

## Clients, server and protocol

- `engine/` has no DOM and no Node APIs. It runs in browsers, the server and (later) apps.
- `engine/protocol.ts` is the shared protocol: structured scene messages beside the text. Clients render
  messages; they never invent facts. A new client (an app) is a thin renderer over this protocol.
- Version handshake: `GET /api/hello` gives `{ protocol, generator, packs }`; clients refuse to play a
  mismatched server and say so.
- `server/` is plain Node with no native modules and paths built with `node:path`, so it runs on Windows and
  Linux (CI runs both). Rate limit per session, saves written atomically, secret key in `data/secret.key`.
- `clients/web/` is the web client: a chat-like scroll with text and pictures inline. It can also run the
  engine in the page (offline, with a local key) when no server answers.

## Running

```
npm ci
npm run check        # typecheck, all tests, a short bot run
npm run build && npm start      # http://localhost:8080
npm run dev          # web client only, engine in the page, http://localhost:8000
npm run sim -- --turns 2000     # bot players
npm run golden:browsers         # cross-browser hashes (needs: npx playwright install chromium firefox webkit)
npm run operator -- <session> <seed> inspect 0,0,0   # operator console (usage at the top of scripts/operator.ts)
```

## Tests: what they are and how to add them

Everything runs with `npm test` (vitest) locally and in CI on Windows and Linux.

| Test | File | Add one when |
|---|---|---|
| Pack schemas, references, lock, dependency order | `tests/packs.test.ts` | automatic for every pack file |
| Hashing and SHA-256 vectors | `tests/hash.test.ts` | you touch `engine/hash.ts` or `sha256.ts` (you shouldn't) |
| Parser | `tests/parser.test.ts` | you add verbs or grammar |
| Conservation and deltas | `tests/conservation.test.ts` | you add a delta op or anything that moves or makes things |
| Secret layer | `tests/secrets.test.ts` | a system adds secret facts: prove they need the key |
| Address bounds | `tests/bounds.test.ts` | you add anything positional |
| Snapshots and golden hashes | `tests/snapshots.test.ts` | never edit; `npm run snapshots:add` after a version bump |
| Seed sweep | `tests/sweep.test.ts` | you add a structural promise (e.g. "every start is lawful") |
| Trial pack gate | `tests/trial-pack.test.ts` | keep passing; it proves packs land without restarts |
| Moderation | `tests/moderation.test.ts` | you add a kind of player text |
| Server | `tests/server.test.ts` | you add an API call |
| Simulated play | `tests/sim.test.ts`, `tools/sim.ts` | see below |

**Simulated play runner** (`tools/sim.ts`, `npm run sim`): bots play many turns headless, in-process or over
HTTP (`--http`). After every turn and every 25 turns it checks invariants: no crash, no broken text,
coordinates in bounds, conservation, nothing in two places, a save reloads to the same world, delta ids
unique, and world stats in sane ranges.

- **Add a scenario**: a JSON file in `tests/sim/scenarios/` (see the README there). Add one for every new verb
  and every bug fixed.
- **Add a bot**: a function `(state) => command` in `tools/sim.ts`, listed in `BOTS`.
- **Add an invariant**: a check in `checkTurn` (every turn) or `checkWorld` (periodic), with a message that
  says what broke. Economy and politics invariants go here as those systems arrive.
- CI runs scenarios and every bot on two seeds; `ALLQUERY_SIM_TURNS` and `ALLQUERY_SWEEP` raise the counts.

## Recipes

Step-by-step guides in `recipes/`: `add-psionics.md` (the model recipe), `add-genre.md`, `add-system.md`,
`add-setpiece.md`, `add-content.md` (things, places, verbs, actions, creatures, dialogue lines). Follow them;
improve them when you find a gap.

## Every change

1. Follow the recipe. 2. New content in a new pack file with `since` = current version + 1 (only if it changes
generation). 3. `npm run lock`. 4. `npm run check`. 5. After a version bump, `npm run snapshots:add`.
6. CHANGELOG.md entry. 7. Remove what you finished from GAPS.md; add what you found.

## Research must-haves (from the research doc): where they stand

| Must-have | Stage 1 |
|---|---|
| Secret generation layer with a server-held key | **Done**: `engine/secrets.ts`, SEARCH caches, tests |
| Integer addresses with stated bounds | **Done**: `engine/coords.ts`, edge exits, golden corners |
| People by id, names at read time | **Done**: `ident` deltas, ids in history |
| A key per person for erasure | **Designed**, not built: SECURITY.md; needs accounts (stage 7) |
| Shared-world time: server clock, durations, time dilation | **Partly**: server clock done; durations and dilation designed (stage 7) |
| Conservation and anti-duplication | **Done**: atomic transfers, unique delta ids, faucet registry; nightly reconciliation designed (stage 3) |
| Kill switches | **Done**: `ALLQUERY_DISABLE` turns verbs or effects off |
| Moderation of player text | **Done** for carvings and names, plus REPORT; chat moderation comes with chat |
| Operator tools with an audit log | **Done** as a CLI (`server/operator.ts`); live console stage 2 |
| Structured scene messages | **Done**: `engine/protocol.ts` |
| Safe newcomer starts | **Partly**: lawful sanctuary start; spreading newcomers over many starts needs shared worlds (stage 7) |
| Rule for shared finite things | **Designed**: `stock: shared|personal` on kinds; enforced when worlds are shared (stage 7) |

## Decisions already made

- TypeScript 5, Node 20+, npm, vitest, esbuild, ajv, Playwright (CI only). No runtime dependencies.
- Generator v1 is a clean start; the stage-0 prototype's worlds and saves were not carried over.
- `engine/render/pixel.ts` is ported prototype code under `@ts-nocheck` (GAPS.md).
