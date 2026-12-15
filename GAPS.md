# Gaps

What is missing or rough, newest first. Remove an item when you finish it; add what you find.

## Found reviewing the sample pages

- **Room text contradicts itself**: crickets and flowers in snow, wet-earth smells in dry scrub, a deer "between the
  trees" in a meadow, a tideline on a still lake, and a town square that still says "a grassy hillside". Weather,
  season and biome should filter the sound and smell lines, and town text replace the biome's. These are room
  descriptions that snapshots hold, so the fix must be gated on a new generator version.
- **Genres bleed**: drones over "the street" in a deep forest, solar panels and data slates in a steampunk country.
  Urban lines belong to settlements and roads; a neighbour's lines to real borderlands. Also room text, so gated.
- **Death reads like a glitch**: the old room is printed again, then the death, then the new room.
- **Cold kills without a warning that says what to do** (the other thread's v15 work on the pace of the cold may
  cover this).
- **No sense of where to go**: three of seven sample players never see a town; the starting note talks only of water.

## Found in generator v19 (towns and the time of day)

- **Genre still bleeds outside towns**: open country next to a steampunk town can be solarpunk or utopia a step away,
  because each room reads the genre field. Towns are one genre now; the country around them is not.
- **A street's roofs are the genre's**: a culture's roof shape (`roof`) is read only by houses drawn before v19; v19
  streets take the culture's colours and pattern but the genre's roof.
- **Sinks don't keep pace with a worker who starts in town**: over two world years from a town start the worker bot
  earns about 134 coin in wages and sinks 12 (healers), so the economy test still runs from the old start. Upkeep,
  rent or food that a settled worker pays would close it.
- **The sky's hour is drawn, not said**: words still use the four phases; "late afternoon" or "the sun is low" would
  match the picture.
- **Only places first drawn at v19 get streets and the hour's sky**: worlds started earlier keep fields with houses and
  four skies near their start, by design.

## Found with adventurers and watch mode

- **The adventurer's brain dithers**: with two errands pulling different ways (hungry with nothing to eat, and a need
  to the south) it steps one way and back on alternate turns until its loop breaker sends it wandering. Watching one
  shows it. A brain that commits to one errand at a time is the next step; changing it moves the balance test's
  numbers, so measure deaths over several seeds before and after.
- **No watching offline**: the page's own engine (no server) has no adventurers; `watch` needs a server.
- **Adventurers can't be talked to**: what players say to them is dropped unread (the Nemesis rules), so `tell` gets
  no answer. A line saying they don't answer would be kinder.
- **Every adventurer starts in the culture of the region at the world's origin**, so their names sound alike.

## Found in generator v12 (armies)

- **Only wars between v12 realms raise armies**: realms first read at an older version keep coarse battles with no
  army, so a world started before v12 sees armies only on its far, newer borders.
- **Armies don't fight each other on the march, besiege towns or take ground**: they march, camp and lean a battle by
  size. A front that moves with the armies, sieges and supply lines are not built.
- **Marching skips the rooms between regions**: the column carries the player from heart to heart.

## Found before beta

- **Hazard zones are now the commonest death**: with paces of the body (v14) and of the cold (v15) the adventurer
  dies about once per 2000 turns, mostly in hazard zones (a hot zone, radiation, bitter cold, wild magic) that it walks
  into before it knows them, then of a creature or hunger. A flask or a known spring
  at the start is still worth weighing.
- **The adventurer seldom finds the outfitters**: since v16 a light and a warm thing are always for sale in every
  genre's towns, but the adventurer is usually poor and visits few shops, so over ten seeds and 4000 turns its deaths
  hardly changed (34 against 36). Hazard zones with a protection (bitter cold wants something warm) still kill it.
- **A wolf by the town keeps killing a careless player**: a player who dies wakes in the nearest town, and a creature
  lairing a few rooms away bites whoever walks past. The adventurer ignores bites; teaching it to step back or flee
  made it worse (one seed went from 6 deaths to 25 in 4000 turns), because it then walks to and fro beside the lair.
  It needs to read its own health and leave the area, not just the room.
- **Hunger is still the adventurer's most common death**: with town starts (v19) and food in every town (v20), the
  adventurer over twenty seeds of 4000 turns (s0 to s19) died about 110 times, half of them of hunger, much as on v19
  alone. It now starves out in the wild: it gathers in one region until that is picked over for the day, wanders
  within it, and asks the way to a town it doesn't reach in time. Carrying more food out of town, crossing into a
  fresh region to gather, or cooking the raw meat a kill leaves (it needs a fire and a recipe the brain doesn't yet
  look for) would help. It also buys water in towns that have a free tank.
