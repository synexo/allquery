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
- **Clock** (`engine/clock.ts`): world time comes from the server's clock (1 world day = 2 real hours until
  2026-12-16, 40 real minutes after it; see stage 17).
- **Addresses** (`engine/coords.ts`): integers, |x|,|y| ≤ 2^20, z in [-1, 1]. The world ends at the edge.
- **Law** (`lawAt`): the start region and its neighbours are a sanctuary, so newcomers start somewhere safe.
- **Systems** (`systems/`, API in `engine/systems.ts`): verb and effect handlers. Content stays in packs;
  a system holds only the rules that read it. Two systems may not handle the same verb or effect.

## How the world works (stage 2, generator v2)

- **Version gates**: every v2 draw happens only in regions pinned at v2 or later (`R.v >= 2`), and game
  features that change play (advisor, guide, people) check the game's `version >= 2`. v1 regions stay
  byte-identical; `tests/snapshots/v1.json` and `tests/golden/v1.json` prove it.
- **Genres** (`engine/genre.ts`, `packs/genres/`): eight axes from noise, blended into genres; the strongest
  wins a place, a close second makes a borderland. `reg.at('genres', v)` keeps old regions' genres fixed.
- **Places** (`engine/places.ts`): settlements (one chance per region), roads between neighbouring
  settlements, forces where genres meet, deep history once per world, and a landmark index per region that
  `where is`, people and books read. Reading a neighbouring region (roads, the index, what people know) pins
  it, so what a player has been told or walked toward never changes.
- **Things as tags**: materials imply tags (`packs/materials/`), states add and remove them
  (`packs/states/`, the `state` prop), and verbs are rules over tags (`packs/actions/`, `systems/actions.ts`).
  Help for rule verbs is generated from the rules. Writing on books, maps, waystones and terminals is made
  from real facts, and reading teaches the player those places (`player.known`).
- **People** (`packs/people/`, `systems/people.ts`): a v2 person has a home and `knows` (regions of knowing).
  They answer only from the index within that range, never more; the gate test checks it.
- **Advisor** (`engine/advisor.ts`): after an unknown word or a missing thing, up to three real commands that
  would work here, as a `suggest` line with `opts` (clients show taps). It never acts by itself.
- **Guide** (`engine/guide.ts`, `packs/guide/`): first-hour hints that fade, then stop; `hints off|on`.
  When the next step needs a person, it points toward the nearest settlement.
- **Gap log** (`save.gaps`): unmatched words, unanswered questions and missing things, for designers
  (`operator gaps`). Player aliases are `alias` deltas, for that player only.
- **Operators**: freeze a player (they can look, not act), move a player, live events spoken in character
  (heard within a world day), revert since a time. All are `op:<name>` deltas plus the audit log.

## How the world works (stage 3, generator v3)

- **Version gates** as in stage 2: v3 draws only in regions pinned at v3 or later (`R.v >= 3`), and play that
  changes (body, combat, shops, quests) checks the game's `version >= 3`. The parser is built for the game's
  version (`createParser(reg, version)`), so older games never see newer verbs.
- **Time**: seasons, weather and light come from the clock (`engine/calendar.ts`); a tick runs once per acting
  turn (`TIMELESS` verbs like `status` and `journal` don't tick). Creature positions are a pure function of the
  clock (`engine/creatures.ts`); only deaths and culls are deltas.
- **The character** (`engine/body.ts`, `engine/life.ts`): a stat core, origins and roles as tag bundles,
  skills by practice, a body with needs, the journal, milestones, vows and death models by genre.
  `engine/power.ts` is the one place that turns stats and gear into hits; balance it with `tests/power.test.ts`.
- **Money is a ledger** (`pay` deltas in `engine/deltas.ts`): coin comes only from `faucet:<name>` and leaves
  only to `sink:<name>`; any other account can't go below zero. Shops buy below what they sell for.
  New money needs a named faucet and a reason (`why`), and one-off payouts use `paidOnce`.
- **Ids that can't collide**: things made in play have ids built from who, where and when (`made:<pid>:<n>`,
  `buy:<actor>:<week>:<kind>:<k>`, `kill:<creature>:<n>`, `letter:...`), so a replay or a double click can't
  make two.
- **People** stay put; schedules (`engine/schedule.ts`) say whether they're in. Opinions are
  `opinion:<player>` on the person (`engine/opinion.ts`). Needs (`systems/quests.ts`) must be made real or
  the person has none.
- **Actor tiers** (`engine/tiers.ts`): a compute budget, nothing more. People caught up in a world event (an open
  need, an illness; systems say so through `tierHooks`) are near-player; `recall` is gossip from the news that
  reached the region. On by default on the server (`ALLQUERY_ACTOR_MEMORY=off` turns it off). Read the rules in
  "Actors and the Nemesis patent" below before you touch people, creatures, ecology or anything that ranks them.
- **Set pieces** in core start at v3 (`packs/setpieces/core-v3.json`).

## How the world works (stage 4, generator v4)

- **Version gates** as before: v4 draws only in regions pinned at v4 or later (`R.v >= 4`), and play that changes
  checks the game's `version >= 4`. Society is drawn at a fixed version (`SOCIETY_V = 4`), so a realm never
  changes when later packs land; a later version adds content in its own streams.
- **Registry gotcha**: `Resolved<T>` overwrites any entry field named `order` with load order. Never name a pack
  field `order` (laws use `minOrder`).
- **Society** (`engine/society.ts`): realms are group actors over `REALM_SIZE` x `REALM_SIZE` regions, with a
  government, a culture, a currency and laws (rules over deeds that hold only where the order axis is high
  enough). Cultures are tag bundles that drive names, greetings, taboos, food and the art's roof, pattern and tint.
  Nothing here pins a region: it reads the genre field directly.
- **The unwatched world**: rulers, wars and epidemics are closed-form functions of the seed and the day
  (`engine/chronicle.ts`), and so are travellers' journeys (`engine/travellers.ts`): an empty world ticked daily
  for years equals one tick at the end, and a journey resolves the same whoever arrives first. Anything that
  happens with nobody watching must be computable this way, or be a delta written idempotently by key.
  `budget()` ranks who gets full or coarse simulation per region.
- **Deeds and news** (`engine/rumours.ts`): systems call `recordDeed(c, act, what)`; a deed's values
  (`packs/deeds`) feed faction standing, and its rumour reaches each region later by distance, maybe distorted
  (`packs/rumours`). Add a deed for any new act that people would talk about.
- **Money** as in stage 3, with new faucets and sinks (`faucet:wage`, `sink:property`, `sink:upkeep`,
  `sink:fines`, `sink:tariff`) and a live report per currency and region (`operator economy`).
- **Secret layer**: traps (`trap:<id>`) and the character's past (`past`) are drawn from the key; offline they
  don't exist.
- **Art** (`engine/art/`): scenes in v4 regions carry `art4` (an `Art4` of genre, culture, weather, things,
  person, creatures, travellers, marks and rarity), drawn from part kits (`packs/parts`) and palettes
  (`packs/palettes`). A system adds what it owns to the picture through its `picture(ctx, art)` hook, and every
  scene feature must have a visual (`tests/art.test.ts` checks every kind, creature, state, genre, weather and
  biome has a part). New lines of type `art` become protocol `art` messages (maps, close-ups, portraits), each
  with `alt`. Maps show only regions the player has seen or been told of, so they never pin anything.
  `npm run contact` writes contact sheets of every kit to `./contact` for review.
- **Intent model** (`engine/intent.ts`, `packs/paraphrases`): naive Bayes over paraphrases of every verb,
  trained when the registry loads, forced into the grammar by the advisor (`modelPicks`): it offers only commands
  that parse and work here. **Every new verb needs a paraphrases entry** (at least four phrases; the test checks).
  Things, creatures and people are slots (`{thing}`, `{creature}`, `{person}`, `{dir}`, `{topic}`, `{ware}`).
  `npm run intent -- "<words>"` shows its guess; `npm run intent -- --check` its accuracy on held-out wording.

## How the world works (stage 5, generator v5)

- **Version gates** as before: v5 draws only in regions pinned at v5 or later, and play that changes checks the
  game's version (`v5(c)` in `engine/powerplay.ts`). **Realms are pinned too** (`realm:<bx>,<by>` pin deltas, made
  by `realmVersion` in `engine/game.ts`): a realm is drawn at the version it was first read at, and realms near a
  region first seen at v4 stay at 4. Everything that read `SOCIETY_V` now reads `realm.v`.
- **Registry gotcha, again**: `Resolved<T>` overwrites fields named `order` **and `source`**. Spells name their
  power `power`, augments their means `means`, laws `minOrder`.
- **Hooks, not edits**: a later system reaches into an earlier one through an exported hook list, never by editing
  it. `moveHooks` (exit, after) in `engine/game.ts`; `powerHooks` (cast, hack, offer, prayed, hacked, study) in `engine/powers.ts`;
  `loreHooks` and `tongueHooks` in `engine/lore.ts`; `identityHooks` in `engine/rumours.ts`; `makeHooks`
  (`systems/craft.ts`), `buyHooks` (`town.ts`), `lawHooks` and `homeHooks` (`society.ts`), `shelterHooks` and
  `brewHooks` (`survival.ts`), `killHooks` (`combat.ts`). Stage 6 adds `lightHooks` (game.ts), `waterHooks`
  (survival.ts), `priceHooks` (economy.ts), `repairHooks` (building.ts), `sellHooks` (town.ts), `fitHooks`
  (transport.ts), `tameHooks` and `partHooks` (bonds.ts). Words that older verbs already own are taken by hooks:
  `cast` is a word of `use`, `study` of `examine`, `hack` of `cut`, `offer` of `give`.
- **The pack only lists what was moved into it**: `inventory()` reads `store.movedInto(invKey)`. Spawn a new thing
  where the player stands (`at: c.key()`) and then `c.transfer(id, c.key(), c.invKey)`; a thing spawned straight
  into the pack is never listed.
- **Powers** (`engine/powers.ts`, `engine/powerplay.ts`, `systems/powers.ts`): sources (`packs/sources`) work where
  their axis is strong and fail under suppressions; pools live on the player, charge lives in things. The pantheon
  is drawn once per world at `POWERS_V`. A portal's far end is `farEnd(hash of its id)`; the first step through
  writes it down with a twin portal home (`faucet:portal`). Wishes follow `wishCost` and refuse money, more wishes,
  big things and unknown things.
- **Lore and people** (`systems/lore.ts`, `identity.ts`, `bonds.ts`, `throne.ts`, `engine/regionals.ts`): artifacts
  are lost at a place drawn from the key; thrones read `chronicle.rulerAt(R, day, store)`, which walks the
  `throne:<realm>` props (`fell:<n>`, `claim:<n>`): the throne stands empty `VACANCY_DAYS`, then the claimant or the
  heir takes it. Big deeds start regional events (`packs/regionals`) that change prices and law for a while.
- **Making** (`systems/alchemy.ts`, `changes.ts`, `building.ts`, `farming.ts`, `transport.ts`, `ecology.ts`):
  a built thing is one `spawn` delta that names its `materials`, and the materials move into it (demolish gives
  them back). Homes keep an `owner` prop and fall to ruin after `RUIN_WEEKS` away. Crops are a pure function of
  the day (`growth()`): soil, season, rain, watering and disasters, with no tick. Transports are kinds with a
  `packs/transports` entry: abilities decide which blocked exits they cross, fuel or stamina pays for moves.
  Over-hunting writes `eco:<predator>` on the region, and `hungryAt` in `engine/creatures.ts` puts the predator in
  town until then.
- **Disasters** (`engine/disasters.ts`, `packs/disasters`) are closed form like the chronicle: at most one per realm
  per season, from the seed; what they leave behind is spawned once, by key (`disaster:<id>:<k>`).

## How the world works (stage 6, generator v6)

- **Version gates** as before: v6 draws only in regions (and realms) pinned at v6 or later, and play that changes
  checks the game's `version >= 6`. Every stage 6 system has its own `*_V = 6` constant.
- **Looks** (`engine/looks.ts`, `packs/races`, `packs/looks`): a v6 character gets an origin, and with it a race and
  a look on the `look` stream. The first reflection shows it, and the player may keep or change any of it there
  (`reflect`). Race gives resistances; the look goes on portraits and on news of deeds done barefaced (`face`).
- **Production chains** (`engine/production.ts`, `packs/producers`, `packs/goods`): settlements keep producers that
  make goods and need goods from themselves or towns within `TRADE_RANGE`. Every need has a second source (a
  fallback producer is added when drawn), so breaking one link never stops a chain: the stage 6 gate
  (`tests/gate-stage6.test.ts`). Pure function of the seed, the day and `broke:`/`mended:` props; prices read
  scarcity through `priceHooks`.
- **Machines** (`systems/machines.ts`): built structures with a `machine` entry give power (water, wind, sun, ley)
  or use it (a lamp lights the room, a pump gives water, constructs recharge). Cords are mutual `links` props;
  `network()` is a pure walk. Lamps and pumps reach other systems through `lightHooks` (engine/game.ts) and
  `waterHooks` (survival.ts).
- **Banks, debt, black markets, taxes** (`systems/finance.ts`, `packs/charters`): each government's charter sets its
  toll, bank, interest, contraband and search chance. Banks have capital from `faucet:bank` (paid once); deposits
  and loans are accounts and props under the player's id, so heirs inherit them. Crossing into another realm on a
  road pays a toll once a day (`sink:toll`); contraband can be seized; fences buy it at a markup.
  `sellHooks` (town.ts) lets a system refuse a sale.
- **Wars** (`engine/war.ts`, `systems/war.ts`): wars are the chronicle's relations; a front is where two warring
  realms meet, battles every `BATTLE_DAYS` are won by fortune and players' help (`help:<battle>:<pid>` props), and a
  year's battles decide a treaty that may cede a front region (`holderOf`). Closed form; `treaty:` props only record.
- **Vessels** (`systems/vessels.ts`, `packs/hulls`, `packs/raiders`): vehicles have parts with damage in a `hull`
  prop; raiders are drawn fresh on the player's stream and are in-fight state on the player (`raid`). A broken hull
  or mover stops crossings through `fitHooks` (transport.ts); `repairHooks` mend parts.
- **Breeding** (`systems/breeding.ts`, `packs/natures`): creatures tamed in v6 get natures (small, large, hardy) from
  their own stream; bonds.ts reads them. Two loyal, settled companions of a kind breed; the young one is one `set`
  delta on `born:<pid>:<n>` and mixes its parents' natures. `tameHooks`/`partHooks` in bonds.ts.
- **Bindings** (`systems/bindings.ts`, `packs/bindings`): summons (paid in a power source, fade after `days`) and
  constructs (made of materials that move into `construct:<id>` and come back when it falls apart; recharged where a
  machine network has power). Companions of kind `bound`.
- **Aging and generations** (`engine/generations.ts`, `systems/aging.ts`): a year is `YEAR_DAYS` world days. People
  in v6 regions have closed-form lives; when one ends, their child takes the household (same actor id, so home,
  needs and opinions pass down) under a new name; elders know a region further. `actorIn` applies `personNow`.
  Players age, tire from `ELDER`, and at the end of their span their child takes up the same player: purse, home,
  deposits, debts, companions and standing stay; skills halve; a grave is left.
- **Legends** (`systems/legends.ts`, `packs/songforms`, `packs/drifts`): deeds that spread become songs after
  `SONG_DAYS`, travel further than news, and drift once a year. Pure function of the deed delta and the day.
- **Prophecy** (`systems/prophecy.ts`, `packs/seers`, `packs/omens`): seers tell the next event of their realm from
  the chronicle and the disasters, always truly; clearly only if `clarity` allows and nobody can change it (crowns
  are always vague). Saves nothing but the fee.
- **Secret layer**: stage 6 adds no secret facts (SECURITY.md says why for each system).

## How the world works (stage 7, generator v7)

- **Version gates** as before: play that changes checks the game's `version >= 7`. Stage 7 adds little to
  generation (only the `starts` stream); it is about many players in one world.
- **Shared worlds** (`engine/shared.ts`): `createSharedWorld(save, opts)` runs one `WorldParts`/`DeltaStore` and one
  clock for every character; each character is a `Game` over it. Systems reach other players only through
  `c.peers` (online, here, near, find, nameOf, send, ctx, allow); `peers` is absent in single-player games, so every
  stage 7 verb says something sensible alone. Lines for other players go to their inbox (`poll`).
