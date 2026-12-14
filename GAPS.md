# Gaps

What is missing or rough, newest first. Remove an item when you finish it; add what you find.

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
- **People don't remember the player** (no actor memory yet): stage 3, after the patent review question.
- **Trades are a word and a kind**: there is no buying or selling until the economy (stage 3).
- **Forces show, but do nothing**: technomancy is a line and two kinds; rules that read the force come with
  magic and tech systems.
- **Mass nouns read oddly** ("a powdery ash"); the article rules need a `mass` flag on kinds.
- **Saves grow with pins**: asking people and `where is` pin the regions they read. Small, but count it when
  log compaction arrives.

## Found in stage 1

- **Per-person erasure keys** are designed (SECURITY.md) but need accounts. Stage 7.
- **Shared worlds**: one world, many players, a server referee for shared finite things (`stock` on kinds is
  recorded but not enforced), spreading newcomers across many safe starts. Stage 7.
- **Action durations and time dilation**: the clock has a rate hook; actions don't take time yet. Stage 7.
- **Events trigger by the player's turn count**; they should trigger by world time or world state once worlds
  are shared.
- **Nightly reconciliation** of the delta log (re-run `conservation` over every save, alert on problems).
  Stage 3, with the economy.
- **Operator console**: CLI only. A live console and a web view need accounts and a running world (stage 7).
- **Mute and ignore** arrive with chat.
- **Moderation word list** is short and English-only; matching is whole words with common endings.
- **Log compaction / region snapshots**: saves grow with every delta. Fine for now; needed before big worlds.
- **Carrying capacity** is unlimited.
- **No set pieces in the core packs yet**: the mechanism works (the trial pack has one); content comes later.
- **Cross-browser golden** runs only in CI (Playwright browsers are not installed in every dev setup).
- **`engine/render/pixel.ts`** is ported prototype code under `@ts-nocheck`; type it and move its tables to
  `packs/art/`.
- **Prose tables in code**: some description phrases and the v1 finds list live in TypeScript; move them to packs
  with the same stream names.
- **Pack folders from the design doc not yet created**: cultures, abilities, origins, roles, values,
  milestones, vows, conditions, alchemy, mythos, works, economy, systems, art.
  Create each with its schema when its stage needs it.
- **Test folders from the design doc not yet created**: contention, budget, balance, economy, politics,
  empty-world, coverage, contact-sheets. Each arrives with the system it tests.