- **Origins differ a lot in a fight**: those that add body win about 0.8 to 0.97 against danger-2 creatures with a
  spear, the rest about 0.37 (`npm run balance`). Their budgets are even (mind and presence pay off elsewhere), but a
  newcomer can't choose an origin. The first reflection could let them trade a point.
- **"an useful"**: articles go by spelling, not sound. Fixing it changes text that snapshots of seen places hold, so
  it needs a rule for how pure wording fixes may reach places already seen.

- **Bots seldom advance in free play**: in 44 runs of 6000 turns no bot took a role or finished a quest, kills were 22
  in all, most ended with 0 to 20 coin, and thirst and hunger were most deaths (most bots never look for food or
  water). Goal-driven bots and progression limits in CI are next.
- **Outbreaks are frequent**: about one per realm every two years around a start, each lasting days.
- **The wiki shows pack data, not what a world does with it.** It lists every entry and field, with each schema's
  description of a field where the schema has one; many fields have none yet, so their meaning lives in the system
  that reads them. Adding descriptions to schemas improves the wiki at once.
- **Wiki links follow field names** (`FIELD_KINDS` in tools/wiki.ts). A field that names ids of another kind under
  an unrelated name shows plain text until it gets an entry there.
- **GitHub Pages must be switched on once** in the repository's settings (Source: GitHub Actions); the workflow
  can't switch it on itself.

## Found in generator v11 (group fights)

- **Companions fight only for their owner**: a companion strikes creatures angry at its owner, not at the rest of the
  party. Letting them join the party's fight is a small change in systems/bonds.ts.
- **No bot plays as a party**: the crowd bots never invite each other, so group fights are checked by tests only.
- **Ranged allies guard as if they stood in front**: a guard doesn't care what weapon you carry.

## Found in generator v10 (peaceful roads to power)

- **The sitting ruler's weight in a choosing and the heir's answer to a suit come from the public seed**, so someone
  with the seed could foresee them (SECURITY.md). Drawing them from the key needs the chronicle to reach the secret
  layer, which it can't yet (it runs on clients and shards from the seed alone).
- **The bot reaches court but seldom earns a rank**: once it has met a need it asks after the court and walks there,
  but in six runs of 4000 turns it met a need only once or twice, so no run has yet been raised. Needs are the slow
  step; a quester's goal that seeks them out would show how long a crown takes to earn.
- **Ranks are per realm and never lost**: a knight who turns regicide keeps the title. Losing a rank for crimes
  against the realm, or when a realm is ceded in a treaty, is not built.
- **Only players stand and only players marry heirs**: no other candidate is drawn beyond the sitting ruler's weight.
  Rival candidates from the world (not tied to any player, so the Nemesis rules hold) would make choosings livelier.

## Found in generator v9 (ways to earn)

- **Bounties need light and luck**: creatures can't be seen in the dark, and a quarry roams about its lair, so a
  hunt at dusk often finds nothing. A notice that names the lair's landmark, or tracks a player can follow, would help.
- **Some weeks a town posts no bounty** (no dangerous lair within ten rooms of its square). Towns in quiet country
  never post one; a wider range for those would need its own stream.
- **The adventurer bot still earns little**: it seldom sees a quarry, so most coin is still wages.

## Found in stage 9 (generator v8)

- **Dungeons are found by asking.** People and maps point the way (the entrance is in the landmark index), but a
  dungeon's rooms are dark, so the delver bot reaches level 2 at best in 3000 turns. Since v16 every genre's towns have
  outfitters that always sell a light (packs/outfits), but towns drawn earlier still stock one only by chance.
- **A dungeon is the same for everyone**: its loot and hoard are spawned once (shared finite things); hidden caches
  are per player as before. Dungeons don't restock; a world event could refill one later.
- **Dungeon rooms have no pictures of their own yet** beyond their biome's: no marks for stairs, doors or hoards.
- **Escorts and rescues don't fight back**: whoever follows you can't be hurt or lost on the way. A travelling
  companion that can come to harm needs the companion rules (bonds) to cover people.
- **Retrievals only point to a level**, not the room: the quester has to search the whole level.

## Found in stage 8

- **Shards hold a full copy of the log.** Fine for a beta on one machine with several cores; a world bigger than
  one machine's memory needs each shard to hold only its regions' deltas plus the world's (log partitioning),
  and shards on other machines need a network transport (the transport is one small interface, ShardTransport).