- **Server accounts** (`server/worlds.ts`): an account token holds up to eight characters, each with an erasure
  key, and a recovery code (only its hash is kept; `/api/recover` gives a new token and code, `/api/recovery` a new
  code; the web client's words `recover <code>` and `recovery code`); files are named by a hash of the token. Worlds live in `data/worlds/<seed>/` (see Storage below). Calls:
  `/api/account`, `characters`, `character`, `rename`, `erase`, `play`, `act` (with `inputs` for batches), `poll`,
  `leave`, and `GET /api/sync?seed=&since=` (public deltas only, `isPublic`). The old `/api/open` and `/api/send`
  are a world for one session, as before.
- **Hooks**: `takeHooks` and `dropHooks` (systems/core.ts) refuse a take or a drop; `homeGuestHooks`
  (building.ts) shelters guests in a home; `fightHooks` (combat.ts) take over `attack` when the target is a player.
- **PvP** (`systems/pvp.ts`): opt-in everywhere (`pvp on`), never in a sanctuary unless it is a duel both
  accepted; fights between players are non-lethal and touch only the two players' hp (Nemesis rules hold).
- **Fellowship** (`systems/fellowship.ts`): parties, guilds (`guild:<n>`), trade windows (in memory until
  accepted, then one step), newcomer home claims (`claim` prop, `CLAIM_WEEKS`), petitions (`packs/petitions`).
- **Scale** (`engine/shared.ts`, `systems/upkeep.ts`): busy regions answer `wait` (pacing, `LOAD_*`), things a
  player drops decay after `DECAY_DAYS` (moved to `decay`), `LITTER_LIMIT` per player per region, hidden caches
  per player (`@<pid>`), `revertPlayer` with `revertCascade` so the log still conserves.
- **Erasure** (`engine/seal.ts`, `store.useSeals`): player text naming a character is sealed under their key; with
  the key gone it opens as `ERASED`. Never store a token or a key in a world file.

## How the world works (stage 8: phones and scale, no new generator version)

- **Region shards** (`engine/cluster.ts`, `server/hosts.ts`, `server/shard-worker.ts`): `ALLQUERY_SHARDS=n|auto`
  runs a shared world as n shards in worker threads (0, the default, runs it in the server's thread). The world
  (`createCluster`) holds the authoritative log and runs no commands; each shard (`createShard`) holds a full copy
  and runs the players standing in its regions (`shardOf`, blocks of `SHARD_BLOCK` regions). A shard sends back
  the deltas a command wrote; the world accepts them only if nothing written meanwhile clashes (`writeKeys`:
  props, room text, events; `DeltaStore.appendAll`: moves, spawns, money, once-only keys), then sends them to the
  other shards. A refused batch is dropped (the shard rebuilds its copy) and the command runs again. Delta ids
  are striped per shard (`store.stripe`), so two shards writing for `world` never collide.
- **What this means for systems**: a command must write everything it changes as deltas (it already must); player
  state travels with the player. Reach other players only through `c.peers` (it covers other shards: talk,
  `who`, presence within `INTEREST_ROOMS`). The world's own writes (the chronicle's day, decay) happen on the
  world's main thread only (`worldTicks: false` on shards). Anything written once by key must be in `ONCE_KEYS`
  or `ONCE_PAYS` (engine/deltas.ts) if two shards could both write it.
- **Budgets**: `regionBudget` sizes each region's commands per `LOAD_WINDOW_MS` to this server's measured speed and
  the regions busy now (`SharedOptions.loadLimit`).
- **Hot reload** (`engine/reload.ts`, `reloadPacks` in server/main.ts, `worlds.reload`): packs in `<data>/packs`
  are checked every `ALLQUERY_RELOAD_MS` (30 s) and loaded if they only add entries with `since` above the running
  version; worlds wait for running calls, snapshot everyone (state and unread news), rebuild on the new registry
  and adopt them back. New code still needs a restart.
- **Apps**: the web page is an installable app (`clients/web/manifest.webmanifest`, `sw.js`, `config.js` written
  at build with `ALLQUERY_SERVER`); `clients/app` wraps it with Capacitor (its own package.json; the game never
  depends on it). The server allows the app shells' origins on `/api` (`ALLQUERY_ORIGINS` adds more).

## How the world works (stage 9, generator v8: dungeons and needs)

- **Version gates** as before: dungeons draw only in regions pinned at v8 or later (`DUNGEON_V`), and the new needs
  come only to people in v8 regions of games at v8 (`NEEDS_V`). Addresses now reach `Z_MIN = -8`; v1 to v7 regions
  have nothing below -1.
- **Dungeons** (`engine/dungeons.ts`, `packs/dungeons`, `systems/dungeons.ts`): at most one per region, themed by
  the region's genre, on the `dungeon` stream. A level is a maze in the region's middle; its rooms join only by its
  own `links`, and caves never open into it. Stairs join a level's `down` to the next level's `entry`. Most levels
  have a door (`#dd`, a kind with a `lock`) whose key (`#dk`) lies on the near side; the door blocks only from the
  near side (`moveHooks.exit`). Lairs come from the level's foe tier, never roam, and the last level's hoard (`#dt`)
  has a guardian. The entrance goes in the landmark index (`dungeonOf` in places), so people and maps point to it.
  Reaching the hoard is the `delve` deed. Caches use `cacheHooks` (systems/core.ts); traps grow with depth. Both
  stay in the secret layer.
- **Needs** (`packs/needs/v8.json`, `systems/quests.ts`): lost-person, escort, rescue, recover, retrieve,
  investigate, repair, cure, guard, negotiate and smuggle, each made real by `makeReal8` or the person has none. In
  v8 regions a person weighs their needs in a fresh order each week (`needs` stream), so new kinds never crowd out
  old ones; older regions keep the old order. `then` chains one need to the next (`chained` needs are never drawn on
  their own); `gifts` is a thing given with the coin (spawned once by key, `gift:<quest>:<pid>`). Things a need puts
  in the world (`lost:<quest>`, `parcel:<quest>:<pid>`) are spawned once by key.

## How the world works (stage 10, generator v9: ways to earn)

- **Version gates** as before: everything here checks the game's `version >= 9` (`EARN_V` in systems/earn.ts) and
  draws on its own streams (`bounty`, `forage`), so places already seen are unchanged.
- **Bounties** (`packs/bounties`, one entry per genre, keyed by genre id): `bountyOf(c, settlement, week)` picks a
  hostile lair within `BOUNTY_RANGE` of the square, the same for everyone. Kills are remembered on the killer only
  (`player.slew`, through `killHooks`); `collect` pays `faucet:bounty` once per player per settlement per week.
- **Selling**: `wantHooks` (town.ts) lets a system offer a margin for things a shop doesn't deal in (dealers);
  `cashHooks` turns found currency into coin (`faucet:found`, once per thing). When you add a kind worth 3 or more
  that a player can find or loot, make sure someone in its genre buys it: `tests/earn.test.ts` checks.
- **Finds**: `findHooks` (core.ts) run when a search turns up no cache; foraging is one, once per player per region
  per day (`foraged:<pid>` on the region), spawned by key (`forage:<pid>:<region>:<day>`).

## How the world works (stage 11, generator v10: peaceful roads to power)

- **Version gates** as before: everything here checks the game's `version >= 10` (`HONOURS_V` in systems/honours.ts)
  and works only in realms drawn at version 5 or later. Draws use the `polity` stream.
- **Honours** (`packs/honours`, one entry per government id, also read by the chronicle as `SuccessionDef`): four ranks
  with standing, service and fee; `serves` weighs the deeds that count as service. Ranks live on the player
  (`player.honours[realm]`); a rank is read by `fineHooks` (society.ts), `talkHooks` (core.ts) and choosings.
  **Service must never count a fight** (Nemesis rule 3; `tests/tiers.test.ts` checks every government).
- **Trades** (`packs/trades`): `workHooks` (society.ts) promote by skill level and raise the wage; `player.trades`.
- **Choosings** (`engine/chronicle.ts`): `electionDay(R, k)` is closed form; a player's `stand:<k>:<pid>` prop, written
  before the day, is counted against `incumbentScore(R, k)` inside `rulerAt`. Never count anything but those props
  and the seed, so every shard and every reader gets the same ruler.
- **Marriage**: `wed:<n>` on the throne makes the heir of reign n crown with the player as `consort` (only when that
  reign passes to the heir). `player.rules` is set for an elected ruler and a consort, and cleared by the honours tick
  when their reign is over; throne.ts refuses a consort's abdication.

## How the world works (stage 12, generator v11: group fights)

- **Version gates** as before: everything here checks the game's `version >= 11` (`GROUP_V` in systems/group.ts)
  and needs `c.peers` (a shared world) and a party; alone, nothing changes.
- **Hooks in combat** (systems/combat.ts): `swingHooks` (a bonus and lines for a strike), `angerHooks` (a creature
  fights you for someone else's anger), `hitHooks` (an attack taken by someone else) and `shareHooks` (what a share
  of a kill gives a player who didn't strike the last blow; earn.ts adds the bounty credit). A system that adds
  something a kill counts for should add it to `shareHooks` too.
- **In-fight state**: `struck:<pid>` on the creature, written only for party members. Never read it on any other
  creature, and never keep it past the fight's meaning (`tactics` minutes).
- **Other players' state**: a guard's hurt and a share's journal are written on the other player's game through
  `c.peers.ctx(id)` (the same shard, since they stand in the same room); their lines go by `c.peers.send`.

## How the world works (stage 13, generator v12: armies that march)

- **Version gates** as before: armies exist only in games at `version >= 12` (`ARMY_V` in engine/armies.ts) and only
  for wars between realms drawn at v12 or later, on their own stream (`army`).
- **Armies** (`engine/armies.ts`, `packs/armies` keyed by government id, `systems/armies.ts`): `armyAt(c, R, O, t)`
  is closed form in the war, the seed and the day (with its fraction): muster at the seat, march to `fieldOf` the next
  battle, camp, march on, home after peace. Never write an army's position down; compute it. Its size leans battles
  through `battleHooks` (engine/war.ts), which must stay pure so every reader gets the same winner.
- **Marching** is `player.marching`, moved in the tick to the army's region heart; it writes the same
  `help:<battle>:<pid>` prop as `enlist`. Quartering raises food and drink through `priceHooks`.
- An army is never a creature: nobody fights it, and nothing that happens to creatures may read or change it.

## How the world works (stage 14, generator v13: houses and caravans)

- **Version gates** as before: everything here checks the game's `version >= 13` (`HOMES_V` in systems/homes.ts,
  `FREIGHT_V` in systems/freight.ts); keys and handing over need `c.peers` (a shared world).
- **Shared homes**: a key is a `key:<pid>` prop on a built home (the week given, or false once taken back). Keyholders
  shelter through `homeGuestHooks` (building.ts) and their visits refresh a built home's `owner` week. Never let a
  visit refresh a town house's week (that is its paid upkeep). Handing over rewrites the `owner` prop.
- **Freight**: crates are kinds tagged `freight` (packs/kinds/v13-freight.json), never tagged `goods`, so travellers
  never carry them. A crate is `freight:<pid>:<n>` (counter on `freight:<pid>`); unloaded crates move to `delivered`.
  Deliveries are `got:<good>:<day>` counts on `freight:<settlement>`, read by `supplyHooks` (engine/production.ts)
  as one working source. A hook there must stay pure: every reader and shard must get the same supply.
  A new transport needs a `packs/holds` entry (the test checks).

## How the world works (stage 15, generators v14 and v15: paces of the body)

- **Version gates** as before: games at `version >= 14` (`PACE_V` in systems/survival.ts) read `packs/paces`, keyed by
  need. A need still rises with effort (actions), but no faster than one point per its `minutes` of world time; the
  last rise's world minute is kept on the body (`paced`). Anything new that wears the body down per action should get
  a pace too, so fast play (and the server's adventurers) isn't punished for speed.
- **Generator v15** adds a `cold` pace (`CHILL_V`): cooling is paced, warming never is, and cold warns at 30 and 50
  before it hurts at 60. A pace entry counts only in games at its `since` or later, so a later pace never changes an
  older game.

## How the world works (stage 16, generator v16: outfitting)

- **Version gates** as before: towns in regions drawn at v16 or later (`OUTFIT_V` in systems/town.ts). `packs/outfits`,
  keyed by genre id, names a light, a warm thing and the shops (kept by that genre's townsfolk) that always sell them;
  `stock()` puts them first. A new genre with towns needs an outfit entry (`tests/outfits.test.ts` checks), in its own
  style and with nothing the genre shuns.

## How the world works (stage 17, generator v17: a faster clock)

- **The world clock** (`engine/clock.ts`): games read world-clock milliseconds, 12 world seconds each. `worldClock`
  (the default) is real time until `HASTE_FROM_MS` and `HASTE` (3) times as fast after it, so a world day is 40 real
  minutes and nothing jumped. Never change either constant. Keep every duration in world time (`realMsFor` gives its
  world-clock milliseconds); anything about real time (who is online, rate limits, load, dates in an audit log, how
  long nobody has played) reads `systemClock` or `realClock` on a shared world. Times an operator types are real:
  `hasten` them before comparing with a delta's `t`.
- **Rhythms** (`packs/rhythms`, keyed by need, `RHYTHM_V` in systems/survival.ts): in games at v17 a need with a rhythm
  rises a point per its `minutes` of world time, at most once a turn, instead of by effort. Paces still hold for
  needs without one. Tune a rhythm with the sims at ten minutes a turn (`TURN_MINUTES` in tools/sim.ts).

## How the world works (stage 18, generator v18: food in the wild)

- **Version gates** as before: `gather` (systems/wild.ts) works only in games at `version >= 18` (`WILD_V`) and reads
  `packs/gather` (by biome, and genre if given) through `registry.at('gather', version)`, so a later entry never changes
  an older game. Once a day per player per region (`gathered:<pid>` on the region), on the `gather` stream, spawned once
  by key (`gather:<pid>:<region>:<day>`, source `gather`). Not in settlements, dungeons or above ground.
- Every find must feed (`nourish.hunger`) and be worth less than 3, so gathering is a way to live, not to earn
  (`tests/wild.test.ts` checks). A new biome a player can walk in the open should get a gather entry, in its own style.

## How the world works (stage 19, generator v19: towns, staged scenes and the time of day)

- **Version gates** as before: the street look, staged scenes and the hour's sky draw only for places pinned at v19 or
  later (`STAGE_V` in engine/art/scene.ts, `TOWN_V` in engine/world.ts); a town start needs the game at v19.
- **Town starts**: `W.townStart(start)` is the nearest settlement square in the sanctuary among the regions around the
  start; it pins those regions (as walking there would). `startInTown: false` (GameOptions, sessions, worlds, sims)
  keeps the old start for tests scripted from it. Never move `W.start()`: the sanctuary is drawn around it.
- **Townscapes** (`packs/townscapes`, one entry per genre id): `streets` (lines that describe a street) and `art` (the
  buildings). **Every genre needs a townscape** (`tests/art.test.ts` checks). A v19 town room takes its settlement's
  genre, never a border's.
- **Daylight** (`engine/art/daylight.ts`): keyframes by minute of the day; arithmetic only, no trig. Scenes carry
  `minute`. The four phases still decide the words.

## How the world works (stage 20, generator v20: food in every town)

- **Version gates** as before: towns in regions drawn at v20 or later (`PROVISION_V` in systems/town.ts).
  `packs/provisions`, keyed by genre id, names a food and a drink that every shop kept by that genre's residents always
  sells; `stock()` puts them after the outfit, prices them as made in town and keeps 4 to 6 a week for each player
  (personal stock, `buy:<actor>:<week>:<kind>:<k>:<pid>`). A new genre with towns, or a new shop its residents keep, needs its
  provisions entry to list it (`tests/provisions.test.ts` checks), with food and drink worth 7 or less and nothing the
  genre shuns.

## How the world works (stage 21, generator v21: colours in words)

- **Version gates** as before: places drawn at v21 or later (`HUE_V` in engine/art/scene.ts) give each thing in a scene
  or close-up the `hue` its name names (`hueOf`), drawn from `hue:<word>` palettes. A new colour word in names needs a
  `HUE_WORDS` entry and a palette; `npm run review` (colour-words) catches any it misses.

## How the world works (stage 22, generator v22: scenery apart)

- **Version gates** as before: games at `version >= 22` (`SCENERY_V` in engine/game.ts) list portable things on
  "You notice ..." and the rest on "Fixed in place here: ...". Anything that reads the look (bots, the review) must read
  both lines. Guide steps can name the step they come `after` (the registry overwrites `order`), and count only in
  games at their pack's `since` or later.

## How the world works (stage 23, generator v23: the first reflection, offered until used)

- **Version gates** as before: games at `version >= 23` (`MIRROR_V` in systems/looks.ts) put a hand mirror where a
  newcomer wakes, keep offering the choice of looks until it is kept, and warn before keeping. Walking away no longer
  settles it (`look.glimpsed`, `look.warned`, `look.lastNudge`). Its wording is in `packs/text/looks-v23.json`.
- Things drawn or made at v23 or later drop an adjective that is already a word of the kind's name (`NAME_V`).

## How the world works (stage 24, generator v24: nights you can see by)

- **Version gates**: drawing checks the scene's region version (`daylight(minute, v)`, `NIGHT_V`); the moonlit floor and
  the lighter dark wash (a `night` palette entry that `kit.stage()` reads) apply only to places drawn at v24 or later.
  Play that changes (the dark room's words, lamp-lit streets in `lightHere`) checks the game's `version >= 24`.

## How the world works (stage 25, generator v25: an aim and fair warning)

- **Version gates**: games at `version >= 25`. People point newcomers to a neighbour's need (`needNear`, read only from
  `needOf`, so it never names a need that isn't real); traps show a sign one room before them (`trapSigns`, secret
  layer: computed from the key like the trap itself, and the rooms are kept on the player as `signs`); a whole word of
  a name resolves before a prefix (`WHOLE_WORD_V`).

## How the world works (stage 26, generator v26: the way stays shown)

- **Version gates** as before: games at `version >= 26` (`STEP_V` in systems/quests.ts, `SIZE_V` in systems/combat.ts).
  `player.aim` holds the person someone sent the player to (name and room); `wayOn` shows the way in each place and
  clears it on arrival, when a trouble is taken on, or when the player wanders far off. A taken trouble with a `target`
  (or `home`, once it follows you) shows its way the same way. Nothing here pins a region.
- **Sizing up** (`sizeUp`) runs `winRate` from engine/power.ts on the player as they are and the creature's kind. Keep it
  that way: Nemesis rule 2 means it may never read anything about a creature's past.
- Guide steps may use `when: creature` (a creature in view, not tame, not in the dark).

## How the world works (stage 27, generator v27: something to hunt)

- **Version gates** as before: regions at `R.v >= 27` draw extra gentle game (`COMMONS_V` in engine/creatures.ts) on the
  `commons` stream, only wary and curious creatures, so a sanctuary stays safe; games at `version >= 27` say how a
  creature is after each blow and make a wary creature that is struck at run to a neighbouring room, saying which way
  (`FIGHT_V`, `bolt` in systems/combat.ts: a `held` prop, like any flight). The map key names sites (`KEY_V`), and
  escorts show the way to where they are going (`ESCORT_V`); a step shown on the way is never into a wall.
- **Creature art**: from `CREATURE_ART_V = 27` the art kit picks the newest part that names a creature
  (engine/art/kit.ts), so a later pack can give a creature its own shape without changing older pictures.

## How the world works (stage 28, generator v28: walking and company)

- **Version gates** as before: games at `version >= 28` walk on foot with `travel to` (`WALK_V`; `walk` in
  systems/transport.ts). A walk is a loop of ordinary `c.move(d, true)` steps (quiet: no description until the end), so
  every move hook still applies; anything a hook says stops the walk (except leaving an old fight). The way is
  `wayToward` (engine/game.ts), a search over the region's rooms that never steps further away; the step shown on the way
  uses it too, so the cue and the walk agree. Don't widen the search past the next region's edge: it would pin regions. Places the game is showing the way to come from
  `walkHooks` (engine/game.ts), which must only read. A walk stops short of a creature ahead that would fight and is more
  than a fair match (`odds` in systems/combat.ts, the same arithmetic as the sizing-up line).
- **Followers**: `followHooks` (engine/game.ts) name who walks with the player; the picture draws them in `players`, the
  picture's words name them, and they light the way (`lightHere`, never for `own`). A hook must only read.
- **Descriptions**: from `PARA_V` what systems' `describe` adds is a second text line, not part of the first.

## How the world works (stage 29, generator v29: no harm out of nowhere)

- **Version gates** as before: games at `version >= 29`. Trap signs show from the surface too (`SIGN2_V`, `trap.sign2`
  names the way in words); a walk stops short of any creature that would fight (`WARY_WALK_V`); "offer coin" at a shrine
  pays one coin to `sink:offering` (`COIN_OFFER_V`). Anything new that can hurt on arrival needs a sign one room before.

## How the world works (stage 30, generator v30: words that hold, pictures that match)

- **Version gates** as before: games at `version >= 30` (`FIT_V` in engine/game.ts) and regions drawn at v30 or later.
- **Words that hold here and now**: `fitted()` drops a room sentence holding a phrase from `fit.day` at night, `fit.sun`
  under a covered sky (`sky.covered` lists the weathers), `fit.town`/`fit.road` away from houses or a road and `fit.trees`
  outside woods (packs/text/fit-v30.json); a failing sentence keeps what comes before its last comma. A new room line
  that holds only some of the time needs its phrase in one of those lists. A way down from the open country is said in
  words (`way.down`), and a step out from under a weather front is said (`front.out`, `front.in`).
- **Weather fronts** (`FRONT_V`, `FRONT` in engine/calendar.ts): regions at v30 draw weather per block of `FRONT` x `FRONT`
  regions, each still within its own climate.
- **Motifs** (`engine/art/motifs.ts`, `packs/parts/v30-motifs.json`, kit `motif`): the picture draws what the room's words
  name (gulls, gorse, a heron, mist, a faint path, sheep), from `Art4.said`. A new room line that names something you
  could draw should get a motif. `Art4.overcast` greys the sky and hides sun, moon and stars.
- **Play**: a stat or the most health that changes is said (`selfChanged`); a creature seen as you strike is still there
  to strike for `CAUGHT_MIN` (systems/combat.ts) and one that moved off says where; walks pass easy prey and go round
  hazards (`CLEAR_WALK_V`); a guide step's hint comes at most `TOLD_MAX` times; the way to a lit town in the dark comes
  once per `DARK_AGAIN` turns; prose lines start with a capital and "the the" is mended.

## How the world works (stage 31, generator v31: merchants, walks that say why, words that hold in the cold)

- **Version gates** as before: games at `version >= 31` (`MERCHANT_V`, `TOLD_V` in systems/society.ts, `FAR_WALK_V` in
  systems/transport.ts, `ILL_SHOWN_V` in systems/survival.ts, `DARK_ALT_V` and `TIDY_V` in engine/game.ts, `LOST_NAME_V`
  in engine/lore.ts).
- **Merchants and shops**: `merchantWares(c)` lists what merchants here sell with taps; `town.buy` asks `merchantBuy`
  first, and freight's `load` hands "buy ..." to a merchant who sells it. A street with no shop says who keeps one
  (`shopWay` in town.ts). A list the player picks from should come with taps (`suggest` with `opts`).
- **Walks** stop only for a reason and say it (`walk.stop.*` phrases). A new reason to stop a walk needs a phrase.
- **Cold**: `fit.warm` phrases fail on a biome tagged `cold` or under frost or snow; rain and storm over a cold biome read
  `weather.cold.<id>`. A new weather line that can't hold in the cold needs a cold variant.
- **Things that happen are events** (`t: 'event'`), not hints: a hint tells the player what they could do.

## How the world works (stage 32, generator v32: dead ends that point on, a quieter sky)

- **Version gates** as before: games at `version >= 32` (`QUIET_V` in engine/game.ts, `WAY_ON_V` in engine/guide.ts,
  `QUICK_V` in systems/combat.ts, `SKY_V` in systems/survival.ts).
- **Dead ends point on**: a refusal that leaves the player stuck offers the way on as a `suggest` with `opts`
  (`wayOn(c, phrase)` for the nearest town, `hireWay` for who hires in a town, "where is water" for no water). A tap to
  go names one of the four ways (`step(dx, dy)` in engine/text.ts), never "go northeast". The review's `dead-end` check
  looks for these refusals with no tap; add a new stuck refusal to it.
- **The sky**: system `describe` hooks can read `ctx.looking` (a full look); the weather and season lines come on a look,
  on a change, or every `SKY_TURNS` (the last said is `body.sky`).
- **Fit**: `fit.coast` (by water, here or a step away), `fit.green` (not on cold or dry ground) and `fit.autumn` phrases
  join the fit lists; `tidyText` mends "an useful" and "driftwoods" in what is said and in the picture in words.

## How the world works (stage 33, generator v33: always a tap)

- **Version gates** as before: games at `version >= 33` (`NEXT_V` in engine/next.ts). The new creature pictures
  (packs/parts/v33-creatures.json) draw only in regions at v33 or later.
- **Always a tap** (`offerNext` in engine/next.ts, called after every turn): if no line already has `opts`, it attaches
  one to a tip that names a command, or adds a `suggest` line with one reasonable next step: getting clear when losing
  (`dangerHooks`, run first), back out of the dark, take what was just examined, read what has writing, talk to someone
  here not yet spoken to, a system's `nextHooks` (drink, eat, light, sleep, accept, wares, pray, a trouble's next step),
  examine something new, toward a person, landmark or town, else a way not yet walked. One tap, never more.
- **What an offer must be**: it parses here; it isn't what was just done (`player.recent`) unless the hook marks it
  `keep` (a trouble's own work, a fight); an offer passed over three times in a hundred turns, or shown four times, stops
  (`player.offered`); a reason said twice lately is not said again (`player.lines`). A hook that spends, steals or fights
  must say so in its `note`. Never offer what a page or another player asked for.
- **Ways**: a stroll leaves out ways that just refused a step (`player.shut`), ways the game warned of (a trap's sign,
  `player.signs`) and a hazard's ground, while another way is open; it takes the way stood in longest ago
  (`player.trail`), never down without a trouble below, and below ground heads for stairs it has seen (`stairsWay`).
- **Too hard for now**: a trouble the player fled from, or whose way is shut, is `player.parked` for `PARK_TURNS`
  (systems/quests.ts): its way is still said but not offered.
- **After dark** with no light of your own on the surface: no climb up a tower, no walk to a sight; in a town the
  stroll keeps to the lamp-lit streets, and out in the wild the tap is the way to a town you know (systems/transport.ts).
- **Fights**: a fight still going against something you can beat offers the next blow (`keep`); game that runs (wary)
  is offered as a hunt only when it is surely yours. Neither changes any other creature (Nemesis rules hold).
- The review's `no-tap` check holds every turn to this; the `just-tapping` sample plays only taps.

## How the world works (stage 37, generator v37: harder goals and fewer slips)

- **Version gates** as before: games at `version >= 37` (`HARDER_V` in systems/destiny.ts, `SIP_V` in
  systems/survival.ts, `PACK_V` in systems/combat.ts, `READY_V` in engine/next.ts). Nothing new is generated.
- **Goals** (`STEPS_37`): skill adds a name in a trade (job skill `NAMED_LEVEL`), lineage's heir must be grown,
  renown asks `SUNG_DEEDS` different deeds, artistry adds a master's hand (craft `HAND_LEVEL`). Power and wealth are the
  v36 steps. Measure a goal change with a destiny round; aim for each destiny reached in 10% to 50% of tap-only runs.
- **Drinks are drinks**: `isDrink` (quenches, doesn't feed, not tagged food); a juicy food is offered as `eat`.
- **Beset**: `beset(c)` (survival.ts) is true while a hostile creature here is angry at the player; eat and drink
  danger offers wait for it. Fights come first.
- **Group odds**: `odds()` multiplies by the win rate against up to four other live hostile creatures in the room.
- **readyHooks** (engine/next.ts): offers taken before talking to strangers, wandering and status; destiny pushes its
  step there when it can be taken now (advancement, election, a proposal, a house, an heir, buying).

## How the world works (stage 36, generator v36: staying alive, and every destiny in reach)

- **Version gates** as before: games at `version >= 36` (`PERIL_V` in engine/next.ts, `FAR_WAY_V` in engine/game.ts,
  `WAKE_V` in engine/life.ts, `OUT_V` and `DRINK_V` in systems/survival.ts, `HIRE_V` in systems/society.ts, `HUNT_V` in
  systems/earn.ts, `RENOWN_V` in systems/destiny.ts). Nothing new is generated; only offers, ways and goals change.
- **Danger first**: `dangerHooks` (engine/next.ts) are offered before anything else a turn offers or says to try, as
  the newest offer: a fight going badly, a hazard's way out (`wayOut`), thirst (a drink, the way to water, or up toward
  daylight when below ground), hunger (`HUNGER_AT` in systems/earn.ts: eat, then buy from a keeper here, forage, the
  nearest food seller in town, or the way to a town), and wounds (`mending`: rest or sleep from a third of health until two thirds). A flight remembers the room fled
  (`player.fled`, `FLED_TURNS`), and `perilHooks` mark rooms not to step into (combat: a predator or territorial
  creature with odds under 0.3). Add a danger hook for anything new that can kill a player who only taps.
- **Ways that find their way**: `wayFor(version, ...)` is the one way-finder (wayFar from v36: a search over the 3x3
  regions with a node cap; the rim nearest the target when it can't be reached). With `avoid`, a target in reach only
  through what is avoided gives undefined, so callers try again without avoiding (a walk never circles a hazard).
- **Below ground**: `backWay` searches for the nearest way up (not just the room you came from); a tapper gone round the
  same ten rooms for thirty steps parks the trouble below and heads up and out.
- **Walks**: someone a walk stopped for doesn't stop another for a day (`PASS_V`, `PASS_TURNS` in systems/transport.ts,
  `player.stoppedFor`).
- **Waking**: the healers bring a player back at the first wake place with no perilous creature in it or next to it.
- **Bounties as a way to wealth**: `bounties` notes the quarry on the player (`player.hunt`); a walk hook offers
  `travel to the <creature>` and, once it is dead, back to whoever pays (`huntNow`, `bountyHere`).
- **Destiny goals in reach** (`stepsFor(version)`): renown asks for four different deeds sung of, wealth for 100 coin
  besides a home and a mount. Destiny offers wait while thirst, hunger or fatigue need seeing to; skill, wealth and
  artistry walk to a teacher, a house or a town with work.

## How the world works (stage 35, generator v35: destinies made possible)

- **Version gates** as before: games at `version >= 35` (`COIN_V` in engine/economy.ts, `LESSON_V` in systems/town.ts,
  `DEATH_V` in engine/life.ts, `HOUSEHOLD_V` in systems/household.ts, `QUALITY_V` in engine/quality.ts); the throne
  changes only in realms drawn at v35 or later (`CROWN_V` in engine/chronicle.ts). Paper math for each destiny is in
  the project's reviews (`destinies-paper.md`); a week of play is ~5,000 turns, ~35 game days.
- **Coin is coin**: `pay()` makes up a player's shortfall in the local coin from their other currencies (largest first,
  at `EXCHANGE`) through `sink:exchange` and `faucet:exchange`, only when all of it can be made up and never to another
  player. Anything that checks "can they pay" should use `worthIn`, not one currency's balance.
- **Choosings and weddings**: a chosen ruler's term is one season; a royal wedding (`wed:<n>`) ends reign n on its day
  and crowns the heir with the player as consort, inside `rulerAt` (pure, from the props).
- **Death** takes `DEATH_TOLL` of every currency (to `sink:healers`) and `DEATH_RUST` of practice, besides the grave.
- **Households**: the spouse is a `spouse` prop on the person (nobody else may wed them) and children are `child:<n>`
  props there, so the family is the world's; the player keeps `household` (spouse, days wooed, children, heir). A
  spouse whose household passes to the next generation is gone (widowed). Foundlings are drawn per town per season on
  the `household` stream; `taken` on `foundling:<town>:<season>`. Never let a fight change anything here.
- **Quality**: `qualityOf(S, key, skill)` is pure (the `quality` stream, keyed by what was made). The thing's `quality`
  prop is read by examine and by shops (`QUALITY_PRICE`). Works of art carry `quality` and, for a masterwork, `name`;
  masterworks stay on show in the square.
- **Destinies** (systems/destiny.ts): `player.destiny` holds the chosen one and `marks[destiny][step]` (the turn each
  step was first seen, for all six); steps are checked every `CHECK_TURNS` turns from facts (purse, journal tallies,
  ranks, trades, household, realms a song reached). A destiny changes only what is offered, through `nextHooks`
  (first): never add a step that only its chooser can take, and never offer `destiny` as a tap (from v51, only as the
  choice of the next road at a fulfilment, systems/acts.ts). Reaching one doesn't
  end anything.
- **Destiny rounds** (`npm run destiny -- --round N --runs 20`): runs go in `rounds/round-N.json` and notes in
  `rounds/round-N.md`; the site build makes `samples/round-N.html` and the `destiny-run` pages from them
  (`tools/rounds.ts`). Commit both files after a round. `rounds/featured.json` (seed, destiny, botSeed, turns, story, why) puts a playtest run chosen by hand on the
  Destiny run page instead; it is replayed on the code being built, so check its marks still match when the game changes. Long runs need the caches in world/creatures/calendar/genre:
  anything kept per room must read only the generated world, never the store.

## How the world works (stage 34, generator v34: fewer steps, fewer loops)

- **Version gates** as before: games at `version >= 34` (`TRAVEL_V` in engine/next.ts, `EVEN_V` in systems/combat.ts).
  Nothing new is generated; only what is offered and said changes.
- **Journeys, not steps**: a place three or more rooms off that a walk can set off toward (`walkable`: known, within
  `WALK_REACH`, a way toward it) is offered as `travel to`, and a trouble's way three or more rooms off offers the
  journey first (`aim.travel`). A walk that just couldn't start isn't offered again at once. Going round the same few
  rooms above ground (`outOfRound`: 16 turns, 6 rooms or fewer) offers a journey to a known place out of them.
- **Loops closed**: terms turned down today aren't pressed again that day (`turnedDown` in systems/quests.ts); night
  outside with no light of your own says a trouble's way but doesn't press it (`nightOut`); a cave mouth just climbed
  out of isn't offered again at once; a trouble below counts as a reason to go down only in its own region and only with
  a light (`carriesLight`); below ground, the way past a warning is offered when every other way leads back or the
  last turns went round the same rooms, and a spotted trap offers `disarm`; an empty lair is waited at once, then left.
- **Buying**: a shop's buy taps are only what the player can pay for, never a second of a lasting thing they carry, and
  with no light of your own a light comes first; after dark a shopkeeper here who sells a light offers it with its price.
- **Fights about even** (`w >= 0.5`) are offered too, saying "about even, it could go either way" (`oddsNote`); flee is
  offered below `0.45`; a wary creature is offered as a hunt from `0.7`. Still nothing changes any other creature.
- **No refused journeys**: `walkable` also needs the place among the ones a walk looks through (this region and the next,
  `places.near(x, y, 1)`); a trouble's way offers `travel to` only where `wayToward` finds a way from here, above ground;
  a trouble below ground is walked to by its way down (walkHooks). The review's `refused-tap` check flags a command the
  game offered as a tap and then refused (a walk that got some of the way is not a refusal); keep it at zero.
- **Below ground**: on the level where a trouble lies, a hook leads along the level to it, keeping out of rooms where
  something would fight; with no way, the trouble is parked and the player is led out. Going round two rooms (5 turns)
  or six (16 turns) parks the trouble below in this region. A walk stopped by something more than an even fight offers
  the way around first.
- **Fewer repeats**: the journey line isn't pressed on a player stepping by hand; `status` is offered once after turn 15
  to a player who hasn't looked; a town's "this place stands out" is said on its square only.

## How the world works (stage 38, generator v38: what's dire comes first)

- **Dire** (`dire()` in engine/next.ts, `DIRE_V`): a danger hook asks `dire(c, need, value, start, ease)`, which stays
  true from `start` until the value falls below `ease` (kept in `player.dire`). A danger offer may carry `soon` (turns
  until it would kill); the soonest wins. A new dire condition should be a danger hook with a `soon`, and must always
  offer something that works here and now, or nothing (hunger offers no `rest` when there is no food: work can pay).
- **Failed offers** (`noteBefore`/`noteFailed`/`failed`): an offered command that did nothing (a walk with no way on,
  a refusal with no deltas and no move) is remembered in `player.failed`; twice within `FAIL_TURNS` and it isn't offered.
  Name things in offers with `call(c, thing)`, never the bare noun.
- **Attacked first**: an unprovoked attack sets `angry` on the attacker (in-fight state; Nemesis rule 1).
- **In passing** (`kit` in engine/next.ts): wield the best weapon carried, wear armour not worn, and outside towns take
  what is useful and lacking (food or drink under `KIT_FOOD`, a light, a cure, a better weapon, new armour, something
  worth `KIT_SELL`), up to `KIT_MAX` things carried. There are no carry limits yet (Joseph: later, with a rule for what
  to drop).
- **Water to carry** (systems/survival.ts, `FLASK_V`): a newcomer wakes with a full flask (`flask:<pid>`, spawned once by
  key, `faucet:start`); an empty vessel is offered a fill where there is water. Provisions entries marked `everywhere`
  (packs/provisions/v38-flask.json) add their kinds to every shop that keeps provisions in regions drawn at their version.
- **Provisions for the road** (systems/earn.ts, `PROVISIONS`): at a shop at work, a player carrying fewer than two drinks
  or foods, or nothing to carry water in, is offered one they can pay for twice over (a `readyHooks` step); a parched
  player at a shop with a drink is offered it (`drinkHooks` in survival.ts).
- **Hazards and fights**: no need's way passes through a hazard (`wayFor`'s `avoid`); `flee` never picks a locked door
  or (when there is another way) a hazard; beside a predator or territorial creature you would likely lose to, and not
  yet at you, stepping back out the way you came is a danger offer; a walk stopped by a foe offers the way around first
  unless the odds are 0.6 or better.
- **Parked below** (`isParked` in engine/next.ts): from v38 going round a level parks every trouble below that region
  (`parked = ['below:<rx>,<ry>', turn]`), and twelve steps below ground with no room not seen before (`ROUND_BELOW`,
  `tally['new-room']`) counts as going round. Read a parked place only through `isParked`.

## How the world works (stage 39, generator v39: more fights in the wild)

- **Wilds** (`WILDS_V`, `WILDS` in engine/creatures.ts): regions drawn at v39 or later draw creatures that fight (predator
  or territorial) a second time on the `wilds:<creature>` stream, at `WILDS` times their chance, never in a sanctuary
  (Joseph: combat is a big part of this kind of game; the target was about 10 to 12% of turns in a fight). Tune it by
  the share of turns in a fight and deaths per run, measured over destiny runs.
- **Ambush**: a creature that turns on you unprovoked says so first (`fight.ambush`).
- **Mending somewhere safe** (`exposed`, `MEND_TOWN` in systems/survival.ts): badly hurt where something that fights
  lives within roaming reach, the mend offer is the way to the nearest town seen within `MEND_TOWN` steps, around
  hazards and creatures that fight (`mend.town`); with none near, rest as before.
- **Goals** (`GOALS_39`, `STEPS_39` in systems/destiny.ts): skill adds `second` (a second job skill at `SECOND_LEVEL`,
  read by `secondTrade`), renown adds `six` (`SUNG_DEEDS_39`), artistry's `hand` is craft `HAND_LEVEL_39`. Add a new
  goal as a new step id; never change what an old id means for an older version.

## How the world works (stage 40, generator v40: smoother play)

- **Version gate**: `FLOW_V` (engine/next.ts); games at v40 or later. The pack is one phrase (`fight.turned`).
- **Loops are broken** (`noteLoop`, `LOOP_STEPS`): when the last six rooms went A, B, A, B and the last six commands were
  two taken in turn, both commands are set aside as failed for the day (`failed`). A travel that leaves the player
  where they stood counts as failed too. Any new offer that walks somewhere is covered; don't add per-offer loop guards.
- **Fights by what is left** (`odds` in systems/combat.ts): a creature's live `hp` is weighed, not its kind's; badly
  hurt, a fight is kept at while it would still be won at `HOLD_ON`; a fight that turns says so (`fight.turned`).
- **Hazard ways out** (`wayOut` in systems/survival.ts) search up and down too, and skip the room just left while another
  way out exists.
- **A hook's blocked text** that ends in a full stop is said as it is (engine/game.ts `move`).
- **Courtship** (`toCourted` in systems/destiny.ts): the household remembers where each person was courted
  (`wooed[id].at`); once one courtship has begun, the lineage offer goes back to them instead of courting whoever is met.

## How the world works (stage 41, generator v41: tidier play)

- **Version gate**: `TIDY_V` (engine/next.ts); games at v41 or later. The pack is one phrase (`quest.busy`).
- **Going round in a small circle** (`outOfRound`) is checked before any other offer, so a walk around three or four
  rooms is broken too, not only one between two.
- **Fines** (systems/earn.ts, `payFine`): a player barred by an unpaid fine is offered `pay fine` in town when they
  can pay it, before the hungry step to a trader.
- **No new fights badly hurt**: attack offers wait while hp is a third or less (systems/combat.ts).
- **Jobs** (systems/quests.ts): a guard job points at the house, not the lair, and offers `wait` there; a job warns once
  before it runs out (`WARN_MIN`, `warned` on the record) and its end says plainly whose help is no longer needed; with
  `BUSY` jobs open, someone asking for help says so (`quest.busy`) and `accept` isn't the first tap. Giving one of
  several alike things (sealed letters) gives the one meant for the person here.
- **Boats** (systems/vessels.ts): a boat that only crosses water meets raiders only on a crossing, not dragged over
  land, and with no guns aboard `fire` isn't offered.
- **Destiny steps** say how far (`2 of 5`) and the next step, and go in the journal (kind `destiny`).

## How the world works (stage 42, generator v42: a death ends the turn)

- **Version gate**: `REVIVE_V` (engine/life.ts); games at v42 or later. The pack is one phrase (`walk.fell`).
- **A death ends the turn**: `c.diedNow()` is true once the player has died during the command being carried out. Then
  `move` does nothing, the walk and `flee` stop, no system tick runs and no further typed command runs, and
  `staleBeforeDeath` drops the taps shown before the death so `offerNext` offers a fresh one. Anything new that loops
  over steps or blows in one command must stop on `c.diedNow()`.
- **Waking**: the body is renewed before `wakePlace` weighs where is safe; no predator or territorial creature in the
  room; `player.grace` (`GRACE_TURNS`) spares the player unprovoked attacks and fines; `equipped` is cleared (the gear
  is in the grave).
- **Pictures** (engine/session.ts): from v42 the scene goes before the last room title of the turn (the one followed by
  ways out), the room the turn ends in.

## How the world works (stage 43, generator v43: back to the one who asked)

- **Version gate**: `RETURN_V` (systems/quests.ts); games at v43 or later. The pack is phrases only.
- **Finished work leads home**: `backHome(c, q)` is true when a job is only left to be told (investigate, negotiate, a
  cull done) or handed over (`inHand`: the thing a recover, retrieve, fetch or repair needs is carried). `questAim` takes
  such a job first, and at home `present` offers `give <it> to <them>` (`back.give`) or `talk to <them>`.
- **Promised things** (`promisedHooks`, `spare` in engine/next.ts): any offer to eat, drink or sell something carried
  must check `spare(c, o)`, so nothing a job waits for is used up.
- **A job's carried thing** (`q.item`) that lies in a room other than where it was lost is gone back for (`dropped`);
  one anywhere else (given away, rotted, sold) ends the job (`gone`), saying so (`quest.gone`).

## How the world works (stage 44, generator v44: destinies you can follow)

- **Version gates**: games at `version >= 44` (`COURT_V`, `SUNG_V`, `ART_V` in systems/destiny.ts, `FORM_V` in
  engine/rumours.ts, `BOAT_V` in systems/transport.ts). Nothing new is generated.
- **Courts** (`player.court`, `courtsTried`): one court is sought until reached, the rank comes or the player rules;
  `courtProgress` gives it up after `COURT_TRIES` journeys that brought it no nearer (`court.far`), for `COURT_RETRY`
  turns. Read readiness with `courtWhy` (standing as the seat's region sees it).
- **Steps** are checked every turn; `stepWhy` and `nextAsk` say what brought a step and what the next one asks.
- **Deed forms** (`packs/deeds/v44-forms.json`): a deeds entry with `deed: <act>` is a way of telling that act. The
  delta keeps `act` (laws, service, titles and standing read it) and adds `form`; news, songs and renown read
  `wordsOf`. A new kind of finished need gets a form in `DEED_FORMS` (systems/quests.ts), and its `who` names the one
  it was done for. Renown counts forms as kinds, never `break-law`.
- **Artistry** never offers a square with a work of the player's (`paintedHere`); a new way to practise craft should
  join `artistryRoad`. **Wealth**'s mount is read from what was bought (`carries`).

## How the world works (stage 44, generator v44: a trade you can follow, a household you come home to)

- **Version gates**: games at `version >= 44` (`TRADE_V` in systems/destiny.ts, `HOME_V` in systems/household.ts,
  `KEEP_V` in systems/homes.ts); regions drawn at v44 or later for signs and maps (`WRITING_V` in engine/world.ts).
- **Step words** come from `wordOf(c, destiny, step)`, which names the trade for skill; use it wherever a step is said.
  `tradeAim` is the trade and level the skill destiny works toward now; `tradeLadder` tells it as it changes. The
  skill destiny keeps to one trade (`keptTrade`: the way learned, then the trade a rank was earned in); a name is made
  in a trade held at a master's rank (`nameTrade`), never just the skill with most practice.
- **Fulfilled destinies offer nothing more**: nextHooks and readyHooks skip a destiny in `reached`; the fulfilment line
  names the others (`destiny.other`). Never offer `destiny` as a tap.
- **Word from home**: `household.call` holds word waiting at home (a child born or come of age away from home); a
  walkHooks entry names `home`, `homeCall` offers the way, and `cameHome` (the tick) plays the scene and clears it. A
  child come of age away from home is `met: false` until then; Lineage's heir step waits for it.
- **A town house** (`player.houses`): its upkeep is told the week it falls due, with the squatters' deadline, and the way
  back (`my house`) and `pay upkeep` are offered while two weeks or more are owed.

## How the world works (stage 44, generator v44: ruling is something to do)

- **Version gate**: games at `version >= 44` (`RULE_V` in systems/honours.ts).
- **Ruling**: `player.crown` is a crowning still to come at court (played by the honours tick there); `hold court` (verb
  `audience`) draws one petition a day on the `polity` stream (`petition:<day>`), granted through `sink:largesse` and
  told as the `grant-petition` deed. `greetHooks` (systems/core.ts) replace a trait's greeting (a ruler by title). A
  chosen ruler is told `TERM_WARN_DAYS` before the choosing that ends the term and offered the way to stand again.
- **Campaigns**: a name stood with is offered again at court once the weight it would bring has grown by
  `CAMPAIGN_GAIN` (systems/destiny.ts), since a stand counts what is brought when it is put forward.

## How the world works (stage 44, generator v44: art made with what you carry)

- **Version gate**: games at `version >= 44` (`WORKS_V` in systems/lore.ts).
- **Forms** come from `packs/artforms` (word, `kinds` and `tags` a work can be made with, `made` saying how, `needs` when
  it can't be made without). A carried thing that suits the form (`materialFor`, never one a job waits for) is moved into
  `works:<room>:<work>` and adds `MATERIAL_BONUS` to the quality roll; the work keeps `made` and the square shows it. A new
  wild thing a player can pick up should suit some form.
- **Offers** (`workOffer`): a form that uses something carried and isn't in this square yet, else (a square with no work
  of the player's) the next form in turn; the subject goes round the town, the season and whoever is here.
- **Masterworks echo**: `masterworkTalk` (registered in legends.ts, since lore.ts loads while core.ts does) has
  townsfolk speak of a masterwork in their square one day in three, by person and day. It only reads.
## How the world works (generator v45: ways that hold)

- **Version gate**: `ROUTE_V` (engine/route.ts); games at v45 or later. The pack is four phrases (packs/text/route-v45.json).
- **Routes** (`routeStep`): the one way to take a step toward a place from v44. It keeps up to `ROUTES` routes on the
  player (`player.routes`: target, turn, rooms) and follows one while the player stands on it, so the way doesn't change
  as the 3x3-region search window moves. Use `routeStep` for anything new that steps toward a place, never `wayFor` per step.
- **Walks give up** after `GIVE_UP` tries that get no nearer (`player.goes`), saying `walk.stop.lost`; the travel then counts
  as failed for the day.
- **Unsafe rooms** (`unsafe` in engine/next.ts): a hazard (unless already in one), the room just fled, or a room where a
  `riskHooks` entry gives odds under `RISK`. Step offers skip them; `dropFailed` takes failed or deadly steps off any
  line's taps. A new kind of danger in a room should add a risk hook.
- **Hazard crossings**: the room a player stepped from into a hazard is kept (`player.crossing`, `CROSS_TURNS`); the way
  out goes on from there, not back.
- **One line in a danger** (`ONE_LINE_V`, `oneLine`): a danger's offer takes every other walk (in a fight, every tap) off
  the turn; a suggestion left with none is said as plain text (the adventurer's brain reads that text). A system's own
  walk can't outvote a danger hook; give it one instead.
- **Every step says why** (`WHY_V`): an offer that steps gives `to` (the place's name) beside its `say`; a step's reason is
  never dropped as said before. A new `go` offer must say why, in words: never a bare "You could try: go east."
- **Turning aside**: a trouble's step that isn't the way the place lies says why (`roundWhy`).
- **Real choices** (`CHOICE_V`, `choices` in engine/next.ts): in a town, the offer comes with up to `CHOICES` steps of
  other kinds beside it ("Or you could: ..."); a walk and a travel are one kind. Every one passes `acceptable`. A journey
  given up as lost isn't offered to break a round either (`outOfRound`).
- **Said once in a while** (`ECHO_V`, `ECHO_TURNS` in engine/game.ts): society and ecology words about a place come
  again only after a while or on a look, and no line is said twice in one turn. **Words that agree**: `agree` (`GRAMMAR_V`)
  mends articles and verbs in what is said; a new plural or mass name that reads wrong gets a case there.
- **Ways in full**: a tap to go says `go south`, never `go s`; a badly hurt player far from a town travels there in one go.
- **A trouble below lies below**: from the surface its way is said as below, down its way in; a `walkHooks` entry may
  give `arrive`, the words a walk says on coming there ("the way down to X's trouble").
- **The middle game** (`MIDDLE_V`, `MIDDLE_TURNS`): after the opening, examine is offered only for things `worthALook`, a
  sight first only with someone there (`newFace`), and a town with people not yet met before a sight; a new filler offer
  should point at people, work or a job before scenery.
- **Lines that keep to the place** (`GRAMMAR_V`): `fit.town.44` and `fit.coast.44` (packs/text/fit-v45.json) join the fit
  lists; a greeting naming the fire (`greet.fire`) stops before it where there is none; a genre with no air line that holds in the open
  country gets `air.wild.<genre>`; contraband is said by
  `outlawed.<tag>`. A new genre `air` line that needs houses or water needs its phrase in one of those lists.

## How the world works (generator v45: a destiny fulfilled opens a road)

- **Version gate**: `ROAD_V` (systems/destiny.ts); games at v45 or later. The pack is phrases (packs/text/road-v45.json).
- **The scene** (`fulfilled45`): the fulfilment line, a scene line for that destiny (`destiny.scene.<id>`), how the day goes
  on (`destiny.after`), then the road. A new destiny needs its scene phrase.
- **The road** (`road`, `aimOf`): the unreached destiny with the largest share of its steps marked, kept as `destiny.road`.
  Once the chosen destiny is reached, every offer, ladder and step line reads `aimOf(c)`, never `me(c).id`; choosing a
  destiny with `destiny <name>` still decides, and the road is never offered as the `destiny` verb.

## How the world works (generator v45: fewer lines read again)

- **Version gate**: `BRIEF_V` (engine/game.ts); games at v45 or later. The pack is one phrase (packs/text/brief-v45.json).
- **Brief rooms** (`describedLately`, `player.described`): a room described in the last `BRIEF_TURNS` turns, stepped into
  again, shows its title, people, creatures, loose things, systems' `present` lines and exits, but not its prose, the
  systems' `describe` words or what is fixed in place; a look is always full. The exits line stays (bots read it).
- **Said when it changes**: a status line that a system adds on every step (what you ride, who walks with you, the way
  to a trouble) is said on a look, when its words change, or after a while. Add the same care to a new per-step line.
- **Rest away** (`restAway` in engine/next.ts): when rest or sleep is the offer but something that fights is here and not
  at you, the offer is a step to a quiet room next door, to rest there.
- Measure repeats with `npm run playtest -- --turns 1000 --only <destiny>` and the `(N lines as before)` counts.

## How the world works (generator v46: the hand-in first, the way kept with company)

- **Version gate**: `LED_V` (engine/next.ts); games at v46 or later. The pack is one phrase (packs/text/led-v46.json).
- **Hand-in first** (`questAim`): with a job done or in hand and its asker here, no job's way is shown or offered; the
  give or talk is the offer.
- **Led** (`led` in engine/next.ts): while `followHooks` name anyone, `outOfRound` and `towardSomewhere` offer nothing,
  and `nightOut` (systems/quests.ts) doesn't hold back the way, since followers light it (`follow.night`).

## How the world works (stage 44, generator v44: fights weighed as they are fought)

- **Version gate**: `STAND_V` (systems/combat.ts); games at v44 or later. The pack is three phrases (`fight.stand`,
  `fight.hurt.near`, `fight.hurt.risk`).
- **Group odds** (`melee` and `groupRate` in engine/power.ts): the player strikes the first creature still standing,
  and up to `STRIKERS` still standing strike back each round. With one creature it is exactly `duel`. `odds` uses it
  for everything hostile in the room, at the player's current health.
- **Fleeing** (`flee`, `clearOf`, `fleeRisk`): the way back if clear, else a way with no hazard, nothing that fights and
  no peril, else a hazard with nothing that fights (a hazard hurts over time, a blow at once). `fleeRisk` is the exact chance the free blows of turning to run kill (every roll counted, `blowOdds`); the
  danger hook offers to fight on when it is greater than the chance of losing the fight. Badly hurt, the note with a
  fight still going is `hurtNote`, never "you should win".

## How the world works (stage 44, generator v44: the town warns before it fines)

- **Version gate**: `FINE_V` (systems/society.ts); games at v44 or later. The pack is three phrases (`law.curfew.warn`,
  `law.weapon.slung`, `law.weapon.drawn`).
- **The weapon law** (`weaponLaw`, `unsling`): the first time in a day a weapon is in hand in a town with `bare-weapon`,
  it is slung (`player.slung`), not fined; out of such a town it is wielded again. `holsterHooks` (engine/next.ts) keep
  the in-passing `wield` offer away while a law holds; a hook must only read.
- **The curfew** (`curfewTick`): warns once a night per town (`player.curfewWarned`), and fines only a move made
  `CURFEW_GRACE` turns or more after the warning, once that night. Only the player's own light counts.
- **Settling** (`settleWay`): every fine and the shop's refusal over one add `pay fine` when `worthIn` covers all that is
  owed, else `hireWay`. A new refusal over a fine should add it too.
- **Dark ways** (`knownTown` in systems/transport.ts): a known town without a curfew comes first.

## How the world works (stage 44, generator v44: food where you are)

- **Version gate**: `FEED_V` (systems/earn.ts); games at v44 or later. The pack is two phrases (`hunger.lying`,
  `hunger.gather`).
- **Hunger offers** (`hungerStep`): out of town, food lying here comes first (`eat`), then `gather` where the wild has
  food today (`gatherAt` in systems/wild.ts), then a forage search. Places that can be gathered count when looking for
  somewhere to find food. A shut shop is waited at for `FOOD_WAIT` turns at most, then the next way is offered.
- **Words**: a hunger offer says "hungry" until `STARVING`, as the body does; a forage that finds nothing says so, even
  on a second search the same day.

## How the world works (stage 44, generator v44: bounties that pay)

- **Version gate**: `QUARRY_V` (systems/earn.ts); games at v44 or later. The pack is one phrase (`bounty.any`).
- **Any of the kind**: a kill is noted on the player by kind and room (`player.slain`, up to `SLEW_LIMIT`); a bounty is
  met by one of its kind killed within `QUARRY_NEAR` rooms of its lair on or after its week, and the kill that pays is
  used up. Older games still want the one from the lair (`slew`).
- **Kinds first**: a town in a region drawn at v44 or later picks a kind of quarry, then one of its lairs (the town's
  version, not the player's, so everyone is told the same).

## How the world works (stage 44, generator v44: what a death leaves)

- **Version gate**: `GRAVE_V` (engine/life.ts); games at v44 or later. The pack is four phrases (`grave.yours`,
  `grave.own`, `death.skill`, `affliction.passes`).
- **Your grave** (`ownGrave`, by its `of` prop): the room says "In your grave", examine says it is yours, and a
  `readyHooks` offer in systems/survival.ts takes back what is in it (`take all from grave`) while it holds anything.
- **Taking from a container** (`take` in systems/core.ts): words after `from` name the container; only what is in it is
  taken, and `take from X` with nothing before it takes all.
- **What death took**: each skill whose level fell is said with its new level. A blessing or curse says when it passes.

## How the world works (stage 44, generator v44: rest that says how you are)

- **Version gate**: `REST_V` (systems/survival.ts), `CURE_V` (systems/earn.ts); games at v44 or later. The pack is four
  phrases (`mend.health`, `sleep.hurt`, `sick.carried`, `sick.sold`).
- **Health after rest**: `rest` and `sleep` end with the health line; waking a third hurt or worse says so. The mend
  offer gives the numbers.
- **Sickness** (a danger hook in systems/earn.ts, `soon` behind anything that kills): a cure carried is offered
  (`eat`), else one sold here that can be paid for. A cure is a thing whose tags meet the illness's `cure` and that can
  be eaten (food or tagged `cure`).

## How the world works (stage 44, generator v44: fights that name who is fighting)

- **Version gate**: `SHOWN_V` (systems/combat.ts); games at v44 or later. The pack is four phrases (`wound.some.machine`,
  `wound.bad.machine`, `wound.some.spirit`, `wound.bad.spirit`).
- **Shown before it acts**: creatures `present` shows are remembered per game (in memory, by room); one that strikes
  without having been shown gets its `here` line first.
- **Another**: in a tick, a second creature of a kind that already struck this turn, or one whose fellow fell this
  turn, is "Another ..." in its lines (`creatureHits(c, k, when, another)`).
- **No blood**: `woundLine` reads `wound.<level>.<tag>` for a creature tagged `machine` or `spirit`. A new bloodless tag
  needs its phrases.

## How the world works (stage 44, generator v44: only the fight or the way out)

- **Version gate**: `FOE_V` (engine/next.ts); games at v44 or later. No pack of its own.
- **A foe at you** (`foeHere`, `fitsFoe`): while a creature that fights is angry at the player here, every tap a turn
  offers (its own lines' taps, danger hooks, what the game said to try, the next step) must be `attack`, `flee`, a step,
  `wield` or `wear`; with nothing else, `flee`. With one here not at you yet, `rest` and `sleep` aren't offered.
  A new offer that makes sense mid-fight needs adding to `FIGHT_OR_FLIGHT`.

## How the world works (generator v44: deadlines in time)

- **Version gate**: `DEADLINE_V` (systems/quests.ts); games at v44 or later. The pack is phrases only.
- **Warned a day ahead** (`WARN_DAY`): a job is warned once, a world day before it runs out, in one line for all jobs
  warned that turn (`quest.warn`, `quest.warns`), with the time left (`timeLeft`) and where the job lies. The quests log
  gives the time left too.
- **What comes first** (`questAim`): a job ready to hand in, then a dropped thing, then a warned job (shown however far,
  and never set aside as parked), then the rest; within each, the one that runs out soonest. Per-job ways are `aimFor`.

## How the world works (generator v44: keys at their doors)

- **Version gate**: `KEY_DOOR_V` (systems/dungeons.ts); games at v44 or later. The pack is phrases only.
- **A locked door between the player and a job below** (a `readyHooks` step): on the door's near side (`sideOf`, the
  level's links without the door), with the key, `unlock` at the door or the way to it; without it, the way to where the
  key lies on this side and `take` there; with no key to be had, every job below that region is parked (`below:`).

## How the world works (generator v44: a watch kept in one go)

- **Version gate**: `WATCH_V` (systems/quests.ts); games at v44 or later. The pack is phrases only.
- **Watches**: a `wait` at the house keeps the watch to its end (the tick reads the command just done from
  `player.recent`); halfway, what the watch is about comes close and goes (`watch.near`, words only: no creature changes);
  the watch ends when its count does, and someone who is out leaves the pay (`complete(..., away)`, `watch.away`).
  A house that is itself the lair gets no watch (`needOf`).

## How the world works (generator v44: captives held only while guarded)

- **Version gate**: `CAPTIVE_V` (systems/quests.ts); games at v44 or later. The pack is one phrase (`captive.away`).
- **Captives**: someone held at a lair is held only while one of its creatures is in the room now (`creaturesAt`); with
  them all out, the captive comes away at once. Nothing about the creatures changes (Nemesis rules hold).

## How the world works (generator v44: one job for neighbours who want the same)

- **Version gate**: `SAME_JOB_V` (systems/quests.ts); games at v44 or later. The pack is phrases only.
- **Same job** (`sameJob`): a need with the same id and target as a job the player has open, or did this week, for
  someone else is not taken on again, not offered (`Type accept`), and not pointed to (`needNear`).

## How the world works (generator v44: words with whoever is here)

- **Version gates**: `HERE_V` (systems/quests.ts) and `OPEN_V` (systems/town.ts); games at v44 or later. The pack is
  phrases only.
- **Someone just spoken with** (`justSpoken`): when the last command was talking with the person whose room this is,
  `accept` reaches them even if the hour has just sent them out. Read from `player.recent` only (no memory on the actor).
- **Thanks from afar**: a job finished where its asker isn't (a letter delivered) says word reaches them (`quest.word`);
  only someone here speaks.
- **A returning hand** (`workedFor`): someone you took on work for greets you with `greet.back`, never as a stranger.
- **Shops shut, not gone** (`shopOpen`): a shopkeeper home for the night is said to be here and not trading
  (`shop.shut`); `wares` is offered only while the shop is open. Use `shopOpen` for any new offer to trade.

## How the world works (generator v44: names that aren't words)

- **Version gate**: `PLAIN_NAME_V` (engine/society.ts); people in places (and realms) drawn at v44 or later. Callers of
  `personName` pass the version of the place the person belongs to; a name that is a word of `name.shun` ("To", "Not")
  is drawn again from the same stream. Older places keep their names. Add a word to `name.shun` in a new pack entry
  only with a new version.

## How the world works (stage 45, generator v45: destinies that keep going)

- **Version gate**: games at `version >= 45` (`WORKED_V` in systems/destiny.ts).
- **Skill**: `keptTrade` prefers the way's job skill most jobs pay for; a skill destiny with no rank takes any work, then
  `tradeTown` (the nearest seen town where the trade's work is given, reading only towns' own regions, which seeing them
  drew), then `toTown`. Every stage of a destiny must have a next thing to offer somewhere: in town, in another town or
  on the way to one.
- **Households** (`HEARTH_V` in systems/household.ts): word from home every `VISIT_DAYS` away is a `visit` call (the
  same call, walk hook and offer as a birth); `cameHome` plays it as a scene, and so does coming home after `SCENE_DAYS`.
  Courting reads `regard` (the person's own feeling, never lowered by the realm's view of deeds), never `opinion`.
- **Courtship in legs** (`LEGS_V`, generator v46): `courtedTown` is a walk hook while a courtship is under way, and
  `toCourted` offers `travel to <town>` from afar (more than `COURT_NEAR` rooms off, on any day).
- **A ruler's day** (`REIGN_V` in systems/honours.ts, generator v46): `rulersDay` is a `readyHooks` offer, kept; `toCourt`
  in destiny.ts is kept too. A new step a ruler or a candidate must take should go there, not in `nextHooks`.
- **Works chosen** (`CHOOSE_V` in systems/lore.ts, generator v46): a bare `compose` is a choice (`workChoices`), and
  `materialFor` never picks what a player needs (`needed`). A new thing players carry for use should be kept out there.
- **Beats** (`BEATS_V` in systems/destiny.ts, generator v47): `beat` speaks of the aimed destiny after `BEAT_TURNS` quiet
  turns. One marriage at a time (`ONE_WED_V` in systems/household.ts; honours' `propose` checks the household too).
- **The realm climbed** (`CLIMB_V`, `climbed` and `backToRealm` in systems/quests.ts, generator v47): power's court line
  and its way back read the realm of the highest rank held, never the realm the player happens to stand in.
- **Commissions** (`COMMISSION_V` in systems/lore.ts, generator v47): `commissionHere` is pure by town and day; the pay
  is one-off by `commission <room> <day>`.
- **Fame** (`FAME_V` in systems/identity.ts, generator v47): `fameHere` counts good deeds heard of and recognised here; a
  price that a keeper asks or pays should add `fameOp(c)` to the opinion it reads.
- **Weather on works** (`WEATHER_V` in systems/lore.ts, generator v47): `spoiledBy` is pure (the seed's weather after the
  day a work was made); a new outdoor art form that can't stand weather joins `WEATHERS`, a new harsh weather `HARSH`.
- **Setbacks** (`SETBACK_V` in systems/destiny.ts, generator v47): drawn from the chronicle and the news, never a fight;
  an outbreak raises food and cures in the region's markets (`SICK_PRICE`, a price hook). A new destiny needs one.
- **Songs by size** (`TALES_V` in systems/legends.ts, generator v48): `songBegins` is the one test of when a deed's song
  starts in a region (Infinity if never): `deedSize` 0 (a harmless kill) is never sung or counted, 2 (danger
  `GREAT_DANGER` or a boss) is sung sooner and faster. `boast` writes `told` on `tale:<deed>`, a second place the song
  spreads from, so a song stays a pure function of the log. Anything that counts songs should read `songBegins`.
- **Field studies and commissions** (`STUDY_V` in systems/lore.ts, generator v48; commissions for any hand and fame pay from it too): `sketch` keeps
  `player.studies` (a subject each) and `player.sketched` (rooms); a work whose subject names a study uses it up for
  `STUDY_BONUS`. `commissionHere(c, at?)` is pure by square and day; its pay reads `fameHere`. A new practice for artistry
  away from a square should, like a study, feed the square's works.
- **The masterwork's plan** (`PLAN_V` in systems/lore.ts, generator v48): `masterworkPlan` is the four parts (hand, stuff,
  study, fame); with all of them a work is a masterwork whatever the roll. Say the plan with `planWords`; a new way to a
  masterwork should be a part of the plan the player can watch, never a hidden bonus.
- **Roles in world events** (`ROLE_V` in systems/events.ts, generator v48): `roleHere` reads the disasters, the
  chronicle's epidemics and `feastsAt` for the player's town and offers `lend a hand` once each (`player.roles`); each is a
  deed of its own kind (`relief`, `tend`, `celebrate`). It never changes the event. A new kind of world event should offer
  a role here too.
- **Costly last choices** (`COSTLY_V`, `ALMS_V` in systems/destiny.ts, `RIVAL_V` in honours.ts, generator v47): each destiny's
  last step has a dear way to it that anyone may take (pledge, a carried thing in a work, alms, apprentice, masterclass,
  venture). A new destiny needs one, offered only while its last step is the one left.
- **Guards and rank pay** (`GUARDS_V` in systems/honours.ts, `RANK_PAY_V` in systems/quests.ts, generator v47): the guards
  change only the fight's own creatures' in-fight state (`held`, `angry`); a job's pay grows by `RANK_PAY` a rank held.
- **Rivals and pledges** (`RIVAL_V` in systems/honours.ts, generator v47): a stand names the seat's side and how the name
  stands beside it; `pledge` adds a point to the stand itself (`pledged` on the stand prop), so the count stays pure.
- **Judging** (`JUDGE_V` in systems/destiny.ts, generator v47): `disputeHere` is pure (town and day on `polity`); a
  judgement is `finish-need` with form `judge`. A new thing rank lets a player do should likewise be a deed that counts.

## How the world works (generator v45: jobs out of reach, carried jobs shown)

- **Version gates**: `CROWD_V` and `CARRY_V` (systems/quests.ts); games at v45 or later. The pack is one phrase
  (`quest.crowd`).
- **Out of reach** (`inHandJobs`): a job whose place is found parked (a door with no key, a way something blocks) is
  marked `stuck` on its record and no longer counts toward `BUSY`, so someone offering work is offered as usual; a full
  hand of jobs that can be done says whose job would wait (the one that runs out last).
- **Carried jobs** (`aimFor`): a job only left to be taken home, or whose thing lies dropped, is shown however far off,
  as a warned job is.

## How the world works (generator v46: needs asked in their askers' words, power kept to one realm)

- **Version gates**: `ASK_V` and `POWER_V` (systems/quests.ts); games at v46 or later. The packs are phrases
  (packs/text/asks-v46.json, packs/text/court-work-v46.json).
- **Wordings** (`askWords`): a need is asked in its own `ask` or one of `ask.<need>`, drawn by the asker and kept from a
  wording someone else used lately (`player.asked`); the same asker keeps theirs. Half the askers begin with `ask.lead`
  ({role}, {town}). A new need should get an `ask.<id>` entry with the same placeholders.
- **Power** (`seeksPower`, `servedRealm`): with power as the destiny (or the road after one), `needNear` points first to
  someone in the realm where most of the player's jobs were done, a nextHooks entry offers the way to them when nothing
  is taken on, and each job done says what the realm's court still asks (`court.*`). honours.ts loads after quests.ts,
  so its numbers are read here directly from the honours pack, the deeds and the standings.

## How the world works (stage 46, generator v46: wares only where trade can happen)

- **Version gate**: `TRADE_V` (systems/town.ts), `PASSING_V` (systems/society.ts); games at v46 or later. The pack is
  two phrases (`trade.refused.own`, `trade.refused.word`).
- **`canTrade(c, a)`** (town.ts) is the one test of whether a keeper would trade now (at work, opinion above -40, no fine
  owed here). Anything that offers `wares` or a buy at a keeper must ask it; it only reads.

## How the world works (stage 46, generator v46: the purse said after each payment)

- **Version gate**: `PURSE_V` (engine/economy.ts); games at v46 or later. The pack is two phrases (`purse.told`,
  `purse.status`).
- **One sum**: `purseTold(c)` is `worthIn` in the local coin, the same sum destinies count. engine/game.ts says it after
  any turn whose purse changed (unless a line already says "all told"); status uses it with more than one kind of coin.

## How the world works (stage 46, generator v46: loot offered for sale)

- **Version gate**: `SELL_V` (systems/town.ts); games at v46 or later. No pack of its own.
- **`sellPrice(c, a, S, o)`** is what `sell` would pay, read only (the week's float is counted without paying it). The
  offer (a `nextHooks` entry before `wares`) takes loot only (`loot`: not equipped, nothing kept for use) worth
  `SELL_MIN` or more, and only a name that parses as `sell` ("sell crate" is `unload`).

## How the world works (stage 46, generator v46: border searches and quarantines said plainly)

- **Version gates**: `SEIZED_V` (systems/finance.ts) counts what guards take at a border with `things` ("two long
  spears"); `KEPT_OUT_V` (systems/alchemy.ts) says plainly that a player seen slipping into a quarantined town is in,
  and fined. No pack of its own.

## How the world works (stage 46, generator v46: pictures and words agree at death and arrival)

- **Version gates**: `WOKE_V` (engine/life.ts): woken somewhere other than the place a death's words name (a shrine
  model with no shrine near, a town model with no town), the words are `death.elsewhere` (packs/text/woke-v46.json).
  `JOINED_V` (engine/game.ts): `joinHooks` name who began walking with the player this turn (quests: `met` on the
  record); the picture's words say they are here, since the words that find them come after the picture.

## How the world works (stage 46, generator v46: one rest mends, and something to save for)

- **Mending** (`MEND_V`, systems/survival.ts): hurt, one `rest` mends until whole, at most `MEND_ROUNDS` rests' worth
  (each its fatigue, stamina, a point of health and two turns; a point of hunger and thirst every third), and stops
  when hunger or thirst reaches `MEND_NEED`, saying why. The health is said once.
- **Saving** (`SAVE_V`, systems/town.ts): `wares` remembers the cheapest lasting thing (worth `SAVE_MIN` or more, not
  food or drink, not carried) the player can't pay for yet in `player.saving`; status says how far off it is
  (`savingFor`), and back at that keeper with enough, a `readyHooks` step offers to buy it. Buying it clears it.

## How the world works (generator v47: a refused step stays refused)

- **Version gate**: `SHUT_V` (engine/next.ts); games at v47 or later. The pack is one phrase (`out.again`).
- **Shut ways** (`shutWay`): a way that refused a step from this room (`player.shut`) is offered by nothing from here:
  not a danger hook (a hazard's way out skips it and says which way won't let you through), not a system's line
  (`dropFailed`). A new way-finder that offers a first step should skip `shutWay` too.
- **Stopped walks** (`player.stuck`, `STUCK_TURNS`): a `travel to` that stopped here for a creature ahead or the dark, or
  went nowhere, counts as `failed` from this room for a while, so it isn't offered to stop on the same spot again. Only
  that walk: setting every walk aside fought the journeys' own choice to go round, and a tapper looped for hundreds of turns.
- **Walks that would stop at once** (`haltHooks`, `halts`): a `travel to` whose first step is into a creature the walk
  stops for isn't offered at all (transport's hook, worked out once a turn). A hook must only read.

## How the world works (stage 47, generator v47: travel is a journey)

- **Journeys** (`JOURNEY_V`, systems/transport.ts): `travel to` goes up to `JOURNEY_STEPS` steps, routed round rooms where
  something that would fight waits when there is a way round (`routeStep`'s `avoid`), and names what it kept clear of. On
  the way it stops for someone with a need (`needOf`), a creature in the way with no way round (offering to face it), a
  creature at you, a town, the dark, or anything a move hook says. A long walk is told in one line, not step by step.

## How the world works (stage 47, generator v47: fights as small puzzles)

- **Moves shown** (`TELL_V`, systems/combat.ts): each round, a creature at the player shows its next move (`moveOf`: a
  pure draw on the `tell` stream by creature and turn, from its kind only: a spring, charge or shot, circling, or a snap).
  `dodge` meets a big move (no blow, and it is left open: `OPEN_BONUS` on the next strike), `brace` halves a blow, and a
  big move not answered lands half again. A strike while it circles is open too. What was shown, the answer readied and
  an opening are the player's own in-fight state (`told`, `stance`, `opening`). The fight offer answers the move
  (`answerFor`). Nemesis rule 1 holds: nothing here reads a creature's past or changes another creature.

## How the world works (generator v47: a place's line said once)

- **Version gate**: `PLACE_V` (engine/game.ts); games at v47 or later. No pack of its own.
- **Area lines** (`hush`, `echoed`): a system's words about the place (society, ecology and now powers) are said on a
  look and on coming into the area; while they go on being true they stay quiet (each sighting renews them), and they
  come again only after `AWAY_TURNS` without them. A look notes them as said. A new system whose `describe` or `present`
  says something true of a whole area should join `ECHOED_47`.

## How the world works (generator v47: earning before sights)

- **Version gate**: `EARN_V` (engine/next.ts); games at v47 or later, in the middle game. The pack is three phrases
  (packs/text/earn-v47.json).
- **earnHooks** (engine/next.ts): after `nextHooks` and before anything to examine or a sight, a way to earn here and now:
  a day's work with someone at work here (society, first), someone near with a job (quests, `needNear`), someone hiring in
  this town (`hireWay`), or a known town within a walk where someone hires (society). A hook must only read. A new way
  to earn that a player can walk to should get one.
- **offerToward** says why when its step isn't the way the place lies (`roundWhy`). The sight is still looked for before
  the earn hooks run, since looking teaches the player the place (the server's adventurer died far more without it).

## How the world works (generator v47: steps that say so, words that agree)

- **Version gate**: `MENU_V` (engine/next.ts) and `AGREE_V` (engine/game.ts); games at v47 or later. The pack is one
  phrase (`route.turn`, packs/text/aside-v47.json).
- **Menus tried and set aside (issue #219)**: other kinds of step beside the offer out of town, with a few words of what
  each is for, made tap-only tests and the server's adventurer swing wildly (noting alternatives as offered changed the
  next offers; adding them beside systems' own lines changed what the adventurer's brain read). Try again behind a
  measured playtest, not with one more threshold.
- **A trouble below whose way in is here** is offered `go down`, not a walk (systems/quests.ts).
- **Turning aside** (`turnAside`, `route.turn`): a suggestion that says a place lies one way and taps a step another
  way gets ", but the way there goes <dir> from here". The runcheck's wrong-direction check accepts that and a diagonal
  that holds the step.
- **Bought things** (`BOUGHT_V` in systems/town.ts): a thing whose id starts `buy:` (bought from a shop) is never the
  sell offer.
- **Agreements** (`AGREE_V`, `agree47` in engine/game.ts): plural and mass names after a or an become some (`PLURAL`,
  `MASS`), a before a vowel becomes an, and suggestions are mended after `offerNext` too. Add a plural or mass word that
  reads wrong to those lists.

## How the world works (generator v47: a captive held is a situation)

- **Version gate**: `SITUATION_V` (systems/quests.ts); games at v47 or later. Packs: phrases (packs/text/situations-v47.json),
  the `free` verb, its paraphrases, and deeds (packs/deeds/v47-situations.json).
- **Situations** (`situationOf`, pure on the `situation` stream keyed by the job's id): a rescue held by captors in the room
  shows a scene and its ways in as taps, the first one drawn (`lead`), each time the player comes back: `free <who>`
  (quiet; seen by a per-turn draw, halved while sneaking: then only the captors in this room turn angry), `attack`, and
  for humanoid captors `ransom <who>` (offered only when `worthIn` covers it). `q.how` records the way (quiet, seen,
  fought, ransom); `complete` tells it by `HOWS` (form, liking, an extra deed). A new way in needs a `HOWS` entry, a form
  and a thanks phrase. Captors who are animals or insects no longer take people (v47 rescues only).
- **A side prize** (`SIDE_V`, `rifle`): humanoid captors have a ledger (`ledger:<job>`, source `situation`, kind `captors
  ledger`) that `rifle camp` takes first, seen by the same chance as a quiet try; it names a buyer in a town near
  (`buyer` prop). Brought home with the captive it goes to `delivered`, pays `LEDGER_PAY` more and is the
  `expose-captors` deed.

## How the world works (generator v47: a recurring cast)

- **Version gate**: `CAST_V` (systems/quests.ts); games at v47, in regions drawn at v47 or later. The pack is phrases
  (packs/text/cast-v47.json).
- **The cast** (`castOf`, pure on the `cast` stream from the region's own people, cached per world): `CAST` people a
  region. Their needs come up `CAST_BOOST` times as often (at most `CAST_MAX`), everyone else's at `CAST_DAMP`, and
  `needNear` points to one of them before a stranger. They are tied in pairs (`tiesOf`: rival, debt, envy, drawn per
  pair), and talking with one says one tie a world day (`player.castSaid`). Ties are words only: nobody rises or falls by
  them and none is about a fight (Nemesis rules 3 and 4). A new kind of tie needs `cast.<kind>.a` and `.b` phrases.

## How the world works (generator v47: ways given up on are left)

- **Version gate**: `STOPPED_V` (systems/quests.ts); games at v47 or later. No pack of its own.
- **Given up** (`lostWay`): once a walk to a job's place has given up (`player.goes` at `GIVE_UP`), `questAim` passes over
  that job, even one about to run out, until a walk from elsewhere tries it again; and a journey to someone that just
  stopped short offers the step on, not the same journey again (`stepTo`).
- **Parks kept** (`PARKS_V`, `keepParks`, `player.parks`): every place parked is kept on its own for `PARK_TURNS`, so a
  later park in the one `parked` slot (a creature left be, another job) doesn't bring back a trouble below given up for
  going round (only `below:` parks are kept so). Read a job's park through `parked` (`jobParked`) in systems/quests.ts.
- **Turned back below** (`FEARED_V` in engine/next.ts): with every way not yet seen left out for what lies in it (a peril),
  the way up says so (`next.below.feared`), not "nothing new down here".
- **Money owed first** (`OWED_V`, `owedHooks` in systems/quests.ts): while a system says money a walk can collect is
  owed (earn.ts: a bounty earned and not yet collected), a job's way is said but not offered, unless the job is about to
  run out or is only left to be told. A new kind of money owed to collect should push an owed hook (it must only read).

- **Journeys** (`JOURNEY_V`, systems/transport.ts): `travel to` goes up to `JOURNEY_STEPS` steps toward a place within
  `WALK_REACH`, planned only on what the player could know (the ground and its hazards, never creatures out of sight).
  It stops, each time with a choice, for what comes into view: a creature that would fight in the next room (go round
  it, `travel to <a word of the place> around the <creature>` (never a way's word: "travel ... south" is a step), when there is a way round, first when the size-up says it would likely
  hurt you badly or worse; or face it), someone with a need, a find worth taking (`worthTaking`) or a sight not seen
  before; each room once (`passed`), never at the journey's end. There is no cap on stops: an eventful trip is the aim
  (Joseph). A stop's choice is the turn's one choice (the place's own walk taps are taken off). `tools/runcheck.ts`
  reports the stops on each trip of 20 rooms or more (`journeys`).
## How the world works (generator v47: the watch comes first at its house)

- **Version gate**: `WATCHED_V` (systems/quests.ts); games at v47 or later. No pack of its own.
- At the house of a watch not yet kept, `questAim` shows no job's way, so the watch's `wait` is the offer.

## How the world works (stage 47, generator v47: the way to a cure)

- **Cures seen** (`CURE_WAY_V`, systems/earn.ts): a shop at work that sells something tagged `cure` or `medicine` is
  remembered on the player (`cureShops`, at most `CURE_SHOPS`, with its cure tags). Sick, with no cure carried or sold
  here, the danger offer is the way (`offerToward`) to the nearest one that sells a cure for this sickness.

## How the world works (stage 47, generator v47: riding to a trouble)

- **Riding** (`RIDE_WAY_V`, systems/transport.ts): `travel to` a name that isn't a place the mount can ride to (a trouble,
  a quarry, someone owed or owing) walks there as on foot (`walk`), the mount along with you; a boat keeps to water.

## How the world works (generator v48: the thing a job needs, taken first)

- **Version gate**: `TAKE_V` (systems/quests.ts); games at v48 or later. The pack is one phrase (`job.take`).
- **Taken first** (`takeHere`): a recover or retrieve job's thing lying in the room is a `present` suggestion to take it,
  so it comes before anything but a danger (a fight's own filter still takes it off while something is at you).

## How the world works (stage 48, generator v48: no harm you weren't warned of)

- **Version gates**: games at `version >= 48`.
- **Cures seen** (`CURE_KEPT_V`, systems/earn.ts): only wares that would be offered count (something to eat, or tagged
  `cure`), and steps to the shop keep to one route (`routeStep`).
- **No tap into what was warned of** (`TRAP_OUT_V`, systems/survival.ts): a way out of a hazard keeps out of rooms with a
  trap still set (`armedTrapAt`, society.ts) while there is another; hurt to half beside rooms all warned of, mend first.
  A journey never stops to ask on ground that hurts, and goes round a creature ahead there when it can
  (`HAZARD_STOP_V`, systems/transport.ts).
- **A turn to act** (`ARRIVE_V`, systems/combat.ts): badly hurt (a third or less), a creature that turns on you as you come
  in strikes from the next turn (`body.spared` keeps it to every pass of that turn's tick).
  A creature that falls on you unprovoked is held there for the fight (`engage`, `HOLD_V`).
- **The weapon law** (`SLING_V`, systems/society.ts): the weapon is slung each time you come into town from outside it
  (`player.trail`), so coming and going the same day is never fined.
- **Stranded vehicles** (`LEAVE_V`, systems/transport.ts): riding a vehicle that is broken or out of fuel with none carried,
  `travel` leaves it where it stands and walks on (`ride.leave`); never a mount.
- **Fuel for sale** (`FUEL_V`, `fuelFor` in systems/transport.ts): a town that sells a vehicle that burns fuel sells its fuel
  at the stable (a `buyHooks` entry), the first kind with the first tag the vehicle feeds on, never magic or a lamp; riding
  one at half fuel or less with nothing to feed it, a `nextHooks` entry offers to buy it. A new fuelled vehicle needs a
  fuel kind among its `feeds`.
- **Where you fell** (`FELL_V`, engine/life.ts; `nearFell` in engine/next.ts): a death notes the room (`player.fell`), and
  for `FELL_TURNS` no place within `FELL_NEAR` rooms of it is offered as a way (`offerToward`).

## How the world works (generator v48: the nearest job about to run out)

- **Version gate**: `NEAREST_V` (systems/quests.ts); games at v48 or later. No pack of its own.
- **Nearest first** (`questAim`): of the jobs warned as about to run out, the way shown and tapped is to the nearest, the
  one the warning names (`warning` breaks a tie by the soonest to run out, as `questAim` does).

## How the world works (generator v48: a job taken on is a trade-off)

- **Version gate**: `SWAP_V` (systems/quests.ts); games at v48 or later. Packs: phrases (packs/text/swap-v48.json), the
  `abandon` verb and its paraphrases, and the `fail-need` deed (packs/deeds/v48-fail.json).
- **Past a full hand** (`BUSY`), accepting says whose job would wait (the one that runs out last, `job.waits`); a full hand
  with a job too far off for its way to be shown, or whose walk was given up (`outOfReach`), offers `abandon <who>`, and
  giving it up offers `accept` for the one asking here.
- **Let down** (`letDown`): a job given up, run out or gone lowers its asker's opinion by `LET_DOWN` and writes the
  `fail-need` deed at their home. It doesn't spread, so it is news only in their region and no song or renown counts it;
  keep it that way (a failure must never be sung).

## How the world works (generator v48: a journey to an aim goes on)

- **Version gate**: `AIM_V` (engine/next.ts); games at v48 or later. The pack is one phrase (packs/text/aims-v48.json).
- **Going on** (`journeyOn`): a journey to a place a `walkHooks` entry names (a job, a teacher, a hand-in), stopped within
  `ON_TURNS` for something on the way, is offered again before `nextHooks`, a sight or a day's work. A journey to a sight
  is not: offering every stopped journey again made tap-only runs pace and nag.
- **Warned ways** (`SIGNED_V`, `wander`): when every open way is one the game warned of (a sign, a hazard, `unsafe`), the
  stroll offers `rest` (badly hurt) or `wait`, else the step with `next.warned.go`; below ground, badly hurt, the way past
  a warning isn't taken (packs/text/warned-v48.json).
- **Rounds broken** (`TIGHT_V`, `intoRound` in engine/next.ts): `TIGHT_STEPS` steps among three rooms or fewer, or a
  full trail among `WIDE_ROOMS` rooms with no new room for `WIDE_TURNS` turns, is kept as `player.round`; for `TIGHT_TURNS`
  no step from one of its rooms into another is offered by anyone (`dropFailed`, `acceptable`), and the stroll leaves it.
  Routes (`routeStep`, `DETOUR_V`) go round a next room a `deadlyHooks` entry calls deadly, so lines don't point into a
  room whose step every line then drops. Tap-only tests should check each seed on its own, not a sum.

## How the world works (generator v48: something looked into is a situation)

- **Version gate**: `INQUIRY_V` (systems/quests.ts); games at v48 or later. Packs: phrases (packs/text/inquiry-v48.json),
  the `investigate` verb and its paraphrases, and four deed forms (packs/deeds/v48-inquiry.json).
- **Ways in** (`inquiryOf`, pure on the `situation` stream keyed by the job's id; `inquiryTick`): coming to the place of an
  investigate job shows a scene and the ways in as taps (the first one drawn): `wait` keeps watch from cover (`watched`,
  liked more), `investigate` goes closer (`closer`, what is found is paid `INQUIRY_PAY` more, or `seen` by a draw halved
  while sneaking, liked less), and leaving first is a glimpse (`glimpse`, the old way). `q.how` records it; `complete`
  reads `LOOKS` beside `HOWS` (form, liking, pay) and thanks by `inquiry.thanks.<how>`. A new need to look into gets its
  `inquiry.scene.<need>` and `inquiry.truth.<need>` phrases.

## How the world works (generator v48: mounting names where to go)

- **Version gate**: `RIDE_TAP_V` (systems/transport.ts); games at v48 or later. The pack is one phrase (`ride.where`).
- **No bare travel** (`rideTo`): mounting says what the mount can do and names one place to travel to, the way a `walkHooks`
  entry shows first, else the nearest of `destinations`, with `travel to` it as the tap. A line that says "type <verb> ..."
  becomes a tap on its first words (engine/next.ts), so never word a tip "type travel to and the place".

## How the world works (generator v48: what you carry meets a need)

- **Version gate**: `GIVE_V` (systems/quests.ts); games at v48. The pack is phrases (packs/text/give-v48.json).
- Something carried that would meet a need just stated (`wouldDo`) makes `accept` the tap, and accepting offers the
  hand-over at once; a carried cure for an ill asker is in hand (`inHand`); a cure job not in hand shows the way to the
  nearest shop seen selling one (`cureShop`, from `cureShops`) and there offers to buy it (`cureHere`).

## How the world works (generator v48: someone out until later is not walked back to)

- **Version gate**: `DUE_V` (systems/quests.ts); games at v48. The pack is one phrase (packs/text/due-v48.json).
- A job ready to hand in to someone out now (`backAt`: the next phase they are home or at work) shows no way to their
  door until then, unless it is about to run out; at the door `job.out` says once a visit when they will be back.
## How the world works (generator v48: steps of other kinds out of town)

- **Version gate**: `AGENDA_V` (engine/next.ts); games at v48 or later, in the middle game. The pack is phrases
  (packs/text/menu-v48.json).
- **Choices out of town** (`choices`, `stakeOf`): beside the game's own offer (never a system's line), up to `CHOICES` steps
  of other kinds, earn hooks among them, each with a few words on what it is for (`menu.<verb>`, `menu.at.<aim kind>`). Out
  of town the search runs `untouched` (the player's notes are put back), so the first tap and every later offer stay as
  they were: tap-only runs go the same way. A new verb a menu could offer should get a `menu.<verb>` phrase.
- **Aside hooks** (`asideHooks`): steps offered only among the other ways on, never as the turn's offer (a book of power
  to `learn from`, `BOOK_V` in systems/powers.ts). Use one for something worth knowing about that a player who only taps
  shouldn't be steered into: any new first tap shifts every tap-only test run.

## How the world works (generator v48: small slips)

- **Version gates**: `KIN_V` (systems/household.ts), `WORD_V` (systems/quests.ts); games at v48. The pack is one phrase
  (`greet.kin`, packs/text/kin-v48.json).
- Kin found again at the old home greet the player as family (a `greetHooks` entry, first, read through `pastOf`, so it
  stays in the secret layer). A cull is named by the creature drawn (`jobWord`) wherever a job's word is said.

## How the world works (generator v48: words said once)

- **Version gates**: `PLAIN_V` (engine/world.ts, places drawn at v48 or later), `KIT_NAME_V` (systems/survival.ts) and
  `BROKE_V` (systems/combat.ts), games at v48. No pack of its own.
- An adjective with a hyphened part that is a word of the kind's name is left out, as `NAME_V` does for a whole word. An
  offer that names a thing beside its state ("is empty") names it without the state's word (`unstated`). Breaking off a
  fight is said only for a creature that fights back (not wary or tame).

## How the world works (generator v48: jobs below and in the dark)

- **Version gates**: `HELD_V`, `LAMP_V` (systems/quests.ts) and `HELD_KEY_V` (systems/dungeons.ts); games at v48. The
  pack is one phrase (`job.light.buy`, packs/text/dark-job-v48.json).
- A job whose thing is in hand (or whose lair is cleared) is no reason to go along a level or on past a door: it leads up
  and home. A trouble down in the dark with no light of your own offers a light a keeper here sells (`lightSold`), and
  otherwise the warning comes at most once every `DARK_SAY` turns.

## How the world works (generator v48: a way past what fights, below)

- **Version gate**: `PAST_V` (systems/quests.ts); games at v48. The pack is one phrase (`job.past`, packs/text/past-v48.json).
- On a job's level, when the only way to it goes past something that would fight, the step on is offered and said
  (`job.past`) while the room it leads into isn't `unsafe`; only then is the job parked.

## How the world works (generator v49: terms carried are a situation)

- **Version gate**: `TERMS_V` (systems/quests.ts); games at v49. Packs: phrases (packs/text/terms-v49.json), the `sweeten`
  verb and its paraphrases, and two deed forms (packs/deeds/v49-terms.json).
- At the door of the one terms were carried to (`termsLines`, shown on coming): talk them round (the chance in words) or
  `sweeten deal` (a price drawn on the job's `situation` stream, `sweetenerOf`, paid to `sink:sweetener`), offered again
  when talking fails that day. `q.how` is `talked` or `sweetened`; `complete` reads `TERMS` (form, liking).
## How the world works (generator v49: hirers who would hire)

- **Version gate**: `HIRED_V` (systems/society.ts); games at v49. No pack of its own.
- `hireWay` names only someone `wouldHire` says would take the player on now (the same test as the offer to work here:
  at work, opinion above -25, not too tired for the job). A new reason someone won't give work should go in `wouldHire`.

## How the world works (generator v49: on past a warning, not back)

- **Version gate**: `ONWARD_V` (engine/next.ts); games at v49. No pack of its own.
- When every open way is one the game warned of and the stroll must take one (`next.warned.go`), it takes the way toward
  the way up below ground (`upStep`), else one that isn't back into the room just left or into a round, so it agrees
  with the line that leads out.

## How the world works (generator v49: a pacing director)

- **Version gate**: `DIRECT_V` (engine/next.ts), `DRIFT_V` (systems/destiny.ts); games at v49. No pack of its own.
- **The director** (`aimHooks`, `direct` in engine/next.ts; `driftOffer` in systems/destiny.ts): after `DRIFT_TURNS` with
  no destiny step, the destiny's offer is the turn's one tap, over walks elsewhere only, never over something to do here.
  It presses `PRESS_MAX` times a drift at most. The model is RimWorld's storyteller (Joseph): the director chooses what
  happens when, from what the generators already make. Further steps are planned on #319; measure each with 1,000-turn
  playtests of every destiny, by the longest stretch with no step.
- **Beats that act** (`PIECE_V`, `pieceFor`, `beatPiece`, packs/text/beats-v49.json): on a beat's turn, and in a drift
  whose destiny offers nothing, power and renown are offered one set piece the world already has: a world event's role
  here (`roleHere`), else with no job open someone near with work, pointed to as `player.aim` (the beat writes it in the
  tick; offers only read). A piece only delayed skill and wealth in playtests, so they get none. A new kind of set piece
  goes in `pieceFor`, open to anyone, never made for the chooser. Hook offers never step a way that refused (`SHUT_ALL_V`).
## How the world works (generator v49: a tired mount is led)

- **Mounts** (`MOUNT_PACE_V`, systems/transport.ts): ridden a step at a time, a mount tires by every eight rooms
  (`tally.rideSteps`); too tired to carry you, `travel` leads it on foot (`ride.lead`). Feeding is never offered, since it
  eats the player's food.
- **Ways round** (`AROUND_V`, systems/transport.ts): never round a creature in the journey's own goal room or by a first
  step into its room; no step into one that would likely win; no "long way" for a walk that came back to where it began.
- **Only real decisions** (`REAL_V`, `worthStop` in systems/transport.ts; Joseph): a journey stops for a find only when the
  player lacks it or it is worth `REAL_WORTH`, never for a sight; no bearings line; with no way round something that would
  likely win, it offers to turn back (`walk.back`) and sets the trip aside (`failed`).
- **One rating a turn** (`SIZE_NOW_V`, `resizeHooks` in engine/next.ts; combat.ts registers one): a size-up said earlier in
  the turn is said again as it stands at the turn's end. A hook must only read.

## How the world works (generator v49: a job's thing kept, and the way up with it)

- **Version gates**: `KEPT_V`, `UP_HOME_V` (systems/quests.ts) and `SPARE_V` (systems/town.ts); games at v49. The pack is
  one phrase (`job.up`, packs/text/up-home-v49.json).
- A job's own thing (a smuggled parcel, a letter) is never another job's hand-over (`inHand` skips `promisedElse`), and the
  sell offer skips anything `spare` says a job waits for. A new offer that gives or sells something carried must ask `spare`.
- Below ground with a job only left to hand over or tell at home (`backHome`), the way up (`backWay`) is the first next
  step, before any stroll that would name the trouble below.

## How the world works (generator v49: jobs that fit the time)

- **Version gate**: `FIT_JOB_V` (systems/quests.ts); games at v49. The pack is two phrases (packs/text/fit-job-v49.json).
- Someone asking for help says how long the job has left (`job.time`). A job that would run out before its place could be
  reached and its asker come back to (`jobFits`: rooms there and back at `ROOM_MINUTES` each) says so (`job.late`) and
  offers no `accept` tap, so a player who only taps passes it by; typed, it is still taken on.

## How the world works (generator v50: journeys that don't double back)

- **No doubling back** (`BACKSTEP_V`, systems/transport.ts): a journey never steps straight back into the room it just
  left (`trail`); with no other way it stops (`walk.stop.lost`), and one that ends where it began is set aside (`failed`).
- **Purchases change play** (`RIDE_NOW_V`, `FIRST_TAP_V`): riding what was just bought is the turn's tap
  (`player.tapFirst`, moved last by `offerNext`); a land mount or vehicle of yours here is offered before a journey of
  `RIDE_FAR` or more; the first ride on it says what it saved (`ride.saved`).
- **A sickness passes, and says when** (#306: `SICK_PASS_V`, `SICK_TELL` in systems/earn.ts): once a day, rest offered.
  Waking is never somewhere with no way on (`WAKE_OUT_V` in engine/life.ts).
- **The health line as the turn ends** (#160: `HEALTH_NOW_V` in engine/game.ts), so the mend offer agrees with it.
- **The way back to your grave** (#151: `GRAVE_WAY_V`, `GRAVE_NEAR` in systems/survival.ts), while it holds anything.
- **No sight in a hazard** (#311: `HOT_SIGHT_V` in engine/next.ts, `HOT_END_V` in transport.ts): never offered, and a
  journey to one stops short on safe ground (`walk.stop.hazard`).
- **A torch and the dark** (#350: `STAY_LIT_V` in engine/next.ts, `TORCH_FIRE_V` in town.ts, `ONLY_LIGHT_V` in quests.ts):
  a lightable light is lit first in the dark; a lone town square at night with no light waits out the night.
- **No stop for what you carry** (`HAVE_V`, `worthStop`): no find of a kind carried, no second light, no weapon no better.
  A surface hazard's way out keeps to the surface when it can (`LEVEL_OUT_V`).
- **A journey's passing line** (`LOG_V`, `LOG_MAX`): towns gone through and sights by the way, in one `walk.passed` line.
- **A house to sleep and mend in** (`HOUSE_V` in systems/homes.ts, `HOUSE_REST_V` in survival.ts, `houseHooks`): a night
  there heals you whole; tired within `WALK_REACH_HOUSE` or badly hurt within `MEND_TOWN`, `travel to my house` is offered.
- **A full hand** (`FULL_HAND_V`): with `BUSY` jobs open, a journey doesn't stop for people in trouble; an asker met then is
  one to leave first, and giving up a job is said but never tapped, nor for one taken under `SWAP_WAIT` turns ago (`LEAVE_IT_V`).

## How the world works (generator v50: the director and a job take no turns)

- **Version gates**: `TURNS_V` (engine/next.ts), `HOLD_AIM_V` (systems/destiny.ts); games at v50. No pack of its own.
- Two commands taken in turn between two rooms are set aside after `LOOP_STEPS_50` steps (four), not six. The drift offer
  holds one place (`pressed.to`) until the player stands in it, spending its presses while another place is offered, and
  stands down at night and while a job is within a day of running out (`jobDue`).

## How the world works (generator v50: the answer to a told move)

- **Version gate**: `ANSWER_V` (engine/next.ts); games at v50. No pack of its own.
- With a foe at you, `dodge` and `brace` fit a fight as `attack` and `flee` do (`fitsFoe`), so the fight's own answer to a
  told move is offered. A new move that answers a creature belongs in `fitsFoe` too.

## How the world works (generator v50: a household you stay near)

- **Version gates**: `FAMILY_V` (systems/destiny.ts), `ANCHOR_V` (systems/quests.ts), `ARRIVED_V` (engine/next.ts); games
  at v50. The pack is phrases (packs/text/family-v50.json).
- **Kept near home** (`anchorHooks`, `anchorOf`, `farFromAnchor` in systems/quests.ts): a married player whose aim is
  lineage keeps their jobs within `HOME_REACH` rooms of home: a job further off says so (`job.home.far`) with no tap,
  `needNear` points only to jobs near it, a journey doesn't stop for a far job's asker. A hook must only read.
- **A family aim** (`familyPiece`): the director's piece for lineage is the way home from more than `HOME_NEAR` rooms
  off, else a role in a world event or a neighbour with work. Keeping sights and towns near home too (a leash on filler
  ways) was tried and dropped: the player strolled round home instead (round 29 follow-up, 1,000-turn runs).
- **Journeys done** (`journeyOn`): a journey whose place is in the trail since it began is over.

## How the world works (generator v50: counting toward a mount)

- **Version gate**: `COUNT_V` (systems/destiny.ts); games at v50. The pack is two phrases (packs/text/count-v50.json).
- After the house, `mountCount` (in `nextAsk`) and the wealth offer say how far the purse is from a mount and `RICH_38`
  besides; the price is `stableOf`: the cheapest mount in a town seen (`stableTown`, read from the town's genre as
  `forSale` does), noted by the tick (`noteStable`) so it holds still. With enough, `towardStable` is the offer.

## How the world works (generator v50: an empty camp is a choice)

- **Version gate**: `EMPTY_V` (systems/quests.ts); games at v50. The pack is phrases (packs/text/empty-v50.json).
- A captive found with the captors out no longer comes away at once (`emptyLines`): `free <who>` goes now, and with
  captors who keep records `rifle camp` goes through their things first, taking `SEARCH_MIN` world minutes; when the
  captors would be back by then (`backSoon`, read from where the world puts them ahead, never changed), the search is cut
  short and the captive is got away empty-handed (`empty.cut`).

## How the world works (generator v50: the right thing for a need, and the need just stated)

- **Version gate**: `MATCH_V` (systems/quests.ts); games at v50. The pack is two phrases (packs/text/match-v50.json).
- `meets(c, o, N)` is the one test of what does for a fetch or a repair: every tag the need wants, never coin, never a
  tool kept for use, and for a repair nothing to eat or drink. `wouldDo`, `inHand` and `give` all read it; a thing with
  the tags that still won't do is handed back (`match.no`).
- Talking keeps the need stated (`player.stated`: actor, need, epoch, turn); within `STATED_TURNS`, `accept` takes only that
  need, and says things have moved on (`match.past`) when another now comes first.

## How the world works (generator v50: jobs with time to spare)

- **Version gate**: `TIGHT_JOB_V` (systems/quests.ts); games at v50. The pack is one phrase (packs/text/tight-v50.json).
- `jobFits` asks for the way there and back `TIME_SLACK` times over, plus the trips of open jobs that run out sooner (not
  ones only left to hand in). A job with time for the way but none to spare says so (`job.tight`) with no `accept` tap.

## How the world works (generator v50: a cure job you can follow)

- **Version gate**: `CURE_TOWN_V` (systems/quests.ts); games at v50. The pack is one phrase (packs/text/cure-town-v50.json).
- A cure job with no cure carried and no shop seen selling one leads to the nearest town known within `CURE_TOWN_REACH`
  whose keepers sell a cure for the sickness (`cureTown`, read only from the town's own region). When none is carried,
  seen or known nearby, asking says so (`job.nocure`) and offers no `accept` tap.

## How the world works (generator v50: giving up is never the tap)

- **Version gate**: `OWN_V` (systems/quests.ts); games at v50. No pack of its own.
- At a full hand on a journey, keeping on is the only tap; giving one up stays in the words (toward #308). A job's word after a
  name drops its article (`ownWord`: "Naidai's parcel to smuggle").

## How the world works (generator v50: ways in that are warned of)

- **Version gates**: `HOT_WAY_V` (systems/quests.ts), `RINGED_V` (engine/next.ts); games at v50. The pack is two phrases
  (packs/text/ringed-v50.json).
- A trouble below whose way down lies in a hazard is parked (`below:<region>`) and said (`job.way.hot`), never walked into
  and led out of again. Below ground with every way warned of, the way up is said as a way out (`next.warned.up`, never
  "if you go on") and the trouble below that region is parked (`parkBelow`).

## How the world works (generator v50: small slips in jobs)

- **Version gate**: `SLIPS50_V` (systems/quests.ts); games at v50. The pack is one phrase (packs/text/handback-v50.json).
- A watch's warning names the house; the number of jobs said is every job held (`held`); a parcel or letter carried for a
  job that ends unfinished (given up or run out) goes back (`handBack`, moved to `delivered`) and is said so.

## How the world works (generator v50: the way to a key)

- **Version gates**: `KEY_WAY_V` (systems/dungeons.ts), `DOOR_WAY_V` (systems/quests.ts); games at v50. The pack is three
  phrases (packs/text/keyway-v50.json).
- The way to a locked door's key, and to the door, is the first step along the level's own links on the near side
  (`stepAlong`), never the world way-finder. While the door is locked and no key is carried, a job's way along the level
  is said but not stepped toward (`lockedAway`), so the door's offer leads. A key past a room you would likely lose in sets
  the jobs below aside (`keyGuard`), says why once (`door.guarded`), then offers only a safe way out (`safeOut`).

## How the world works (generator v50: taps that are taken)

- **Version gates**: `EXACT_V` (engine/game.ts), `KNOWN_V` (engine/next.ts), `FOUND_V` (systems/transport.ts); games at v50.
- Of several things alike, the one whose whole name is the words is the one meant (`resolve`). An offer that names a
  thing must name it so `resolve` finds that one (the sell offer checks).
- A `travel to` that `walkTarget` (or what is ridden) wouldn't find halts, so it is never offered. The other ways on
  are looked for `untouched`, which can teach a place and then put it back, so a journey among them is checked again
  afterwards.

## How the world works (generator v51: the tap curator)

- **Design**: docs/tap-curator.md (Joseph, Dec 24: one holistic change to tap-through play; the world and typed play stay
  as they are). Gates: `CURATE_V` (engine/curator.ts), `CIRCUIT_V` (systems/circuit.ts), `ACTS_V` (systems/acts.ts).
- **Curated turns** (`curate`, called from `offerNext` with how the turn's offer was made): all taps on one suggestion
  line (tips keep their own), ranked by `stake`; filler the turn picked itself gives way to something with stakes
  (never a danger's offer, a system's answer to what was just done, a tip, or a kept offer); at least two taps, the
  second a real alternative (`poolHooks`, `curationPool`, read inside `untouched`), else a command it teaches (`TEACH`:
  map, status, quests, the hour..., less often once used). A new verb worth offering as a second option needs a `stake`
  rank and a `menu.<verb>` phrase.
- **The home circuit** (`player.circuit`, drawn once in the circuit tick on the first acting turn; it pins the regions it
  reads, as any directions do): towns joined by road within `CIRCUIT_REACH`, a cast of townsfolk, a rival among them.
  `towardHooks` lead to cast work and the towns in turn before old sights; `insideHooks` keep filler sights within
  `SIGHT_RIM` of it unless it is `quiet`; the circuit is the job anchor (`anchorHooks`) except for an expedition now and
  then; `placeHooks` let `travel to` reach its towns. The rival is never a foe (Nemesis rules).
- **Acts** (`ACTS`, `player.acts`): three or four per destiny, framing the steps with goals that count, set pieces,
  setbacks in the rival's name and costly choices (`costlyOffer`). `canvass` adds a point to a stand (kept in the stand
  prop, so `rulerAt` stays pure). Nights at home are counted (`household.nights`). A fulfilled destiny ends on a choice of
  the next road: from v51 `destiny <name>` is offered as a tap there, and only there.
- **Measure** with `npm run playtest -- --turns 300 --only <two destinies>` and count single-tap turns, real choices and
  moving turns (round 30: 70%, 12%, 50%).

## How the world works (generator v51: tap play, phase 2)

- **Lessons always** (`ALWAYS_V` in engine/curator.ts): with no other viable second option, the second tap is a lesson in a
  command (`TEACH`), fit to the moment, unused commands first. Never fill it with another step.
- **Press on** (systems/onward.ts, verb `onward`): a lone step offered outside a danger, a fight, a tip or a choice at a
  creature becomes `press on` (`pressOn`, after the lines are mended). It takes the step a turn would offer (`nextStep`,
  worked out `untouched` and without the curator: `probing`), up to `ONWARD_STEPS`, stopping for anything said on the way,
  a foe, a room already passed or an offer that isn't a step. It plans nothing of its own.
- **Scenes** (systems/scenes.ts, verb `choose`): a scene is a setup from the world's own parts and two or three `choose`
  taps whose outcomes change something (`like`, a night counted, a want's step, an aim, a deed). Shown by `present` where the
  player stands; one of each kind a day or a town gap. A new scene must have answers with different outcomes, never only words.
- **The rival acts** (`rivalPlan`, pure by seed and day): about one day in two the rival takes on one of the cast's needs,
  read through `takenHooks`/`takenWords` (systems/quests.ts), so it isn't offered and its asker says so. The rival is never a
  foe and nothing here touches a creature (Nemesis rules).

## How the world works (generator v51: tap play, phase 3)

- **Journeys** (`TRIP_V` in systems/transport.ts): a tapped trip stops at most once (`journey.stopped`), for an encounter
  drawn from the way (`encounter`: a beast beside the way, never toward the goal, or a traveller from `c.travellers`); the
  answer resumes the journey through `resumeTravel`; scenes register `encounterHooks` in systems/transport.ts, which never imports scenes (that would load the circuit before destiny and change every hook order). Three arrivals at one place in `ARRIVE_SPAN` turns
  set the trip aside for `ARRIVE_REST`. Nothing about the creature changes (Nemesis rules).
- **Delves** (`DELVE_V` in systems/onward.ts): below ground `press on` goes along the level to the nearest room with
  something (`delvePath`), never back into one in `player.delved`. A lone step below is always press on (`DELVE_STEP_V`).
  In a town a step toward someone is `call on <name>` (`MEET_V`, verb `meet`). Press on keeps the step and place it was
  offered with (`player.onward`); work it out again and it differs.
- **Decks** (systems/decks.ts, phrases in packs/text/decks-v51.json, written by a generator kept with the task notes):
  every destiny needs a `piece`, `setback`, `costly`, two `beat`s and a `rival` deck, and every answer an effect
  (`tests/curator51-phase3.test.ts` checks). An answer's aftermath is `deck.<deck>.after.<word>`, shown at the next visit.
  Acts' own set piece and setback text give way to the scene (`pieceHooks` in systems/acts.ts).
- **The cast's wants** (systems/cast.ts): `wantProgress` is days plus helps (two a day at most); a want is `STAGES + 1` of
  it, then the next want of the next kind. Door scenes are `want:<id>:<round>:<stage>`. A town's arrival counts as waiting
  when news, an aftermath, word carried, a door want or a beat is there (`waitingHooks`).
- **The rival** acts by destiny in a deck of its own and through `sellFactorHooks` (systems/town.ts): a sale fetches less
  the day the rival undercuts. The rival is still never a foe and nothing here touches a creature.
- **Measure** with `npm run tapstats -- --turns 300 --only <destinies> --bot <n>` (moving share, turns per scene, scenes
  alike, aftermaths, arrivals waiting, cast news, rival acts).
- **People come to you** (phase 3b, `VISIT_V` in systems/scenes.ts): a `wait` in a town of the home country starts a visit
  from the tick (a plain wait describes no room, so `present` never sees it): `visitorFor` picks someone a job is done for
  (`visit.collect`, `handInAway` in systems/quests.ts hands it over there), the one courted (`visit.court`, lineage, a day of
  courting), else the nearest of the cast (a want's stage, a beat, a `visit.*` deck). Each of the cast comes again after `VISIT_AGAIN` turns (the collector and the courted once a day), `VISITS` a stay; a
  visitor's wait ranks below a day's work (`stake`: `about: 'visit'`; from check 51d above it, see below).
  The visitor's wait goes before a walk nothing presses (`beforeWalk`, a ready hook that only reads), and the curator's
  second tap beside something to do here is another thing to do here first (`HERE_V`).
- **Job sites** (`SITE_V`, `site.any`): at the place of an open job above ground, with nothing hostile here, a scene of its
  own by `SITE_TYPES` (not rescue, investigate, negotiate or guard, which have situations of their own).

## How the world works (generator v51: the slips of check 51d)

- **Gates**: `CULL_V`, `DEEP_V`, `FOUND_HOME_V` (systems/quests.ts), `MET_V` (engine/next.ts), `ONCE_TOWN_V` (systems/scenes.ts),
  `HOME_FIRST_V` (systems/acts.ts), `DISTINCT_V` (systems/cast.ts); games at v51. The pack is packs/text/finish-v51.json.
- **Culls** keep `lair` and `kills` on the record; `questKill(c, lair, k)` counts any of the kind killed within `CULL_NEAR`
  rooms of the job's place, up to `CULL_MAX`, and says how many are left. Pass the creature from every kill site.
- **Visitors** (`visitorFor`): only the town's own cast (`castTown`), `VISITS_51D` a stay, each again after `VISIT_AGAIN_51D`
  turns; from elsewhere only someone collecting a job or the one courted. A visit or beat deck plays once a town
  (`playedOut`, `townUsed`), or once in all when the deck is `once`. Want kinds go round a town's cast (`wantKind`).
- **Home**: words name the spouse's town (`spouseTownName`); `homeTonight` is a ready hook at v51 (first of an evening).
- **Stays**: a visitor's wait ranks 71 (above a pressed trip, `stake` in engine/curator.ts) and comes before any walk away
  (`beforeWalk`); a job to collect and the one courted don't count toward a stay's two. Beats at the square come every
  `BEAT_GAP` turns. Home a while ago (`homeSeen`, `HOME_AGAIN`), the director doesn't pull home again by day (`BACK_HOME_V`).
- **Doors**: with the key in hand, a way to the door past something you would likely lose to parks the jobs below
  (`DOOR_GUARD_V` in systems/dungeons.ts), as a guarded key does.

## How the world works (generator v51: visitors who travel, and typed play that meets the same)

- **Visitors travel** (Joseph, Dec 25; `TRAVEL_VISIT_V`, `comingTick` in systems/scenes.ts): a wait in a town of the home
  country asks someone (`visitorFor`, three a stay, `VISITS_51D`); they set out from where they live, take `ROOM_MINUTES` a
  room (nobody further than `VISIT_FAR_MIN` is asked), find the player if they are still in the town, stay `STAY_MIN` at
  most and walk home after the scene. Where they are is world props, so every player and shard sees the same: `away` on the
  person ({from, back}) keeps them out of their own room (`actorIn` in engine/game.ts, `GUEST_V`; `awayNow`), and `guest`
  on a room ({id, from, until}) says they are with the player there (`guestHere`). A guest is never taken for the room's
  own person (its shop or house stays its keeper's). A wait counts `WAIT_MIN` minutes toward their walk, so a world whose
  clock stands still between commands still sees them come. Never play a visit with someone who isn't there. A scene let
  pass with a wait keeps nobody away (`PASSED_V`); someone on their way is never walked to at home (`acceptable` reads
  `awayNow` for a `person:actor@` offer, and their house says they have gone out to find you); beside a visitor's wait, a
  walk away is no second tap (`STAY_TAP_V` in engine/curator.ts).
- **Check 51e** (generator v51): after `dodge` or `brace` the fight's answer is a blow (`STRIKE_BACK_V` in
  systems/combat.ts); a warning a system gives is never hushed as said lately (`warnings` in engine/game.ts, `WARN_V`):
  a system that warns adds its line there; `press on` stops short of a room with a set trap (`SIGN_STOP_V` in
  systems/onward.ts), so the room says the sign; help with a cast member's want is told as that work
  (`deck.beat.any.want.a.help.<kind>.<stage>`).
- **Typed play** (`PARITY_V`, `lastVerb` and `waited` in engine/next.ts): the game can't tell a tap from typing, so a
  rule that reads what was just done must read the verb, never the tapped words (`recent` holds the words as typed: "z"
  is a wait). A scene's answer that is a real command counts however it is worded (`sameAct`).

## How the world works (generator v51: the storyteller, opt-in)

- **Opt-in** (Joseph, Dec 26): `storyteller on|off` (systems/story.ts, verb `storyteller`, timeless); off until typed, and
  off, play is as it was (every change checks `storyOn`; tests/story51.test.ts proves a run turn for turn). A/B runs:
  `npm run story -- --turns 1000` (scripts/story.ts) plays each destiny both ways on the same seeds; `playtest` takes
  `--story on|off|ab`.
- **The chooser** (engine/story.ts): one tension number on the player (`player.story`), eased each turn, raised by hurt, a
  fight, a flight, a job due, beats; lowered by sleep, rest and release beats. Phases quiet, build, peak, release.
  Systems ask `lets(c, cls, kind, aim)` before beginning a beat of their own and call `noteBeat` when one begins: scenes
  (`gate` in systems/scenes.ts), visitors (`visitLet`), trip stops (systems/transport.ts), an act's setback
  (systems/acts.ts). A beat that serves the aim (`aim`) is never held back for long; filler is spaced. A new kind of beat
  a system begins by itself should ask `lets` and note itself.
- **The hard rule**: it only orders what normal play brings. It never writes to the world, never changes odds, strength,
  prices, pay or a clock; `lets` and `noteBeat` touch only the player (tested).
- **Beats** (Part 3): with it on, a scene's answers come in an order drawn per scene (`drawn`), an answer that takes turns
  costs fatigue (`HELP_TIRE`), and easy prey stops a trip only when the kill is worth something (`worthHunting`).
- **The climb** (Part 4): an act's setback comes `RISE_TURNS` in when a build beat is let; a finished act queues its
  climax scene (`climax:<d>:<act>`, decks `climax.<d>`, phrases `act.<d>.<act>.climax` in packs/text/story-v51.json). A new
  act needs a climax phrase.
- **Movers** (Part 5): stalled `STALL` turns, the drift offer presses from then (`MOVER_PRESS` times), with a destiny's own
  step that spends allowed, and falls back on `mover` (the ways to earn, then the way to work taken on); `direct` may then
  take over filler (stake under 60). Steps still come only as the game's own pace allows.
- **Tuning** (round 2): tension eases slowly while it builds (`EASE`) and fast once a peak is past (`EASE_AFTER`); a peak beat
  waits `HIGH_GAP` after the last that built; no one kind of breather is more than `RELEASE_SHARE` of the last beats
  (`AIM_SHARE` for one that serves the aim). A scene or visitor whose answers bring the aim's next step nearer
  (`servesAim` in systems/scenes.ts: a deed for renown or power, coin for wealth, practice for skill...) is an aim beat; a
  sure hunt by the way comes after `FIGHT_GAP` turns with no fight (`fightDue`, a choice), and for wealth one whose yield
  sells serves the aim (`aimNow`, set by destiny.ts). An act has its climax only after `CLIMB_RISES` rising beats in it.
  `npm run story` reports `aimStall` (the road's steps count once the destiny is reached) beside `longestStall`.

## How the world works (generator v51: the slips of check 51f)

- **Gates** (games at v51): `SHOWN_V`, `FAR_WAIT_V` (systems/scenes.ts), `DARK_STOP_V` (systems/transport.ts), `SLEPT_V`
  (systems/acts.ts), `LESSON_V` (engine/curator.ts), `FLED_NEAR_V`, `TRACK_V`, `BOTH_BELOW_V` (systems/quests.ts),
  `PLACE_NEWS_V` (systems/core.ts), `WARES_REST_V` (systems/town.ts). The pack is packs/text/check51f-v51.json.
- **A shown answer is answered**: a scene shown last turn here is answered even if it lapsed since (`shownLast`); a trip's
  stop is answered in the dark, and no beast is offered as a stop in the dark. A night at home counts only after a sleep
  that was slept (`body.slept`), and home at night is offered only when tired enough to sleep.
- **Lessons** never teach a command used or taught in the last `LESSON_REST` turns. **A flight parks** a job's place only
  when it was fled from within `FLED_NEAR` rooms of it; the home circuit doesn't pull a player someone walks with.
- **Waiting**: someone on a long way to the player is waited for and said to be how far off (`visit.coming.far`).
- **A cull's empty lair**: one of its kind near enough to count is followed by its tracks (`cull.tracks`) before the
  lair is waited at once. **Asked about a place**: offered after a talk only where it is news (`player.askedPlace`), and a
  keeper's wares only once in `WARES_REST` turns (`waresLately`; `player.waresAt`).
- **Two jobs on one stair**: the way up and home with a job in hand waits while another job lies below in this region
  (unless the one in hand runs out within a day).
- **Calling on** someone is offered only for someone who lives in this town (`callable`, `CALL_FOUND_V` in engine/curator.ts);
  renown offers only a need that could be taken on now (`takeableNeed`, `OPEN_NEED_V`); a scene begun with the one courted
  is played out before courting comes first, and the next beat a scene shows is answered next turn (`pending.shown`).
  `shownLast` returns a pending scene only while what it shows is still there (a trip's stop, an unfinished deck).
- **The scene shown last is answered**: `choose` reads `shownLast` before `sceneHere`, so a visitor who came over while a
  door scene stood in the room gets their own answer. A rival's deck offers `boast` only while one could be told today.
- **Waited for** (`stayHooks` in engine/next.ts, `STAY_HOOK_V`): while a system says the player is waited for where they
  are (scenes.ts: someone on their way to the meet town), no journey that isn't kept is acceptable. A hook must only read.
- **Tips that name no command**: a bounty's tip says to come back, not "type collect bounty" (a "type X" tip becomes a tap,
  so never word a tip for a step that isn't open yet that way).

## How the world works (generator v51: loops the loop breaker let run)

- **Gates** (games at v51): `ON_TRACK_V`, `NEAR_FITS_V`, `NEED_TALK_V`, `REALM_JOB_V` (systems/quests.ts), `ROUND_KEPT_V`
  (engine/next.ts), `CALLED_V` (systems/circuit.ts), `NEAREST_QUARRY_V` (systems/earn.ts), `STOP_SAID_V`
  (systems/transport.ts), `HOME_NEXT_V`, `CHOOSING_SAID_V` (systems/destiny.ts). The pack is packs/text/loops-v51.json.
- On a cull's tracks (`onTracks`), nothing offers the way back to its lair. `way()` searches round a room left out as
  unsafe and gives no way to a place that is itself left out. `needNear` and `takeableNeed` skip a need the rival took or
  one with no time (`jobFits`). `jobPlaces` (quests.ts) is the one list of places of work a walk can go to.
- Seeking power with a rank held in a realm (`realmFor`), `farFromAnchor` gives the realm: work outside it is said, not tapped.
- A night walk from a lit town to a sight was set aside as a halt and dropped: it cost the server's adventurer deaths in
  the balance check. Measure any change to what is offered at night with `npx vitest run tests/balance.test.ts -t climbs`.
- Run-based tests play in the test file's import order, which can differ from `npm run playtest`'s: find seeds for them
  inside the test, not from a playtest.

## How the world works (generator v51: journeys and songs that make sense)

- **Gates** (games at v51): `END_V` (systems/transport.ts), `WATER_V` (systems/finance.ts),
  `SONG_NAMED_V`, `TALE_PIECE_V` (systems/destiny.ts), `FRESH_TALE_V` (systems/legends.ts). The pack is packs/text/tales-v51.json.
- A journey a few rooms short (`END_NEAR`) or on hazard ground goes on up to `END_STEPS` more; no bearings line for a
  journey told as one or a walk a halting line already explains. Contraband goes through `isBanned` (water, brews and
  medicine are never strong drink). Keeping the home country's journeys in a lit town at night was tried and dropped:
  it cost the server's adventurer deaths in the balance check, as the night halt did.
- `sungDeeds` is in the order songs began (the first of each kind); the nth renown step names the nth kind. A boast tells a
  tale of an unsung kind first, so it tells what `boastOffer` named. `freshTale(c, rx, ry)` is the director's test.

## How the world works (generator v51: below ground without going round)

- **Gates** (games at v51): `UP_SEARCH_V` (engine/next.ts), `SIGN_GONE_V` (systems/society.ts). No pack of its own.
- A trap's sign (`player.signs`) is dropped once the trap is disarmed or sprung, by the player at once and by anyone at the
  next sign check; anything that reads `signs` can take a sign as a trap still set.
- Below ground with nothing new and nothing deeper, the way up found by `upStep` is the step when `stairsWay`'s step was
  filtered out, and past a sign it is taken on your guard (`next.warned.go`). Most of #414's walking was already gone with
  press on and delves (v51); the rest was these two.

## How the world works (generator v51: names apart)

- **Gate**: `NEAR_NAME_V` (engine/world.ts); regions pinned at v51 or later in a world begun at v51 or later
  (`freshNames`: no delta with `gv` below it). No pack of its own.
- A region's base name that is the same as, or a letter or two from (`nearName`), the first-drawn name of a region within
  two with the same word draws again on `name:<k>`. `regionName` reads the version with `peekVersion` (pinned, or the
  version it would be pinned at), so a name told before a region is seen is the name it has when seen. An older world
  keeps every first name: its names may have been told under the old rule.
- Names that are common words were fixed at v44 (`PLAIN_NAME_V`); round 30's replays showed no two people met sharing a
  name and no one sharing a god's name, so people's names were left as they are.

## How the world works (generator v51: landmarks with a use)

- **Gate**: `USE_V` (engine/landmarks.ts); games at v51. The system is systems/landmarks.ts, the pack packs/text/landmarks-v51.json.
- `useAt(c, x, y)` says what a landmark holds for this player now (`useHooks`, which must only read): news at a stone well
  (once a day; `news` works there with nobody about), water at a spring when thirsty, a god at a shrine not prayed to
  today, old words on standing stones (a deep-history event nearest them, read once, teaching its place), something left
  in a cabin's chest or satchel, someone at a camp or shrine, a climb up a tower or great tree. A sight (`lm:`) is offered
  to walk to only when it holds something, and said with what (`use.sight`); a known one within `USE_NEAR` is one of the
  other ways on. A new kind of site should get a use, or it is never walked to.

## How the world works (generator v51: a masterwork that is rare and named)

- **Gate**: `RARE_V` (systems/lore.ts); games at v51. The pack is packs/text/masterworks-v51.json.
- A masterwork needs its plan (`masterworkPlan`) met in the work itself and a good day's hand (the quality roll
  `RARE_ROLL` or more); without the plan a work is at most fine, and a near miss keeps the study (`art.near`). A work made
  while all of it was in hand but without some of it says what it lacked (`art.lacked`); with the plan in hand a
  commission is made with the material or gives way to the masterwork. Names are in the form's own style
  (`styledName`, `art.name.<form>`): a new art form needs its name phrases. A rough or fine work says so in the square.
  The last work done for someone is a subject (`jobSubject`, first among `workChoices`' subjects).

## How the world works (generator v51: a trade in the field)

- **Gates**: `FIELD_V` (systems/field.ts), `JOB_PRACTICE_V` (systems/quests.ts), `TRIAL_V` (systems/honours.ts), `BED_V`
  (systems/survival.ts); games at v51. The packs are packs/text/field-v51.json, the `ply` verb and its paraphrases.
- `ply` practises the trade (`fieldTrade`: the one the skill destiny keeps, else the most ranked) out of town, once a day
  in each region, for `FIELD_PTS` and a little fatigue; out of town it is one of the other ways on. A new skill a trade
  can be in should get a `field.<skill>` phrase.
- A job is practice in the skill it tests (`JOB_SKILL` by need type, `JOB_PRACTICE` points). A new type of need needs an entry.
- A rank in a trade is a trial: the one worked for sets it (`trade.trial`), and work in that skill another day judges it
  (`TRIAL_PASS` on the `trial` stream); the rank names who granted it in the journal. The wage follows the rank held,
  `RANK_EXTRA` more from journeyman on. Tired at your own house, its bed is a danger offer (it outranks a job's way out).

## How the world works (generator v51: wealth as trade)

- **Gate**: `RUNS_V` (systems/freight.ts); games at v51. The pack is packs/text/runs-v51.json.
- `buyersOf(c, F)` lists known towns within a walk (seen or told of, not this one) that would take a crate today, best
  offer first. Loading says where it would sell and the profit (only within one coin); the crate keeps what it cost
  (`paid` prop) and unloading says what the run made. A run clearing `RUN_MIN` and a crate's best buyer are other ways on
  (`poolHooks`); unloading where the town takes it is an earn hook.

## How the world works (generator v51: richer fights)

- **Gate**: `GROUND_V` (systems/combat.ts); games at v51. Packs: packs/text/ground-v51.json, the `backoff` verb and its
  paraphrases.
- **The ground**: `coverHere` (by biome, a town's doorway, a tower's or cabin's wall) turns a dodge of a big move into
  cover (`answer.cover`), and the next strike gets `COVER_BONUS` more; the dodge offer names the cover. A new biome a
  fight can happen in should get a `COVER` entry if it has cover.
- **An item**: `throw <thing> at <creature>` (not a brew made for throwing, handled first in alchemy.ts) at the creature
  at you sets the stance `throw`, which meets a big move as a dodge does; the thing lands in the room.
- **Backing off**: while it is about to circle or is left open, a flight (`back off` or flee) costs no free blow; badly
  hurt, the offer while it circles is `back off`. All in-fight state on the player (Nemesis rule 1).

## How the world works (generator v51: fun across 5,000 turns, change 1: variety that stays fresh)

- **Gates** (games at v51): `ARRIVE_V`, `VARIETY_V` (systems/scenes.ts), `BEAST_GAP_V`, `TURN_BACK_V` (systems/transport.ts).
  Measure with a 5,000-turn lineage playtest (`npm run playtest -- --turns 5000 --only lineage`), per 1,000 turns.
- **Visitors arrive** (#450): a destiny's road choice holds a visitor back only on the turn it is shown or the next
  (`roadNow`); a visitor who came this turn is the scene answered next, and a scene shown last turn doesn't lapse.
- **Errands vary** (`vkinds`, `ranOut`): when the last `VARIETY_RUN` visits all brought one kind of errand, someone brings
  another kind first when there is one.
- **Easy prey** stops a trip once in `BEAST_GAP` turns unless worth it (`preyWorth`: the bounty's quarry, food when short);
  a journey's first step isn't back into the room the turn before came from.

## How the world works (generator v51: fun across 5,000 turns, changes 2 to 5)

- **A world that moves on** (`GROW_V` in systems/circuit.ts, `MARKS_V` in systems/cast.ts, `KIN_WORDS_V` in
  systems/household.ts, `KNOWN_AIM_V` in systems/destiny.ts): every `GROW_TURNS` a town joined by road joins the home
  country (`grow`, up to `GROW_MAX`, `GROW_CAST` of its people in the cast); a square shows the newest `MARKS` of what its
  people got done (a pure read of their wants: `wantKind(c, id, round)`); the one you married calls your children yours,
  and people you have talked with ask after your aim as people who know it (#453).
- **Goals that never run out** (`PACE_V` in systems/destiny.ts, systems/chapters.ts): the road's steps met by the way before
  it was aimed at come one at a time, `PACE_TURNS` apart (#454; a held step keeps the journal in sight, `held`). Once every destiny is reached,
  chapters go round the destinies in the order they were fulfilled, each measured from where it stood when it opened
  (`measure`, `NEED`); one not done in `CHAPTER_REST` turns rests. A chapter only names and counts what the player does
  anyway. A new destiny needs a `measure`, a `NEED` and its `chapter.*` phrases.
- **Money that changes things** (systems/patronage.ts, verb `fund`): pay for the work of someone of the home country here,
  once a want, at `fundPrice` (grows by `FUND_STEP`), to `sink:largesse`; it helps the want two stages and is the `patron`
  deed. Offered only among the other ways on, with the price three times over.
- **Less repeated text** (`LORE_ECHO_V` in engine/game.ts, `SLING_SAID_V` in systems/society.ts): lore's and the cast's
  words about a known place are said on a look or after a while away; slinging a weapon is said once a day a town.

## How the world works (generator v51: the last slips of the 5,000-turn run)

- **Barred rooms** (#452, `BARRED_V`, `barredHooks` and `barredTest` in engine/route.ts): a hook gives a test for rooms the
  player would be turned back from now (alchemy: a town shut against the sickness they have), or null when nothing bars
  them. Routes keep out of them when there is a way round, `unsafe` counts them (so no step into one is offered), and a
  journey to one, or whose first step is into one, isn't offered. A new rule that turns a player back at a room's edge
  should push a barred hook.
- **Out of fuel** (#451, `FUEL_TIP_V` in systems/transport.ts): "Type refuel" is said only when something carried would
  fill it; otherwise the line says what it runs on, any one of them.
- **Ways round** (#455, `ROUND_ALL_V`): a journey going round a creature goes round each further one it would stop for
  when there is a way round them all, keeps them in `journey.also`, and says why it stops before the choice it leaves.

## How the world works (generator v51: toward a 10 over 5,000 turns)

- **Pacing a chosen road** (`PACE_V` in systems/destiny.ts): once any other destiny is reached, the aimed one's steps
  come one at a time even when it was chosen with `destiny <name>` (tap play chooses the next road at each fulfilment).
- **The realm in trouble** (systems/realm.ts, `REALM_TROUBLE_V`): `troubleOf(c, realm, span)` is pure (the `trouble`
  stream by realm and `TROUBLE_DAYS` span). A player of rank there (or its ruler) is called on: `aid` once a town a day
  until the need (grows with rank and troubles weathered) is met (`steward`, a form of `finish-need`, so service counts)
  or the span ends (`neglect`, not spread). Nothing about the realm changes: the record is the player's own.
- **Great works** (`WORKS_V`, `raise <work>`): once a town of the home country, a `works:<town>` prop, ready after
  `RAISE_DAYS`, shown in the square, liked by the town's cast, the `endow` deed; aid counts twice where a work answers
  the trouble (`WORKS[].answers`). Offered among the other ways on with its price twice over.
- **Favours** (systems/favours.ts, `FAVOUR_V`): `helpedHooks` (systems/scenes.ts) tell of a scene's answer that helped one
  of the cast at a cost (time, coin, strength); jobs done count too. The favour is returned `FAVOUR_MIN` to
  `FAVOUR_MIN + FAVOUR_SPREAD` days later in their town, by the aim (coin once by key `faucet:favour`, likes, a meal).
  Townsfolk only.
- **Delves** (systems/delves.ts, `DEEP_V`): from `DEEP_START`, once in `DEEP_TURNS`, a town talks of the nearest dungeon
  not delved (this region or the next, or one walked in within `DEEP_FAR`, so nothing new is pinned); it is learned,
  walked to (`walkHooks`, `towardHooks`), and its mouth and levels lead down and along the level's own links to the
  hoard (`readyHooks`); under `DEEP_BACK` of health, the way up. The guardian is fought as any creature.
- **Wants** (systems/cast.ts `KINDS`): fourteen kinds; a new kind needs `cast.want.<k>.0-3`, `deck.want.<k>.0-2`,
  `cast.mark.<k>`, `deck.beat.any.want.a.help.<k>.0-2`, `fund.what.<k>` and `fund.done.<k>` (packs/text/wants-v51.json).
- **Kin** (systems/kin.ts, `FAMILY_V`): at home a child wants your time once in `KIN_DAYS` (`play with`, the `kin` verb),
  the bond is kept on the player; a grown child with `KIN_BOND` comes along (`take along`, verb `along`) for `KIN_ALONG`
  days as words only (never a follower: `led` would stop the turn's filler); a grown heir sends word every `HEIR_DAYS`
  away (coin once by key, `faucet:kin`).
- **Less said again**: a trap's sign down below from the surface is said on a look, with a reason to go down, or once in
  `SIGN_AGAIN` turns (`SIGN_QUIET_V` in systems/society.ts); a wait after a wait says nothing (`WAITS_V` in systems/core.ts).
- **News comes to you** (`NEWS_COMES_V` in systems/cast.ts): in a town of the home country, once in `NEWS_EVERY` turns,
  word of a want that moved in another town is told here (`cast.news.from`), so the town isn't a journey for news.

## How the world works (generator v51: toward a 10 over 5,000 turns, the second plan)

- **Ways to help** (`WAYS_V`, `wantOrder` in systems/scenes.ts; `WANT_PAY` in systems/decks.ts): a want at its door offers
  help (an hour), pay, day (`want: 2`, tiring) and later (rest); the one that suits how the player stands comes first, so
  tap play varies. `Eff.want` helps that many stages (`helpCast` still caps two a day); `Eff.tire` can rest (never below 0).
- **Ruling** (`RULED_V`, `RULED_DAYS`, `RULED_CHANCE` in systems/realm.ts): a realm the player rules draws its troubles on
  `ruled:<realm>:<span>`; a trouble keeps its own `end` day; works in a ruled realm cost half (`works.treasury`).
- **Prey and delves** (`PREY_V`, `BEAST_GAP_51` in systems/transport.ts; `PASS_ODDS` in systems/delves.ts).
- **Repeats** (`PURSE_QUIET_V`, `purseWorthSaying` in engine/economy.ts; `SIGN_ONCE_V` in systems/society.ts; `NEWS_STAY_V`
  in systems/circuit.ts; `SIZE_QUIET_V`, `SIZE_AGAIN` in systems/combat.ts).
- **Family** (`GROWING_V`, `OLDER`, `WANTS_OLDER` in systems/kin.ts): kin offers stand aside at dusk and night, so an evening
  at home is for sleep.
- **The year** (`YEAR_V` in systems/scenes.ts, `Deck.season`): a deck with `season` plays only then (packs/text/year-v51.json).

## How the world works (generator v51: round 33, consequences that land and people who remember)

- **Fresh scores** (`npm run blind`, tools/blind.ts): runs are copied as run-A, run-B with the round, commit and score taken
  out, beside a `scorer.md` for a fresh scorer, with `key.json` kept in a folder apart. Score every pass this way, by a
  session that didn't build the change and has never seen an earlier score: the builder's own scores were anchored.
- **The fork test** (`npm run fork`, tools/fork.ts): finds turns offering two or more `choose` taps in the lineage playtest,
  replays the run once per answer (checking every line up to the fork) and reports what differs: lines, opinions, deeds,
  marks and purse, and what the answer itself changed before the bot's paths split. A choice that changes nothing a
  player can see later is not a choice. Use `--jobs 1` while code is being edited.
- **Consequences** (`CONSEQ_V` in systems/scenes.ts, `LEAN_V` and `leanOf` in systems/cast.ts): help with a want can fail
  (`helpChance`, by craft), paying earns less warmth and no favour, holding back lets the rival take the want up
  (`rivalIn`, `rivalWon`); the rival's doings read what they think of the player (`rivalDays`); a town's lean (its cast's
  feeling) is said in its square (systems/sway.ts) and canvassing there brings two, one or none to the count; judging
  your own spouse costs their regard or the town's (`KIN_JUDGE_V` in systems/destiny.ts). Show moods, never a rival's rank.
- **People who remember**: a tie between two of the cast, spoken of, is a scene (`tieHooks`, `tie.<kind>` decks); once
  chosen, castTalk tells it as settled once and never again (`tieDone`, flipped for the other of the pair). The grown
  heir's question at the door has answers (`grownHooks`, deck `home.heir`), and the heir's word follows the road given
  (`heirPath`, `HEIR_PATH_V` in systems/kin.ts). The one you married speaks once a day of the newest thing that happened
  since (systems/sway.ts, from the player's own tallies). A new kind of tie needs its deck and `cast.<kind>.done.<word>`.
- **Round 33's bugs** (packs/text/bugs33-v51.json): with every way warned of, a way left out only for a trap sign is taken
  on your guard toward the way up (`WARNED_OUT_V`); a mount too tired to carry you is led until it has rested to
  `LEAD_UNTIL`, and tires no more while led (`LEAD_REST_V`); a grave in a dungeon is offered the way back only when safe
  (`GRAVE_BELOW_V`), and a hoard reached is offered to take (`HOARD_TAKE_V`); a stand keeps `seat`, the seat side's weight
  against it, which the count reads (`SEAT_V`); no word of a choosing or a crowning while a foe is at you (`CROWN_WAIT_V`);
  no child under `APPRENTICE_AGE` days is apprenticed; the way up below never starts into a room you would surely lose in
  (`UP_SAFE_V`); no mending rest is offered while hunger or thirst would cut it short (`MEND_FED_V`).

## How the world works (generator v51: round 34, a late spine, danger with teeth, a welcome back)

- **A late spine** (`SPINE_V`, systems/spine.ts, verbs `rally` and `shelter`): from a destiny fulfilled or `SPINE_START`, a
  threat from an undelved dungeon in regions already walked (nothing new pinned) grows toward home by world days, in
  stages told once a town (word, a town troubled, people fleeing home, home afraid, lost). `rally` reads the towns' lean
  and the realm rank, `shelter` costs coin; the source goes to the delve (`deepFor` in systems/delves.ts), and the spine
  is won when the hoard room holds nothing hostile, else lost (likes fall, `neglect`). The record is the player's only.
- **Wounds** (`WOUND_V`, systems/survival.ts): a fight that leaves you a third hurt or worse leaves a wound; while it is
  open rest mends only to two thirds (`woundCap`), and sleep, medicine or healing closes it (`closeWound`). The body mends
  itself a point every `MEND_SELF` turns. On trips sure kills stop only for a quarry or needed food, fair fights once in
  `FAIR_GAP` (`SURE_STOP_V`); towns post a harder bounty (`hardBountyOf`); disarms get harder with depth (`DISARM_V`).
- **A break** (`AWAY_CARD_V`, systems/away.ts): `AWAY_MIN` world minutes or more between two acting turns, counted only
  after ordinary play. Before the jobs' tick (`beforeJobsHooks` in systems/quests.ts) each job keeps the time it had left,
  up to `HOLD_MAX` (its need's end is `ends`, read through `needAt`); the turn ends with a short card and one tap, which
  reads only. Something new on the player's own record that runs out on the world clock should be held there too.
- **The chooser** (`chooser` in tools/sim.ts, `npm run playtest -- --bot chooser`): a second tap-only bot that takes another
  tap than the first half the time and is bored by a repeat, so options ranked second are played out. Run it beside the
  tapper when a change is about choices.
- **Slips of round 34**: cornered below between things that would likely win, once mended and after `CORNER_WAITS` waits the
  way with the best odds is taken (`CORNER_V` in engine/next.ts); a journey stopped by the dark on its way out of a town
  sets aside others out of it for `DARK_OUT_TURNS` (`DARK_OUT_V` in systems/transport.ts); a delve's mouth offers no way
  down while its region below is parked (`MOUTH_PARK_V` in systems/delves.ts); a want held back from lets the rival in
  only when the rival isn't the one you married; a stroll below that would only step back into a round just broken takes
  another way, or goes back past a creature it fled from that it would beat.

## How the world works (generator v51: the core loop, a day with a shape and a novelty budget)

- **A day with a shape** (`DAY_V`, systems/day.ts, verb `plan`): from a destiny fulfilled or `DAY_START`, each morning in the
  home country (and an afternoon once the morning's plan is done) offers two or three things the day could hold, drawn from
  what the world has: one of the cast with something waiting (`waitHooks`), a day's work (`workInCircuit`), a day in a town
  where people will come, a day at home, the delve the towns talk of (`deepNow`), a sight with a use past the home country.
  The one picked is a ready hook (first) until its place is reached; meanwhile `holdHooks` (engine/next.ts) keep a new
  visitor from coming to a wait elsewhere (`held(c, 'visit')` in scenes' visit wait). The place's own decision is the day's;
  the evening says how it went and what the next could hold. The record is the player's only (`player.dayPlan`, `player.days`).
- **The novelty budget** (`ordered`, `staleness`): kinds of plan picked lately and places they led to come later; when
  `STALE_AT` of the last `STALE_LOOK` scenes were setups seen before, the way out (explore, delve) comes first. A new kind of
  plan needs a `day.plan.<kind>`, `day.here.<kind>` and `day.done.<kind>` phrase.
- **Cornered below** (engine/next.ts `wander`): a dead end whose only way on is held by something that would likely win
  is rested in until mended (or as mended as rest will make it), then left by the way with the best odds, not walked to and fro.
  The search for the way up keeps out of such a room for `UP_SAFE_DEPTH` rooms, not only on its first step.

## How the world works (generator v51: the core loop, storylines, a holding and expeditions)

- **Storylines** (`ARC_V` in systems/cast.ts, decks `arc.turn` and `arc.crisis` in systems/decks.ts): a want's middle stage is a
  turning point (do it properly, make do, fetch a neighbour) and its last stage a crisis (stay, lend, leave), each `arc` effect
  pulling on how likely it is to be seen through (`arcMod`, `arcChance`: ARC_BASE plus the player's helps and answers). The
  ending is drawn once its last stage is reached (`arcResult`, the `arc` stream) and can fail; a trade's want seen through
  makes its town's wares cheaper (a price hook, TRADE_KINDS), any other warms its people (once, in the tick); a lost one
  leaves a mark of its own (`cast.mark.lost.<kind>`), and the next want is told as following from how the last ended. One
  answer moves a want on one stage at most, and a crisis comes ARC_GAP turns after its turning point. A new want kind needs
  `arc.thing`, `arc.turn`, `arc.crisis`, `cast.arc.lost` and `cast.mark.lost` phrases (packs/text/arcs-v51.json).
- **A holding** (systems/holding.ts, verb `holding`): at a house of the player's in a town of the home country, else the home
  of the one married: a garden, a workshop with a hand from the town's cast, a stall (HOLD_COST, HOLD_INCOME). Income is
  collected there (`faucet:holding`, once a day by key, HOLD_DAYS at most); problems (leak, hand, rival, thief) come now and
  then and are decks `holding.*` whose answers' `hold` effect says what they do (`effHooks` in systems/scenes.ts); left
  unanswered PROBLEM_LAPSE days, each costs the holding for a while. The record is the player's own.
- **Expeditions** (systems/expedition.ts): between towns of the home country a journey is one tap, told as the part of the day
  spent on the road, stopping only for safety (`homeRoadHooks` in systems/transport.ts). Once in EXP_DAYS days (days with a
  shape on) someone sends the player to a town past it (`lost`, `market`), offered on the day's card (`dayHooks` in
  systems/day.ts); its journey may stop EXP_STOPS times (`tripStopHooks`), and in that town its end is a deck
  `expedition.*`, told back home (the aftermath is `elsewhere`).
- **Placed scenes** (`placeScenes` in systems/scenes.ts): a system puts a scene where the player stands by naming a deck and
  who it is with; `effHooks` carry an answer's own effects to that system. Use these, not edits to scenes.ts, for a new
  kind of scene a system owns.

## How the world works (generator v51: round 36's slips, fights weighed as they come and a way back up)

- **The first blow** (`FIRST_BLOW_V`, `blowLikely` and `blowMax` in systems/combat.ts): the odds of something that would
  fall on you and isn't at you yet are of the fight after the blow it would likely strike as you come in, so routes, press
  on and size-ups keep out of a room where that blow turns the fight. After a dodge, a big move shown that would land full
  hard enough to leave you a third hurt or worse is dodged again (`answerFor`), never struck into.
- **Heading back** (`OUT_V`, verb `outward`, `head back`, systems/onward.ts): below ground, the way up level by level to
  daylight in one tap, stopping as press on does; offered among the other ways on (`outOffer`, a pool hook), never as the
  turn's own offer. A verb's words that share a word with another verb's paraphrases can push it out of the intent test's
  top three: add paraphrases for the other verb (a new entry with the same `verb`) rather than change locked ones.

## How the world works (generator v51: the content and travel round)

- **Travellers on the road** (`ROAD_MEET_V`, `ROAD_MEET` in systems/scenes.ts; `TAKE_TURNS_V` in systems/transport.ts): a
  traveller within `ROAD_MEET` rooms is met on a trip, and after a beast stopped one the next stop looks for a traveller
  first (`player.lastStop`), so beasts and travellers take turns.
- **Travel into new genres** (`WIDE_V` in systems/expedition.ts, `NEW_GENRE_V` in systems/circuit.ts): expeditions come every
  `WIDE_DAYS` days and go first to a town of a genre not yet met (`player.genresMet`, the genres of towns stood in), up to
  `WIDE_FAR` rooms out; the home country grows first toward a town of a genre it lacks. Genres cover large areas, so
  travel that stays near home meets few of them, and new-genre content is seen only where its genre is.
- **Storylines** (`ARC_MORE_V`, `arcVariant` and `noteCrisis` in systems/cast.ts, decks `arc.turn.v2` to `.v10` and
  `arc.crisis.v2` to `.v10` in systems/decks.ts, packs/text/arcs2-v51.json): a want's turning point and crisis are each drawn
  from ten, on the `arc` stream by the person, round and stage; a variant's setup is `<deck>.<kind>`, its ask is built from
  its clauses (crises with an `.a.ask.lead`), and a crisis's ending echoes it (`arc.end.<won|lost>.vN.<kind>`). A new variant
  needs a setup for every kind and both endings; a new kind of want needs one for every variant (tests/content1.test.ts).
- **Ties** (`TIES_V`, `tieKinds`, `tieVariant` in systems/quests.ts; `TIE_KINDS_51`, `TIE_THIRDS` in systems/decks.ts,
  packs/text/ties2-v51.json): in worlds begun at v51 (no delta with `gv` below it) a pair of the cast is tied by one of
  twelve kinds, drawn on `tie51`, and meets one of its kind's ten scenes (`tiescene`). A scene's answers are `back`,
  `other` and a third of one of five ways (`TIE_WAYS`). A new kind needs `cast.<k>.a/.b`, ten scenes and a done line for
  every answer word (tests/content1.test.ts).
- **Judging** (`CASES_V`, `CASES_51` in systems/destiny.ts, packs/text/judge2-v51.json): forty cases, drawn on `quarrel51`,
  each with a verdict of its own for either side (`judge.case.<n>.for.a` and `.b`); a new case needs all three lines.
- **Traps** (`TRAPS_V`, `trapOf` in systems/society.ts, packs/traps/v51.json): in regions at v51 a trap's presence is drawn once
  (`trap51`), at the chance that one of the older traps that fit would be, so traps lie as thick as before; which one is
  drawn apart among every trap that fits, weighed by `chance`. `genres: ["any"]` fits every genre. A new trap adds
  variety, never density.
- **Second check** (`WAVED_V` in systems/finance.ts, `MEND_V` in systems/quests.ts, `ROUND_HALT_V` in systems/transport.ts): an
  empty purse at a toll is waved through with no deed; a court short only of standing says what would mend it (a bounty,
  where `bountyWorth` is above 0) and the power road offers it; a journey whose first step has something in it is offered
  when there is a way round (a halt hook may look with `routeStep` only if it puts the player's routes back).
- **Creatures in cousins** (`KIN_V`, `kinOf` in engine/creatures.ts, packs/creatures/v51.json, packs/parts/v51-creatures.json):
  a creature with `like` is never drawn by its own chance; in places drawn at v51 a lair of its like is, one time in as many
  cousins as fit the room and the like, one of them (the `kin:<like>` stream). A cousin copies its like's numbers (danger,
  hp, attack, defence, behaviour, range, group, resist, boss, z), so the world is as dangerous as before. A new creature
  that should add variety, not numbers, is a cousin; give it a part of its own.
- **Grudges** (`GRUDGE_V`, `GRUDGE` in engine/rumours.ts, fun recovery): in `standingWith`, what a faction holds against one
  kind of deed (by `act`) pulls its view down at most `GRUDGE`; what it values is not capped. A new deed that players do
  often should be weighed with this in mind: a realm's dislike of it must never lock a destiny shut.
- **Wordings** (`WORDS_V`, `wordings` and `wordingOf` in systems/cast.ts, packs/text/words-v51.json): a line said again and
  again has more ways to say it in `<id>.more`, one drawn each telling (the `words` stream, by the line and the turn) in
  cast.ts, holding.ts and scenes.ts (`said`). A `.more` wording keeps exactly the blanks of the line's first (the test
  checks), and a line that comes up often in a long run should get one.
- **Power at home** (`HOME_COURT_V`, `homeRealm` in systems/destiny.ts): with a home country, the first rank is sought in the
  realm it lies in, never at a court far off on an errand. A married player seeks it first in a realm of the home
  country whose throne is chosen, not passed by birth, so the road can still lead to ruling.
- **Its checks** (`HELD_WAY_V`, `TRIP_LOOP_V` in engine/next.ts, `OWN_WORDS_V` in engine/curator.ts): the way to stairs keeps out
  of unsafe rooms; four journeys between two places in turn within `TRIP_LOOP_TURNS` set both aside for the day; whether a
  pressed-on step leads out is read from the offer's own words, never from its "Or you could" alternatives; a job once found
  out of reach (`stuck`) and no longer parked holds the way up and home below as any job below does (`DUE_HOME_V`, quests.ts).

- **Round 41's slips** (`TOLD_V` in systems/scenes.ts, `HOME_TOWN_V` in systems/day.ts): a scene's or the cast's words fill
  with `fillTold` (engine/text.ts): a thing that is plural takes a plural verb after it (`PLURAL_VERB`), and a sentence a
  filled-in word begins starts with a capital. A new verb that follows `{thing}` in a phrase needs an entry there.

## Adventurers and watch mode (no new generator version)

- **Adventurers** (`server/adventurers.ts`): a few characters the server plays in each shared world, ids under
  `adventurer:` (`isAdventurer`), names in the start culture's sounds. They play through `host.join`/`host.command`,
  like a player's client, with the goal-driven brain in `engine/brain.ts` (shared with `tools/sim.ts`: change the brain
  there, and measure it with `npm run sim -- --bots adventurer`). One acts per region per round; they rest after
  `AWAKE_MS` with nobody playing or watching. They have no account, so a world load must never drop them as erased.
- **Rules for systems**: a system that lets one player act on another (fight, duel, party, trade, anything new) must
  refuse an adventurer (`isAdventurer`), and `who`-like listings name them as adventurers. Nemesis rule 7 below.
- **Watch mode**: `GET /api/watch` (list, or one's turns since `n`), and the web client's `watch`, `watch <name>`,
  `stop`. A watcher sees only what the adventurer saw; watching keeps them awake.

## The content wiki

- `wiki/` is written by `npm run wiki` (`tools/wiki.ts`) from the packs and schemas; never edit it by hand. The tests
  fail when it is stale. It is public (GitHub Pages, `.github/workflows/wiki.yml`, and `/wiki/` on the server), so it
  must never show the secret layer: entries and tags with `secret: true` are dropped, and so is anything drawn from
  the key. Kinds in `EXCLUDED` (moderation) never appear; `SUMMARY_ONLY` kinds (art) are listed by id.
- Links come from field names: a field named for a kind (or its singular) links to it, and `FIELD_KINDS` names the
  rest (`yields` -> kinds). Give a new field that names another kind's ids an entry there.
- Sections on the front page come from `SECTIONS`; a new kind lands under "Everything else" until you place it.

## Playtest runs (rolling, from round 17)

- `npm run playtest -- --round <n> --out <dir>` (`tools/playtest.ts`, `scripts/playtest.ts`) plays one run per destiny,
  2,000 turns each (`--turns`), all in one world (`PLAYTEST_SEED`, the same every time, so runs compare by their
  reviewers' scores), and writes each as a transcript (`round-<n>-<destiny>.txt`: every turn, every line the game sent,
  pictures as their words; each command line ends with ` @x,y,z`, where the turn ended), its result (`.json`) and its
  automatic checks (`-checks.md`). Keep them outside the repo (they are megabytes), in
  `/mnt/project-files/reviews/playtests/`. Repeats are folded (`fold`: a line shown earlier is left out and counted at
  the end); the full transcript is written beside it (`-full.txt`).
- **Lean passes** (Joseph, Dec 22): one destiny per pass, round-robin (or the one the latest fix should help most), at
  `--turns 1000 --only <destiny>`. The reviewer reads the folded log and the checks, and scores fun as if every folded
  line were read again: long folds count against fun.
- **Automatic checks** (`tools/runcheck.ts`, `npm run runcheck -- <run>-full.txt`): a choice score (turns offering two
  or more different taps that are not moves), folded repeats and their long stretches, loops (a few rooms over many
  turns, or the same round of three to six rooms three times running), two rooms walked back and forth (six steps within
  20 turns, whatever is done between), one journey ending in the same room again and again (`back again`), repeated taps, lines said twice in one turn or most often, two suggestions
  that tap different things, and a hint that names one direction and taps another. Story evidence (`story`, #432): the longest
  stretches between story beats (a scene offered, a destiny step, a new act) and the named people met three times or more. Reviewers read these first and spend
  their reading on fun and choice. Add a check when a reviewer finds a kind of problem a script could have found.
- **The loop**: once at least 10 playtest issues have been closed by merged fixes since the last test (most of the open
  `p1` ones and at least one `kind:fun` among them), and only when woken for it, record six runs on main (note the commit), run the checks, have each run reviewed
  with the rubric (`reviews/playtests/RUBRIC.md`), and file every problem as a GitHub issue with one area label
  (`area:suggestions`, `area:quests`, `area:survival`, `area:destinies`), one kind (`kind:bug`, `kind:fun`) and a
  priority (`p1` to `p3`); close the ones the new runs show fixed.
- **The report after each pass** leads with fun: each destiny's fun score, what the reviewers said drove it up or down,
  and which closed `kind:fun` issues seem to have helped. Then every rubric score with its change since the last pass
  (up, down or flat, with the previous value), and the commit tested.

## Sample play sessions

- `npm run samples` (`tools/samples.ts`, `scripts/samples.ts`) has bots from `tools/sim.ts` play the worlds in
  `SAMPLES` and writes each run as a mobile-friendly page (the command, then exactly what the game sent back, pictures
  drawn with `renderScene`/`renderArt`), plus an index, into `./samples` (git-ignored). Each page shows the liveliest
  `shown` turns of `played` (most different commands, fewest fumbles, and what its blurb promises: `PROMISES`), after
  the opening turn. A new sample names its promised commands in `PROMISES`; the review's `promise` check reads them.
- The runs use the sim's manual clock and its public test key (`SIM_SECRET`), so they are deterministic and show no
  live server's secret layer. They change only when the game does.
- They are published, not checked in: the site build (`.github/workflows/wiki.yml`) runs
  `npm run samples -- --out _site/samples` on every merge to main, so https://synexo.github.io/allquery/samples/
  always matches main. **To refresh on request**: run the Wiki workflow by hand (Actions, Wiki, Run workflow), or
  `gh api -X POST repos/synexo/allquery/actions/workflows/wiki.yml/dispatches -f ref=main`. For fresh adventures,
  change seeds or bots in `SAMPLES` (`npm run samples` locally to look first; a seed/bot pair scores well when its
  window has many different commands), then merge.
- A sample that breaks the game (a sim failure) fails the build; `tests/samples.test.ts` builds the first hour.

## The sample review (a loop that improves the game, the bot and itself)

- `npm run review` (`tools/review.ts`, `scripts/review.ts`) plays the samples and runs `CHECKS` over the turns each
  page shows, writing `review-out/findings.md`, the pages, and a sheet of every view per sample (`<slug>-views.png`).
  Each finding names its owner: `game`, `bot`, `page` or `game+bot` (the bot did what the game said it could, and the
  game refused: fix both).
- After the checks, Claude reads the pages and the views sheets as a player and as a reviewer (understandable? fun?
  want to keep playing?), writes the round in `review/rounds/round-NN.md`, and turns anything the checks missed into a
  new check (`since` = the round). Follow `review/GUIDE.md`. Each planned fix is its own pull request.
- A check that cries wolf is a bug: fix it and add a case to `tests/review.test.ts`.

## Clients, server and protocol

- `engine/` has no DOM and no Node APIs. It runs in browsers, the server and (later) apps.
- `engine/protocol.ts` is the shared protocol: structured scene messages beside the text. Clients render
  messages; they never invent facts. A new client (an app) is a thin renderer over this protocol.
  Every scene carries `alt` (the picture in words, from the same facts) and suggestions carry `options`
  (commands to send on a tap). A text-only client needs nothing else.
- Accessibility is part of every client: the web client has settings for text size, colours (high contrast,
  blue and orange, light), pictures as words, sound cues, reduced motion and tips (`clients/web/settings.ts`).
  The map has a spoken summary line. A bot that reads only text must finish the guided first hour
  (`tests/gate-stage2.test.ts`).
- Version handshake: `GET /api/hello` gives `{ protocol, generator, packs }`; clients refuse to play a
  mismatched server and say so.
- `server/` is plain Node with no native modules and paths built with `node:path`, so it runs on Windows and
  Linux (CI runs both). Rate limit per session, saves written atomically, secret key in `data/secret.key`.
- **Operator console** (`server/console.ts`, `clients/web/operator.html`): `POST /api/op` with an operator's token.
  A change to a running world goes through `worlds.console.operate`, which stops the world between calls, appends
  the `op:<name>` deltas, and rebuilds it with everyone where they stood (as a pack reload does); every change is
  audited and needs a reason. Reads go through a snapshot, and `inspect` uses a throwaway copy so it never pins.
- **World folders**: never `join(worlds, seed)`; use `worldDir(seed)` (and `worldsIn` to list), because seeds are typed
  by players.
- **Storage** (`server/worldstore.ts`): a shared world is `snapshot.jsonl` (a header line, then a delta per line),
  `log.jsonl` (deltas appended on each flush) and `state.json` (players and gaps, rewritten atomically). Read and write
  worlds only through `readWorld`/`writeWorld`/`createWorldStore`, never by hand: they stream line by line, skip a torn
  last line, drop repeats by `did` and refuse (`WorldUnreadable`) rather than start a world afresh over one they can't
  read. The log must only grow; if a saved world doesn't start with what is on disk, the store writes it whole.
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
npm run operator -- add-operator <name>              # a token for the live console at /operator.html (shown once)
npm run reconcile                # nightly: conservation over every save in ./data (exit 1 on problems)
ALLQUERY_ACTOR_MEMORY=off npm start  # actor tiers and gossip off (on by default; see stage 3)
npm run operator -- world <seed> revert-player <id> --as <you> --reason "..."   # a shared world (stage 7)
npm run sim -- --crowd 12        # twelve bots in one shared world per seed
npm run contact                  # contact sheets of every art kit, as PNG and text, in ./contact
npm run intent -- "grab the rock"   # what the advisor's intent model makes of some words (--check: accuracy)
ALLQUERY_SHARDS=4 npm start      # each shared world on 4 region shards in worker threads (auto: one per core but one)
npm run build && npm run load -- --players 200 --turns 40 --shards 4   # load test against the built server
npm run wiki                     # rewrite the content wiki in wiki/ from the packs (--check: is it current?)
npm run balance                  # balance report: origins, roles, weapons, armour, abilities (--out file.md)
npm run samples                  # sample play sessions as pages in ./samples (published at /samples/ on the site)
npm run story -- --turns 1000    # the storyteller's A/B report: each destiny with it off and on, same seeds
npm run sim -- --bots adventurer --turns 4000 --crowd 0   # how far a goal-driven player gets (goals reached)
ALLQUERY_ADVENTURERS=0 npm start   # no adventurers (default 3 a world; ALLQUERY_ADVENTURER_MS sets their pace)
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
| World storage: append, compaction, crashes, old saves | `tests/worldstore.test.ts` | you change how worlds are saved or read |
| Simulated play | `tests/sim.test.ts`, `tools/sim.ts` | see below |
| Action rules | `tests/actions.test.ts` | you add an action rule, material or state |
| Salience and perceptual difference | `tests/salience.test.ts` | you add anything that makes places remarkable or alike |
| Stage gates | `tests/gate-stage2.test.ts` | each stage adds its own gate file |
| Operator tools | `tests/operator.test.ts` | you add an operator action |
| Power budget and matchups | `tests/power.test.ts` | you add a creature, weapon, armour or ability |
| Actor tiers | `tests/tiers.test.ts` | you change what people remember or how they're promoted |
| Nightly reconciliation | `tests/reconcile.test.ts` | you add a kind of thing or money that reconcile must check |
| Society, laws, rumours, travellers, traps, disease | `tests/society.test.ts` | you add a law, deed, culture, traveller, trap or disease rule |
| Empty-world years | `tests/emptyworld.test.ts` | you add anything that happens with no players (`ALLQUERY_EMPTY_YEARS`) |
| Multi-year economy | `tests/economy.test.ts` | you add a faucet, sink or trade (`ALLQUERY_ECON_TURNS`) |
| Rarity tiers | `tests/rarity.test.ts` | you add something that makes a place rare |
| Art, maps, portraits, contact sheets | `tests/art.test.ts` | you add a kind, creature, state, genre, weather, biome or picture feature |
| Intent model | `tests/intent.test.ts` | automatic for every verb; add a case when the advisor misreads common wording |
| Powers, portals, wishes, gods | `tests/powers.test.ts` | you add a power source, spell, hack, portal, god rule or curse |
| Lore: artifacts, legends, art, feasts | `tests/lore.test.ts` | you add a kind of lore or a secret about it |
| People: identity, tongues, companions, thrones | `tests/people5.test.ts` | you change who recognises whom, bonds or succession |
| Making: alchemy, cures, augments, mutation | `tests/making5.test.ts` | you add a reagent, brew, cure or body change |
| World: building, farming, transports, ecology, disasters | `tests/world5.test.ts` | you add a structure, crop, transport, food web entry or disaster |
| Looks and the first reflection | `tests/looks.test.ts` | you add a race, a look or anything that reads them |
| Production chains (the stage 6 gate) | `tests/gate-stage6.test.ts` | you add a producer or a good |
| Machines and power networks | `tests/machines.test.ts` | you add a machine or something that uses power |
| Banks, loans, tolls, black markets | `tests/finance.test.ts` | you add a charter, a money rule or contraband |
| Wars, battles, treaties | `tests/war.test.ts` | you change how wars, fronts or treaties work |
| Vehicle and ship combat | `tests/vessels.test.ts` | you add a hull, a raider or a vehicle |
| Breeding, natures, summons, constructs | `tests/bonds6.test.ts` | you add a nature, a binding or anything about young ones |
| Aging and generations | `tests/aging.test.ts` | you change ages, lifespans or what passes to an heir |
| Legends and prophecy | `tests/legends.test.ts` | you add a song form, a drift, a seer or an omen |
| Shared worlds and talk | `tests/shared.test.ts` | you change what players see of each other or how talk reaches them |
| Parties, guilds, trade, claims, petitions | `tests/fellowship.test.ts` | you add a group rule, a petition or a way to trade |
| PvP and duels | `tests/pvp.test.ts` | you change who may fight whom, or law over fights |
| Scale: caches, load, litter, decay, revert, erasure | `tests/world7.test.ts` | you add anything per player, anything that decays or anything a revert must undo |
| Stage 7 gate over HTTP | `tests/gate-stage7.test.ts` | you add a shared-world API call or anything two clients must agree on |
| Region shards, clashes, budgets, interest, reload rules | `tests/cluster.test.ts` | you change how shards split, check or share work, or add a delta op (give it `writeKeys`) |
| Stage 8 gate: load test on shards, hot reload, nearby sync | `tests/gate-stage8.test.ts`, `tools/load.ts` | you change the server's hosts, reloads or anything many players do at once |
| Phone apps and the installable page | `tests/app.test.ts` | you change the page's shell, manifest, service worker or the app wrapper |
| Dungeons: levels, stairs, doors and keys, lairs, hoards | `tests/dungeons.test.ts` | you add a dungeon theme or change how levels are drawn or joined |
| Version 8 needs, played through | `tests/needs8.test.ts` | you add a need type or change how one is made real or finished |
| Bounties, dealers, found coin and foraging | `tests/earn.test.ts` | you add a bounty, a dealer, a forage entry or anything a player can find or loot that's worth money |
| Honours, trades, choosings and royal marriage | `tests/honours.test.ts` | you add a rank, a trade, a government or anything that changes who rules |
| Group fights: flanking, shared anger, guarding, shared kills | `tests/group.test.ts` | you add a tactic, or anything a kill counts for (`shareHooks`) |
| Armies: musters, marches, fields, size in battle, marching, quartering | `tests/armies.test.ts` | you add an army entry, change how armies move, or add anything an army leans |
| Live operator console, operator tokens, world folders | `tests/console.test.ts` | you add a console action or change how a running world is changed or named on disk |
| Shared homes and freight | `tests/holdings.test.ts` | you change who may use a home, add a good, a crate or a transport, or anything that feeds a production chain |
| Adventurers, watch mode, their Nemesis rules | `tests/adventurers.test.ts` | you change the brain, how adventurers are paced or capped, or add a way for players to act on each other (refuse adventurers) |
| Paces and rhythms of the body | `tests/paces.test.ts` | you add a need, change how fast one rises, or add anything that wears the body per action |
| The world clock: its speed, the switch, real time beside it | `tests/clock.test.ts` | you change the clock, or add anything that must count real time |
| Outfitting: a light and something warm in every genre's towns | `tests/outfits.test.ts` | you add a genre with towns, or change what outfitters sell |
| Wild food: gathering by biome, once a day a region | `tests/wild.test.ts` | you add a gather entry, a wild food or a biome a player can walk in the open |
| Towns, streets, staged scenes and the hour's sky | `tests/art.test.ts` | you add a genre (give it a townscape), change how towns are drawn or described, or what the sky does with the hour |
| Provisions: food and drink in every shop of a new town | `tests/provisions.test.ts` | you add a genre with towns, a shop its townsfolk keep, or change what every shop sells |
| Balance and progress limits | `tests/balance.test.ts`, `tools/balance.ts` | you add an origin, role, weapon or armour, or change what makes the world harsh (`ALLQUERY_PROGRESS_TURNS`) |
| Words that hold, weather fronts, motifs, creatures seen as you strike, tips at most three times (version 30) | `tests/round30.test.ts` | you add a room line that holds only some of the time, anything drawn from the room's words, or a tip the game repeats |
| Merchants' wares, a shop's way, taps to buy and load, dark pictures in words, no blanks (version 31) | `tests/round31.test.ts` | you add a list the player picks from, a merchant or shop rule, or a line that names a person who may be unknown |
| Dead ends that point on, who hires, a quieter sky, words by water and in season (version 32) | `tests/round32.test.ts` | you add a refusal that can leave a player stuck, an ambient line, or a line that only holds in a season or by water |
| A tap after every turn: what is offered, when it stops, ways that avoid harm (version 33) | `tests/round33.test.ts` | you add a `nextHooks` or `dangerHooks` entry, or anything a player could be offered to do next |
| Destinies: choosing, steps for all six, offers (never the verb), the round tool | `tests/destiny.test.ts` | you add a destiny or a step, or change what a destiny offers or how rounds are counted |
| Destinies made possible: coin across currencies, lessons, seasonal choosings, royal weddings, death's cost, households, quality (version 35) | `tests/round35.test.ts` | you change money across currencies, lessons, how rulers are chosen or wed, what death takes, households or quality |
| Staying alive and destinies in reach: danger offers, ways round, drinking, waking safe, bounty hunts, goals (version 36) | `tests/safety36.test.ts` | you add something that can kill a player who only taps, change how ways are found, or change a destiny's goal |
| Harder goals, drinks, beset, group odds, destiny when ready (version 37) | `tests/harder37.test.ts` | you change a destiny goal, what counts as a drink, or fight odds |
| Fewer steps and loops for a player who only taps: journeys, loops closed, affordable buys, even fights (version 34) | `tests/round34.test.ts` | you change what a tapping player is offered to walk, buy or fight, or add a way a tap could loop |
| Trap signs from the surface, walks that stop short, coins at shrines | `tests/signs29.test.ts` | you add anything that hurts on arrival, or change where a walk stops |
| Dire conditions, failed offers, hazards on the way, goal wording, things picked up in passing, the flask and provisions | `tests/dire38.test.ts` | you add a dire condition (a danger hook with `soon`) or change what's offered when one is dire, what is picked up or bought for the road |
| More fights in the wild, ambush lines, mending in a nearby town | `tests/wilds39.test.ts` | you change how many creatures that fight are drawn, or where a hurt player is offered to mend |
| Content wiki | `tests/wiki.test.ts` | automatic: it fails until you run `npm run wiki` after changing a pack; add a field-to-kind link in `FIELD_KINDS` when a new field names another kind |
| An aim, trap signs, whole-word names (version 25) | `tests/aim.test.ts` | you change who points newcomers where, how traps warn, or how names resolve |
| The way shown to someone or a trouble, sizing up creatures (version 26) | `tests/way.test.ts` | you change how people point the way, what a trouble shows on the road, or how a creature is sized up |
| Gentle game near towns, fights you can follow, creature shapes, map key (version 27) | `tests/hunt.test.ts` | you change how common creatures are, what a blow says, how a creature runs, or which part draws a creature |
| Walking in one go, followers drawn and lighting the way, plurals (version 28) | `tests/walk.test.ts` | you change how a walk chooses its way or where it stops, who walks with the player, or how names are matched |
| Sample play sessions | `tests/samples.test.ts` | you add a sample, change how pages are drawn, or add a biome or picture a page could show |
| Smoother play: loops, live odds, hazard ways out, courtship | `tests/flow40.test.ts` | you add an offer that walks, or change how fights are weighed |
| Tidier play: busy hands, fines, jobs, letters, boats, destiny steps | `tests/tidy41.test.ts` | you change how jobs are offered, warned or ended |
| A death ends the turn: no move after it, stale taps dropped, safe waking, the turn's picture | `tests/revive42.test.ts` | you add anything that loops over steps or blows in one command, or change death or waking |
| Back to the one who asked: finished jobs lead home, hand-overs, promised things, dropped and lost things | `tests/return43.test.ts` | you add a job that ends by giving or telling, or an offer that eats, drinks or sells something carried |
| Destinies you can follow: courts, renown kinds, deed forms, artistry's road, the mount | `tests/destiny44.test.ts` | you change how a destiny is offered, counted or told, or add a kind of finished need |
| A trade you can follow, a destiny fulfilled, signs that leave out their own town | `tests/destiny-trade.test.ts` | you change how a skill step is named, what follows a fulfilled destiny, or what signs and maps show |
| Destinies that keep going: work for the skill destiny anywhere, the household between steps, courtship in time | `tests/destiny45.test.ts` | you change what a destiny offers between its steps, or when a household is seen |
| Word from home, the way home, children met at home | `tests/home-word.test.ts` | you change what a household sends word of, or when an heir counts |
| Ruling: campaigns that count, the crowning, holding court, greetings by title, the end of a term | `tests/rule44.test.ts` | you change what a ruler or a candidate is offered, or how people greet someone of rank |
| Art made with what you carry: forms, materials, offers, what makes the next finer, masterworks talked of | `tests/art44.test.ts` | you add an art form, a thing a work can be made with, or change what an artist is offered |
| Group odds, the risk of fleeing, fights offered when badly hurt | `tests/stand44.test.ts` | you change how fights are weighed, how a flight picks its way, or what a fight offer says |
| Slung weapons, the curfew's warning, a way to settle a fine | `tests/fines44.test.ts` | you add a law, a fine, or anything that refuses a player over one |
| Food where you are: eating what lies here, gathering before searching, shut shops | `tests/feed45.test.ts` | you change what a hungry player is offered, or add a wild food or a way to find one |
| Bounties met by any of the kind, kinds before lairs | `tests/quarry46.test.ts` | you change what a bounty asks, what counts as its kill, or how its quarry is picked |
| Your grave named and offered back, taking from a container, skills death took, blessings that pass | `tests/grave47.test.ts` | you change death, graves, taking from containers, or blessings and curses |
| Health after rest and sleep, the mend offer's numbers, a cure offered when sick | `tests/rest48.test.ts` | you change rest, sleep, mending or what a sick player is offered |
| Creatures shown before they strike, "another", wounds without blood | `tests/shown49.test.ts` | you change what a fight says about who strikes or how a creature is hurt |
| Only the fight or the way out while a foe is at you | `tests/foes44.test.ts` | you add an offer that could come mid-fight |
| Deadlines warned a day ahead, the job that runs out first shown first (version 44) | `tests/return43.test.ts` | you change how jobs are warned or which job's way is shown |
| Keys at their doors: unlock with the key, fetch the key, park a job past a door with no key (version 44) | `tests/doors44.test.ts` | you change dungeon doors or keys, or how a job below is led to |
| A watch kept in one go: one wait, the visitor, ending with the asker away, no watch at a lair (version 44) | `tests/watch44.test.ts` | you change how a watch is kept, counted or paid |
| Captives held only while a guard is in the room (version 44) | `tests/captive44.test.ts` | you change how a captive is held or freed |
| One job for neighbours who want the same (version 44) | `tests/samejob44.test.ts` | you change how jobs are taken on or pointed to |
| Words with whoever is here: an answer as they go out, thanks from afar, greeting a returning hand, shops shut (version 44) | `tests/here44.test.ts` | you change who is here to talk, trade or thank |
| Names that are not common words (version 44) | `tests/names44.test.ts` | you change how people are named |
| Ways that hold: kept routes, walks that give up, unsafe steps, hazard ways on, turning aside | `tests/route44.test.ts` | you add anything that steps or walks toward a place, or a new danger a step could lead into |
| One line in a danger: no two suggestions pulling different ways | `tests/oneline44.test.ts` | you add a system line with taps, or change how danger offers are shown |
| Every step says why: no bare compass taps | `tests/why44.test.ts` | you add an offer that steps somewhere |
| Real choices in town: other kinds of step beside the offer | `tests/choice44.test.ts` | you add an offer a town could make, or change how offers are chosen |
| Words said once, taps that work, words that agree, ways named in full | `tests/quiet44.test.ts` | you add ambient words a place says, a tip naming a command, or a name that may be plural or mass |
| A trouble below lies below: the way on and a walk there name the way down | `tests/below44.test.ts` | you change how a trouble below ground is pointed to from the surface |
| The middle game: people before sights, examine only what is worth a look | `tests/middle44.test.ts` | you add a filler offer (somewhere to go, something to look at) |
| Genre lines that keep to the place, greetings by the fire, what is outlawed | `tests/genre44.test.ts` | you add a genre `air` line, a greeting or a contraband tag |
| A destiny fulfilled: the scene, the road it opens, pointing along it | `tests/road45.test.ts` | you change what follows a fulfilled destiny, or add a destiny (give it a scene) |
| Fewer lines read again: brief rooms, lines said when they change, rest away from a creature | `tests/brief45.test.ts` | you add a line said on every step, or change how a room is described |
| The hand-in first, no sights while someone walks with you, their light after dark | `tests/led46.test.ts` | you add an offer that could pull away from a job here or an escort |
| Jobs out of reach leave room for more, a full hand says whose job waits (version 45) | `tests/crowd45.test.ts` | you change how many jobs a player can hold, or what counts as one |
| A carried job is pointed at from afar (version 45) | `tests/carry45.test.ts` | you change how far a job's way is shown |
| Needs asked in several wordings, the same asker keeping theirs (version 46) | `tests/asks46.test.ts` | you add a need or change how one is asked |
| Power kept to one realm: work pointed to there, what its court still asks (version 46) | `tests/court46.test.ts` | you change where a power seeker is pointed for work, or what a job says about a court |
| Wares only where a keeper would trade, and why one won't | `tests/trade46.test.ts` | you add a reason a keeper won't trade, or anything that offers wares |
| The purse after a payment and in status | `tests/purse46.test.ts` | you change how money is said |
| Loot offered for sale beside a keeper who buys it | `tests/sell46.test.ts` | you change what a shop buys, or what counts as kept for use |
| Border seizures counted, a quarantined town said plainly | `tests/border46.test.ts` | you change what a border search or a quarantine says |
| Death words and the picture's words agree with where you are | `tests/woke46.test.ts` | you add a death model, a follower, or change where the dead wake |
| One rest that mends until whole | `tests/mend46.test.ts` | you change what rest or sleep mends, or what stops a rest |
| Something to save for in a shop | `tests/save46.test.ts` | you change what a shop offers, or what counts as worth saving for |
| A refused step is not offered again from that room (version 47) | `tests/shut47.test.ts` | you add anything that offers a step |
| Travel as one journey | `tests/journey47.test.ts` | you change where a walk stops, how it routes or what it says |
| A creature's next move shown, and dodge and brace | `tests/tell47.test.ts` | you add a move, a creature kind that fights, or an answer to a move |
| A captive held is a situation: ways in, seen or not, ransom, told differently (version 47) | `tests/situation47.test.ts` | you add a way into a situation, or change how a captive is freed or told |
| A recurring cast: a few people a region with needs, pointed to first, tied to each other (version 47) | `tests/cast47.test.ts` | you change who in a region wants things, who is pointed to, or what the cast say of each other |
| A way given up on is left, not stepped toward until the job runs out (version 47) | `tests/lost47.test.ts` | you change how a job's way is offered after a walk to it fails |
| Turned back below by what lies ahead, said so (version 47) | `tests/feared47.test.ts` | you change why a player below ground is led back up |
| At a watch's house the watch comes first, not another job's way (version 47) | `tests/watched47.test.ts` | you change what is offered at a job's house while other jobs are open |
| The way to a cure seen in a shop | `tests/cure47.test.ts` | you change how a sickness is offered its cure |
| Badly hurt, no blow on the turn you come in; an attacker held for the fight | `tests/fights48.test.ts` | you change when creatures strike first or stay |
| In and out of town with a blade, unfined | `tests/fines48.test.ts` | you change the weapon law |
| After a death, no way offered back to where you fell | `tests/fell48.test.ts` | you change what is offered after waking |
| Waking with a way on | `tests/wake50.test.ts` | you change where a player wakes |
| A sickness with no cure says when it passes | `tests/sick50.test.ts` | you change what a sick player is offered |
| The health line as the turn ends | `tests/health50.test.ts` | you change how health is said in a turn |
| The way back to your grave | `tests/grave50.test.ts` | you change what a death leaves or how it is offered back |
| No journey into a hazard at a sight | `tests/hotend50.test.ts` | you change where a journey ends or which sights are offered |
| A torch lit in the dark, the night waited out in a lone town | `tests/torch50.test.ts` | you change what is offered in the dark |
| No journey stop for a find already carried | `tests/have50.test.ts` | you change which finds stop a journey |
| A journey says what it passed | `tests/log50.test.ts` | you change what a journey tells of its way |
| A house to sleep and mend in, its first visit | `tests/house50.test.ts` | you change what a house gives or when it is offered |
| Purchases change play: ride what you bought, what it saved | `tests/buys50.test.ts` | you change what a purchase offers next |
| Lineage after the wedding: jobs near home, the way home, journeys done | `tests/family50.test.ts` | you change what a married player is offered, or when a journey is over |
| Counting toward a mount and 100 besides after the house | `tests/count50.test.ts` | you change what the wealth destiny says or offers between the house and the mount |
| A full hand passes people in trouble | `tests/hand50.test.ts` | you change when a journey stops for a person |
| No journey back and forth | `tests/back50.test.ts` | you change how a journey picks its next step |
| One rating a turn for a creature | `tests/size49.test.ts` | you change how creatures are sized up or when |
| Journeys stop only for real decisions | `tests/real49.test.ts` | you change what stops a journey |
| A tired mount tires at a ride's pace and is led when spent | `tests/mount49.test.ts` | you change how mounts tire or what travel does with one |
| A vehicle that can go no further is left, travel goes on foot | `tests/leave48.test.ts` | you change what travel does with a broken or empty vehicle |
| No tap into a warned room or a trap, journeys never stop on ground that hurts | `tests/hazard48.test.ts` | you change ways out of hazards, where journeys stop, or when mending is offered |
| Riding to a trouble, a quarry or a person | `tests/ride47.test.ts` | you change what travel does while riding |
| A place's line said on coming into the area, not every step (version 47) | `tests/place47.test.ts` | you add a system line that is true of a whole area |
| Earning before sights: work here, a job near, someone hiring (version 47) | `tests/earn47.test.ts` | you add a way to earn, or change what comes before a sight |
| A step that turns aside from where a place lies says so (version 47) | `tests/aside47.test.ts` | you add a suggestion that names where a place lies |
| Words that agree: articles, plurals and mass names, in offers too (version 47) | `tests/agree47.test.ts` | you add a name that may be plural or mass, or a line built with an article |
| CI's parts: every test file and item runs in exactly one part | `tests/part.test.ts` | you change how CI splits the tests, or rename a file in `SLOW` |
| The thing a job needs, lying here, is taken first (version 48) | `tests/take48.test.ts` | you change what is offered beside a job's thing |
| Of the jobs about to run out, the nearest is the one shown and tapped (version 48) | `tests/nearest48.test.ts` | you change which job's way is shown, or what the warning names |
| A job taken on is a trade-off: whose job waits, giving one up, a job let down is news (version 48) | `tests/swap48.test.ts` | you change how many jobs a player holds, how one is given up, or what a failed job does |
| Something looked into is a situation: watch, go closer, or glimpse, each told and thanked differently (version 48) | `tests/inquiry48.test.ts` | you add a need to look into, or change how one is looked into or told |
| What you carry meets a need just stated; a cure job leads to a shop that sells one (version 48) | `tests/give48.test.ts` | you change what counts as meeting a need, or how a cure job is pointed |
| Someone out until later is not walked back to; the door says when they are back (version 48) | `tests/due48.test.ts` | you change when a job's way leads home, or how people's hours are read |
| Kin greet you as family; a troll lair's job is called trolls (version 48) | `tests/slips48.test.ts` | you change how kin greet the player, or how a job is named |
| Jobs below and in the dark: in hand leads home, a light to buy, the dark warning once in a while (version 48) | `tests/dark48.test.ts` | you change how a job below is led to, or what a player with no light is told |
| A way past something that fights to a job below (version 48) | `tests/past48.test.ts` | you change how a job below ground is led to past creatures |
| Terms carried are a situation: talk them round or sweeten the deal (version 49) | `tests/terms49.test.ts` | you change how a negotiation is settled or told |
| A job's thing kept: no sale, no wrong hand-over; once in hand below, the way up (version 49) | `tests/kept49.test.ts` | you add an offer that gives or sells something carried, or change how a job below leads home |
| An empty camp is a choice: go now, or search it and maybe be cut short (version 50) | `tests/empty50.test.ts` | you change how a captive found unguarded is freed |
| The right thing for a need; accept takes the need just stated (version 50) | `tests/match50.test.ts` | you change what meets a fetch or repair, or how accept picks the need |
| Jobs offered with time to spare beside the jobs already taken on (version 50) | `tests/tight50.test.ts` | you change when a job is offered, or how its time is weighed |
| A cure job leads to a town that sells a cure, and isn't tapped when none is near (version 50) | `tests/curetown50.test.ts` | you change how a cure job is pointed or offered, or what shops sell cures |
| A way in that lies in a hazard, or a level ringed by warnings, sets a trouble below aside (version 50) | `tests/ringed50.test.ts` | you change how a trouble below is led to, or what the warned way says |
| Small slips in jobs: a watch warned at its house, the job count, a parcel sent back (version 50) | `tests/slips50.test.ts` | you change what happens to a job's carried thing when it ends, or how jobs are counted or warned |
| The way to a locked door's key keeps to its side, and a guarded key sets the job aside (version 50) | `tests/keyway50.test.ts` | you change how a key or a locked door below is led to |
| The tap curator: two taps a turn, stakes first, the home circuit, acts, canvassing, the next road, press on, scenes, the rival's doings (version 51) | `tests/curator51.test.ts` | you change what a tapper is offered, the circuit, an act, a scene or a destiny's road |
| Tap play, phase 3: journeys that stop once, delves, decks of scenes for every destiny, the cast's wants, arrivals with something waiting (version 51) | `tests/curator51-phase3.test.ts` | you add a deck, a kind of want, an encounter on the way, or change what a trip or a delve does |
| Tap play, phase 3b: people who come to you in town, job sites, one journey to a job (version 51) | `tests/curator51-visits.test.ts` | you add a visit, a site scene, or change what a wait in town brings |
| The slips of check 51d: culls counted, visitors of their own town, scenes once a town, home and the found led home first (version 51) | `tests/check51d.test.ts` | you change who visits, how a cull counts, or what an evening or a found person offers |
| Visitors who travel and are never in two places; typed words that do what taps do (version 51) | `tests/visit51.test.ts` | you change how a visitor comes or goes, or add a rule that reads what the player just did |
| The storyteller: opt-in, off unchanged, spacing, no world writes, typed parity (version 51) | `tests/story51.test.ts` | you add a beat a system begins by itself, or change what the storyteller reads or lets |
| The slips of check 51f: answers kept, lessons rested, tracks at an empty lair, news about a place, wares once a while, one stair for two jobs (version 51) | `tests/check51f.test.ts` | you change what a lineage run with the storyteller on is offered after a talk, at a lair, below ground or at night |
| Journeys that stop only for real decisions, renown steps that name their song, tales told where unsung (version 51) | `tests/fun51.test.ts` | you change what stops a journey, what is contraband, or how a song or boast is chosen |
| Below ground without going round: signs forgotten once a trap is dealt with, the way up kept (version 51) | `tests/below51.test.ts` | you change trap signs, or what a player below ground with nothing new is offered |
| Names apart: neighbouring regions never nearly share a name, in new worlds only (version 51) | `tests/names51.test.ts` | you change how regions are named, or read a region's name without looking at it |
| Landmarks with a use: news at a well, lore on standing stones, a cabin, a climb, sights offered only for what they hold (version 51) | `tests/landmarks51.test.ts` | you add a kind of site, or change when a sight is offered |
| A masterwork that is rare and named: the plan and a good day's hand, names by form, rough and fine shown, jobs as subjects (version 51) | `tests/masterwork51.test.ts` | you change how a masterwork is made or named, or add an art form |
| A trade in the field: ply out of town, jobs that teach their skill, ranks as trials with a named master, pay by rank (version 51) | `tests/field51.test.ts` | you change how a trade is practised or ranked, or add a type of need |
| Wealth as trade: where a crate sells and for how much more, what a run made, runs and buyers offered (version 51) | `tests/runs51.test.ts` | you change freight, or what a town pays for a good |
| Richer fights: cover for a dodge, a thing thrown to spoil a big move, backing off without a blow (version 51) | `tests/ground51.test.ts` | you change how a fight's moves are answered, or add a biome a fight can happen in |
| Fun across 5,000 turns: a home country that grows, finished work in the squares, kin who know you, chapters, paying for work (version 51) | `tests/fun5000.test.ts` | you change the circuit, the cast's wants, what a destiny counts after it is reached, or add a way to spend coin |
| The last slips of the 5,000-turn run: no way into a town shut against your sickness, refuel only with fuel, ways round every creature (version 51) | `tests/fixes5000.test.ts` | you add a rule that turns a player back at a room's edge, change what an empty vehicle says, or how a journey goes round creatures |
| Toward a 10 over 5,000 turns: a chosen road paced, the realm's troubles, great works, favours, delves, more wants, kin, quieter waits and signs, news that comes (version 51) | `tests/stakes51.test.ts` | you change what a late game offers, a trouble, a work, a favour, a delve, a want's kind, the family, or what is said again |
| Toward a 10, the second plan: ways to help, a ruler's troubles, the purse and size-ups said less, an heir who works, the year's scenes (version 51) | `tests/choices51.test.ts` | you change a want's door scene, a ruled realm, what is said again, the family or a seasonal deck |
| Round 33: help that can fail, the rival stepping in, towns' leans, ties that end, the heir's question, a spouse who remembers (version 51) | `tests/round33.test.ts` | you change what a choice at a want, a tie, the heir's door or a judgement leads to, or what the family says |
| Round 33's bugs: warned rings, led mounts, graves below, hoards, contested choosings, crownings after fights, apprentices of age | `tests/bugs33.test.ts` | you change these |
| Fun recovery: a grudge that goes only so deep, the court's word once a day (version 51) | `tests/recovery51.test.ts` | you change how a realm or faction weighs deeds, or what a court says about standing |
| Round 41's slips: plural things and sentence starts in scenes, a day at home by town name, diagonal back and forth found | `tests/round41.test.ts` | you add a phrase with `{thing}`, or change what the automatic checks count as a move |
| Fork test: branches per answer, replay checked, what differs | `tests/fork.test.ts` | you change the tapper, the sim's recording, or what a branch measures |
| Blind scoring kit: neutral names, scrubbed headers, brief, key apart | `tests/blind.test.ts` | you change the transcript header or the scorer's brief |
| A late spine: stages, rally, shelter, the source handed to the delve, lost or won (version 51) | `tests/spine51.test.ts` | you change the spine, delves or leans |
| Wounds, sure kills passed by, harder bounties, bare hands, disarms that fail (version 51) | `tests/teeth51.test.ts` | you change mending, trip hunts, bounties or traps |
| Sessions for real people: a card after a break, jobs that wait, no card without one (version 51) | `tests/away51.test.ts` | you add anything that runs out on the world clock, or change what a return says |
| The chooser bot: other taps than the first, bored by repeats | `tests/chooser.test.ts` | you change the chooser or the tapper |
| A day with a shape and a novelty budget: the morning's choices, the day's way, visitors held, the evening (version 51) | `tests/day51.test.ts` | you add a kind of plan, or change what a morning offers or how its choices are ordered |
| Storylines that can fail, a holding that grows and pays, one tap between home towns, expeditions (version 51) | `tests/core51.test.ts` | you change a want's stages, a holding, the road between home towns, or add a placed scene |
| Round 36's slips: the first blow weighed, no strike into a big move badly hurt, heading back up (version 51) | `tests/round36.test.ts` | you change how a fight's odds or its answers are worked out, or what is offered below ground |
| The content and travel round: travellers met on the road, expeditions to new genres, storylines drawn from ten, twelve kinds of tie, forty cases to judge, traps ten times over, creatures in cousins, more wordings for the lines said most (version 51) | `tests/content1.test.ts` | you change who stops a trip, where expeditions and the home country reach, or add a want kind or a storyline variant |
| Playtest runs | `tests/playtest.test.ts` | you change how playtest runs are chosen or recorded |
| Automatic checks over playtest runs | `tests/runcheck.test.ts` | you add a check or change the transcript format |
| Sample review: the checks' helpers | `tests/review.test.ts` | you add or change a check in `tools/review.ts`, or one cried wolf |

**Simulated play runner** (`tools/sim.ts`, `npm run sim`): bots play many turns headless, in-process or over
HTTP (`--http`). After every turn and every 25 turns it checks invariants: no crash, no broken text,
coordinates in bounds, conservation, nothing in two places, a save reloads to the same world, delta ids
unique, and world stats in sane ranges.

- **Add a scenario**: a JSON file in `tests/sim/scenarios/` (see the README there). Add one for every new verb
  and every bug fixed.
- **Add a bot**: a function `(state) => command` in `tools/sim.ts`, listed in `BOTS` (the adventurer's brain lives in
  `engine/brain.ts`, because the server plays it too). Bots now: explorer,
  hoarder, chaos, guided (text only, follows tips and taps suggestions), talker (asks people everything),
  crafter (tries every action rule), fighter, trader (finds shops and trades), quester (takes on needs),
  survivor (eats, drinks, sleeps, makes), worker (takes jobs), thief (sneaks and steals), pilgrim (follows roads), mage (powers, gods, wishes, portals), settler (builds and
  farms), rider (buys a mount and travels), courtier (identity, companions, lore and the throne), engineer (machines and
  producers), banker (banks, debt, fences, war and seers), keeper (breeding, bindings, vessels, age and songs), social (talk,
  parties, guilds, trades, letters), duellist (pvp and duels) and delver (asks the way to dungeons, goes down, unlocks
  doors) and adventurer (goal-driven: keeps watered and fed, steps out of hazards, finds a town, works, learns a way,
  meets needs, buys a light and goes down). Runs report the deepest level reached and the goals reached (`GOALS`:
  journal kinds that mark a step up, plus 100 coin); add a journal kind there when you add a new step up. `state.memo` keeps a bot's notes between turns;
  `state.me` and `state.others` name the players in a shared world.
- **A crowd** (`simulateCrowd`, `npm run sim -- --crowd N`): many bots in one shared world taking turns, checked
  for conservation, unique ids, bounds and that a reload shows every player the same room.
- **Add an invariant**: a check in `checkTurn` (every turn) or `checkWorld` (periodic), with a message that
  says what broke. Economy and politics invariants go here as those systems arrive.
- CI runs scenarios and every bot on two seeds; `ALLQUERY_SIM_TURNS` and `ALLQUERY_SWEEP` raise the counts.

## Recipes

Step-by-step guides in `recipes/`: `add-psionics.md` (the model recipe), `add-genre.md`, `add-system.md`,
`add-setpiece.md`, `add-content.md` (things, places, verbs, actions, creatures, dialogue lines). Follow them;
improve them when you find a gap.

## Every change

1. Follow the recipe. 2. Gate what changes play or generation at the **open version**: one above the newest
`## Generator vN` heading in CHANGELOG.md (all fixes between two test passes share it; never bump past it, and never
pick "current version + 1" from the packs, which a fix already merged may have raised). New content goes in a new pack
file with `since` = the open version (only if it changes generation). 3. `npm run lock` and `npm run wiki`.
4. `npm run check`. 5. Don't run `npm run snapshots:add` and don't edit CHANGELOG.md: add a fragment,
`changes/<branch>.md` (see changes/README.md), naming the issues it closes. 6. Remove what you finished from GAPS.md;
add what you found.

**At the start of each test pass** (the tester only): `npm run release -- "<one line>"` folds the fragments into
CHANGELOG.md under the open version's heading (adding a one-phrase pack at that `since` if no fix added one, so the
gates take effect), then `npm run lock`, `npm run wiki`, `npm run snapshots:add`, and test that commit.

**CI**: pull requests run the Linux tests and the browser hash check only; the Windows tests run after a merge to main,
and a failure there is filed as an issue. Fix pull requests use auto-merge and move on.
The Linux tests run in six parts side by side (`ALLQUERY_PART=<i>/<n>`, tools/part.ts): each test file runs in one part,
placed by how long it took (`SLOW`; add a file there when it grows slow), and the files in `SPLIT` (snapshots, sim) run in
every part and keep their share through `mine()`, as `npm run sim` does. The check that gates merges is still
"Test on ubuntu-latest": it passes only when every part and the server job did. A new test that loops over many items
in one file can take its share the same way. With no part set, everything runs.

## Research must-haves (from the research doc): where they stand

| Must-have | Stage 1 |
|---|---|
| Secret generation layer with a server-held key | **Done**: `engine/secrets.ts`, SEARCH caches, tests |
| Integer addresses with stated bounds | **Done**: `engine/coords.ts`, edge exits, golden corners |
| People by id, names at read time | **Done**: `ident` deltas, ids in history |
| A key per person for erasure | **Done**: a key per character, sealed player text (`engine/seal.ts`), `/api/erase` |
| Shared-world time: server clock, durations, time dilation | **Partly**: server clock done, busy regions pace commands with a budget sized to the server; durations and true time dilation not built |
| Conservation and anti-duplication | **Done**: atomic transfers, unique delta ids, faucet registry, a money ledger with faucets and sinks, nightly reconciliation (`npm run reconcile`) |
| Kill switches | **Done**: `ALLQUERY_DISABLE` turns verbs or effects off |
| Moderation of player text | **Done** for carvings and names, plus REPORT; chat moderation comes with chat |
| Operator tools with an audit log | **Done**: a CLI (`server/operator.ts`) and a live web console on running shared worlds (`server/console.ts`, `/operator.html`): inspect, players, recent deltas, revert (delta, player, since a time), moderate, freeze, move, live events, gaps, economy, audit |
| Structured scene messages | **Done**: `engine/protocol.ts`, with `alt` text and tappable `options` |
| Safe newcomer starts | **Done**: lawful sanctuary starts that spread out when crowded, PvP opt-in, newcomer home claims, and the guide steers newcomers toward the nearest settlement |
| Rule for shared finite things | **Done**: one store per shared world referees shop stock (`stock` on kinds), caches are per player, loot turns per party |

## Actors and the Nemesis patent

US 10,926,179 (the "Nemesis system", until about 2036, with continuations) claims a game in which an encounter
between the player and one hostile NPC changes the parameters of a second hostile NPC, and the game shows that
change. Joseph's decision: design widely around it, so that nothing here is believed to fall under its claims.
There is no review step; these rules are the design, and every session keeps to them.

1. **No knock-on from a fight.** An encounter between a player and a hostile creature or actor never changes
   the stats, rank, title, name, abilities or tier of any *other* hostile creature or actor. Fighting changes only
   in-fight state on the one fought (`hp`, `angry`, `held`, `dead`, and a party's `struck:<pid>`). A lair's next occupant is drawn fresh with
   its kind's stats.
2. **No personal memory of players.** No actor keeps a record of encounters with a player. People know players
   only through public news (`engine/rumours.ts`: the same for everyone in a region, blurred by distance and
   hidden by disguise), an opinion number (`engine/opinion.ts`) and needs met.
3. **Promotion only from the world.** Anyone rises (a tier, a throne, a title) only from world needs and events:
   vacancies, succession, needs, illness, disasters. Never because they fought, beat, killed or survived a player.
4. **No rivals on screen.** No ranking, chart or hierarchy of enemies or rivals; no taunts, scars or rematch
   hooks tied to a past fight.
5. **Hostiles don't answer deeds.** Hostile creatures never react to what a player did to other creatures.
   Ecology (`systems/ecology.ts`) counts only prey that is wary, tame or curious, never territorial or a predator.
6. **Tier is a budget.** It decides how much simulation someone gets (`budget()`), never what they are.
7. **Adventurers are players, not foes.** Characters the server plays (`server/adventurers.ts`, tier 4) never fight,
   duel, party or trade with a player, read nothing players say to them, rise only as a player does (work, needs,
   bounties on creatures, honours) and are never listed by strength. Their brain reads only their own turns.

If a feature seems to need any of these (a nemesis, a grudge, a rival who grows), it is out. `tests/tiers.test.ts`
holds a test for each rule; keep them passing and add one when you add anything that touches people or creatures.

## Decisions already made

- Play is in English only for now. Languages are an in-world concept (real and invented) for flavour and
  mechanics (`engine/lore.ts`, tongues); players aren't expected to learn them.
- No business model yet (later perhaps a subscription or cosmetics). Nothing in the game is ever sold for real
  money, and coin never connects to real money.
- **Characters start generic and are reshaped at their first reflection (stage 6, games at v6 and later).** The
  game still picks an origin, which may set race, gender and look along with background, stat leanings and
  abilities; the class starts as none. The first time the character sees themselves (a mirror, still water, any
  reflection) the player is shown what they look like and may keep it or change any of it (race, gender, physical
  attributes), told in-world as magic. Characters made before v6 keep what they have.
- **PvP is opt-in, everywhere.** No player can attack another player who hasn't opted in, in any zone, lawless
  ones included. Local law can still punish PvP between two players who have both opted in. Stage 7's gate tests it.
- **Players talk (stage 7)**: say and shout nearby, private messages between players, party and guild channels,
  and in-world letters that reach players who are offline. All of it goes through `engine/moderation.ts`, the
  server's rate limits, and stores player ids, never names.

- TypeScript 5, Node 20+, npm, vitest, esbuild, ajv, Playwright (CI only). No runtime dependencies.
- Generator v1 is a clean start; the stage-0 prototype's worlds and saves were not carried over.
- `engine/render/pixel.ts` is ported prototype code under `@ts-nocheck` (GAPS.md).
