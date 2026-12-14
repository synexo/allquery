# Gaps

What is missing or rough, newest first. Remove an item when you finish it; add what you find.

## Found in stage 3

- **Decisions for Joseph before stage 3 ships to players**: the patent check on actor memory and promotion
  (built, off by default: `ALLQUERY_ACTOR_MEMORY`), the business model, and the stance on real-money trade.
  Nothing in the code sells anything or connects coin to real money.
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
- **The picture does not show genre, settlements or roads yet**: `alt` text does; the pixel renderer still
  draws only biome, site, things and actor (move its tables to `packs/art/` first).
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
- **Pack folders from the design doc not yet created**: cultures, conditions, alchemy, mythos, works,
  economy, systems, art (abilities, origins, roles, values, milestones and vows arrived in stage 3).
  Create each with its schema when its stage needs it.
- **Test folders from the design doc not yet created**: politics, empty-world, coverage, contact-sheets. Each
  arrives with the system it tests. (Contention, budget, balance and economy tests live in
  `tests/gate-stage3.test.ts` and `tests/power.test.ts`.)