- **Only write-write clashes are checked.** A batch is refused if something written meanwhile touched the same
  prop, room text or event, or broke a move, spawn or balance. A command that only read something another shard
  changed a moment before still commits (a stale read). Regions belong to one shard each, so this needs two
  players on two shards acting on one shared thing (a realm's throne, a guild) in the same instant.
- **The world's main thread checks every batch.** It does no game work, but every command still passes through
  it; past a few hundred commands a second it is the limit.
- **A refused command rebuilds its shard's copy** from the log (cheap now, slow for a huge world). Rare in play.
- **Party members on other shards don't show in `fellows`' recent lines**, and `who here` sees players on other
  shards only within INTEREST_ROOMS (enough for every shout).
- **Hot reload brings packs only.** New code (a new system or verb handler) still needs a restart; packs that only
  add content need none. The web page keeps its own packs until it is reloaded (it says so in the console), so a
  new art kit shows only after a page reload.
- **The apps aren't in stores**: `clients/app` builds them with Capacitor, but signing and store listings are
  Joseph's to do, and the app icon is a small SVG (stores want PNGs).
- **Busy regions still slow by pacing** (now sized to the server), not by slowing world time there.

## Found in stage 7

- **A shared world's whole log is held in memory** while it is loaded (saves are appended and compacted, see
  server/worldstore.ts). A very big world would want the log split by region and regions loaded as players reach
  them; the store's files are the place to start.
- **Decay and the litter limit scan the whole log** each tick or drop. An index of dropped things by owner and
  region would make them cheap.
- **Duel challenges and trade windows live in memory**: a server restart forgets an open challenge or trade (nothing
  moves until it is accepted, so nothing is lost).
- **Busy places slow by pacing commands**, not by slowing world time there; time dilation (SECURITY.md, the research
  doc) still applies to the whole world.
- **Hostile creatures' fights still roll from the public seed**, like raiders and disasters (stage 6 note).
- **An account is a bearer token in the browser, with a recovery code** (shown once when it is made; `recovery code`
  shows a new one, `recover <code>` takes the account up on another device). There is no password or email: a player
  who loses both the browser's storage and the code loses the characters, and nothing lets an operator restore them.
  A device list (see which devices hold the account, sign one out) would need more than one token per account.
- **Erasure covers names, carvings, place names and letters**: guild names and petitions stay as written, and an
  operator should moderate them on request.

## Found in stage 6

- **A household's heir shows a new name only where people are read through `actorIn`** (describing the room,
  talking, asking, portraits) and in delivery needs. Older news and history that named the parent keep the
  parent's name, which is right for history but means a rumour may name someone who has since died.
- **Raiders, searches at borders and prophecies come from the public seed**: someone with the seed could foresee a
  raid or a search. Like combat rolls, they should take the key once worlds are shared (SECURITY.md).
- **Freight is one crate per good**: a crate counts as one working source for the stores' buffer whatever is in it,
  and no caravan of people's own (hired drivers, a wagon train) carries freight while the player is away. Raiders
  don't know a hold is full, and a sunk vessel doesn't lose its crates.
- **Songs don't change standing**: a song makes a deed known further than news, but titles and faction standing
  still read only news. A song could count toward a title where news never reached.
- **Breeding is within one kind**: crossbreeds (a mule from a horse and a donkey) would need a pack of crosses.
- **The heir is the same player**: a player can't choose among children, adopt, or leave things to another
  player. Accounts now exist (stage 7), so this is a matter of rules.

## Found in stage 5

- **Built structures don't make new rooms yet**: a hut or cottage stands in the room it was built in and gives
  shelter and a home there. The design wants new rooms with addresses like generated ones (an inside, a cellar);
  that needs a room-address scheme for player-made places.
- **A home has one owner**: keys (stage 14) let others shelter and keep it up, and an owner can hand it over, but
  two players can't own it together, a keyholder can't store things there safe from others, and a town house takes no
  keys.
- **The intent model is near its floor**: held-out accuracy is about 41% first guess against a 40% test floor.
  New verbs whose wording overlaps old ones (take, give, sell) can tip it; more paraphrases for the most missed verbs
  (`npm run intent -- --check`) would give room.
- **The food web is a short list**: predators name what they eat by id or tag (`packs/foodweb`), and over-hunting
  brings them to town for a week. Prey numbers don't recover or crash over seasons, and herbivores don't eat crops.
- **Disasters come from the public seed**: anyone with the seed can foresee next season's flood. Draw it from the
  key once worlds are shared (SECURITY.md).
- **Transports don't carry other people**: a mount carries its rider only.
- **Travel is a jump**: `travel` moves you to a known place within reach at once, burning fuel or stamina; the
  rooms between aren't visited, so nothing on the way can stop you.

## Found in stage 4

- **The intent model is modest**: on paraphrases it was not trained on, its first guess is right about half the
  time and the right verb is in its first three about 60% of the time (`npm run intent -- --check`). It is a
  helper behind the advisor, never the parser. More paraphrases per verb (look, inventory, wait, drop and help
  are missed most) raise it; "please" and other politeness are not filler yet.
