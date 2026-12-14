# Gaps

What is missing or rough, newest first. Remove an item when you finish it; add what you find.

## Found in stage 6

- **A household's heir shows a new name only where people are read through `actorIn`** (describing the room,
  talking, asking, portraits) and in delivery needs. Older news and history that named the parent keep the
  parent's name, which is right for history but means a rumour may name someone who has since died.
- **Raiders, searches at borders and prophecies come from the public seed**: someone with the seed could foresee a
  raid or a search. Like combat rolls, they should take the key once worlds are shared (SECURITY.md).
- **Vessels carry no cargo**: hulls have a hull, a mover and guns; holds and caravans that carry goods between
  producers would let players be a link in a production chain.
- **Songs don't change standing**: a song makes a deed known further than news, but titles and faction standing
  still read only news. A song could count toward a title where news never reached.
- **Breeding is within one kind**: crossbreeds (a mule from a horse and a donkey) would need a pack of crosses.
- **The heir is the same player**: a player can't choose among children, adopt, or leave things to another
  player; that needs accounts (stage 7).

## Found in stage 5

- **Built structures don't make new rooms yet**: a hut or cottage stands in the room it was built in and gives
  shelter and a home there. The design wants new rooms with addresses like generated ones (an inside, a cellar);
  that needs a room-address scheme for player-made places.
- **Homes can't be shared or left to another player**: an owner sets open or closed, an abandoned home falls to
  ruin and can be taken, and since stage 6 a player's child inherits it. Co-owning one needs accounts (stage 7).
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
- **Epidemics spread along roads only**: travellers carry them between settlements; migrations and armies don't
  exist yet, so they can't carry disease.
- **Shop stock is still a weekly float**: merchants on the roads carry finite stock and sell it once, but a
  town's smith doesn't depend on iron arriving.
- **Wars are lines in the chronicle**: they change fortune and relations, but no army moves and no border shifts.
- **Close-ups and portraits are 48x48 and built from parts**: no hand-drawn art packs yet; contact sheets are the
  way to review a new art pack.
- **Older scenes keep the old renderer**: v1 to v3 regions draw with `engine/render/pixel.ts` so their pictures
  don't change; only v4 regions use the part kits.

## Found in stage 3

- **People never move**: schedules decide whether a person is in, not where they walk. A lost-animal quest
  finishes only when its owner is home, so field-folk can't be paid by day.
- **Needs are one at a time and one kind each** (lost animal, cull, deliver, fetch). Chains of needs, needs
  that grow from world events, and factions' needs come with politics (stage 4).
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

- **Per-person erasure keys** are designed (SECURITY.md) but need accounts. Stage 7.
- **Shared worlds**: one world, many players, a server referee for shared finite things (`stock` on kinds is
  recorded but not enforced), spreading newcomers across many safe starts. Stage 7.
- **Action durations and time dilation**: the clock has a rate hook; actions don't take time yet. Stage 7.
- **Events trigger by the player's turn count**; they should trigger by world time or world state once worlds
  are shared.
- **Operator console**: CLI only. A live console and a web view need accounts and a running world (stage 7).
- **Mute and ignore** arrive with chat.
- **Moderation word list** is short and English-only; matching is whole words with common endings.
- **Log compaction / region snapshots**: saves grow with every delta. Fine for now; needed before big worlds.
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