- **The registry overwrites any field called `order`** with load order (`engine/packs.ts`), so `guide` steps and
  `seasons` sort by where they sit in the file, and a pack can't put a step between two existing ones. Laws use
  `minOrder` for this reason. Rename those fields with a new version gate, or keep the load order field elsewhere.
- **Epidemics spread along roads only**: travellers carry them between settlements; armies march (v12) but don't
  carry disease yet, and migrations don't exist.
- **Shop stock is still a weekly float**: merchants on the roads carry finite stock and sell it once, but a
  town's smith doesn't depend on iron arriving.
- **Close-ups and portraits are 48x48 and built from parts**: no hand-drawn art packs yet; contact sheets are the
  way to review a new art pack.
- **Older scenes keep the old renderer**: v1 to v3 regions draw with `engine/render/pixel.ts` so their pictures
  don't change; only v4 regions use the part kits.

## Found in stage 3

- **People never move**: schedules decide whether a person is in, not where they walk. A lost-animal quest
  finishes only when its owner is home, so field-folk can't be paid by day.
- **Needs are one at a time per person.** Version 8 adds many kinds and chains (`then`); needs that grow from world
  events and factions' needs are still to come.
- **Shops restock weekly from a float**, with no supply chain: what a smith sells doesn't depend on iron
  reaching the town. Trade routes come with the economy's second pass.
- **Creatures don't breed, migrate or starve**; a lair's population comes back on a timer.
- **Combat is one on one at a time** (the strongest two hostile creatures act each turn); no groups, no
  allies, no positioning.
- **Bots rarely finish quests in free play**: the quester takes them on; the gate test proves one finished.
  A smarter quester (follow the animal, find the lair) would catch more.
- **Set pieces are genre-blind**: a hunters' camp can appear in any genre's woods. Set pieces need `genres`.
- **Combat rolls are public**: drawn from the seed and the turn, so someone with the seed could foresee them.
  Fine alone; in shared worlds rolls should also take the server key (SECURITY.md).
- **Weather has no effect on creatures or prices** yet.
- **Older kinds aren't mass nouns** ("a powdery ash"): `mass` is on the v3 kinds only, because changing how a
  v1 or v2 room reads would break its snapshot. An in-world event could bring new wording to old places.

## Found in stage 2

- **Other languages**: undecided (a decision for Joseph). Everything is English; all player-facing words are
  in packs (`packs/text`, `packs/grammar`, genre lines), so a language would be a set of packs plus a parser
  per language. Nothing is built for it yet.
- **Web client accessibility is untested in a real browser in CI**: settings, alt text and suggestion taps
  are covered through the protocol and the text-only bot, not with a screen reader or axe checks.
- **History events are one line each**: no causes, no named people who live on, no places renamed by them.
  Deep history grows with cultures (stage 4).
- **Forces show, but do nothing**: technomancy is a line and two kinds; rules that read the force come with
  magic and tech systems.
- **Saves grow with pins**: asking people and `where is` pin the regions they read. Small, but count it when
  log compaction arrives.

## Found in stage 1

- **Action durations and time dilation**: the clock has a rate hook; actions don't take time yet. Stage 7.
- **Events trigger by the player's turn count**; they should trigger by world time or world state once worlds
  are shared.
- **Operator console**: the live console (`/operator.html`) works on shared worlds; single-player sessions still need
  the command line with the server stopped. Each change rebuilds the world as a pack reload does, which is fine for
  a few changes an hour and slow for many. There is no map view, and operators have one level of power (no
  read-only role).
- **Moderation word list** is short and English-only; matching is whole words with common endings.
- **Carrying capacity** is unlimited.
- **Cross-browser golden** runs only in CI (Playwright browsers are not installed in every dev setup).
- **`engine/render/pixel.ts`** is ported prototype code under `@ts-nocheck`; type it and move its tables to
  `packs/art/`.
- **Prose tables in code**: some description phrases and the v1 finds list live in TypeScript; move them to packs
  with the same stream names.
- **Pack folders from the design doc not yet created**: conditions, alchemy, mythos, works, economy, systems
  (cultures arrived in stage 4, and art as `parts` and `palettes`).
  Create each with its schema when its stage needs it.
- **Test folders from the design doc not yet created**: politics and coverage. Each arrives with the system it
  tests (empty-world and contact sheets arrived in stage 4 as `tests/emptyworld.test.ts` and `tests/art.test.ts`). (Contention, budget, balance and economy tests live in
  `tests/gate-stage3.test.ts` and `tests/power.test.ts`.)
