# Gaps

What is missing or rough, newest first. Remove an item when you finish it; add what you find.

## Found in stage 1

- **Per-person erasure keys** are designed (SECURITY.md) but need accounts. Stage 7.
- **Shared worlds**: one world, many players, a server referee for shared finite things (`stock` on kinds is
  recorded but not enforced), spreading newcomers across many safe starts. Stage 7.
- **Action durations and time dilation**: the clock has a rate hook; actions don't take time yet. Stage 7.
- **Events trigger by the player's turn count**; they should trigger by world time or world state once worlds
  are shared.
- **Nightly reconciliation** of the delta log (re-run `conservation` over every save, alert on problems).
  Stage 3, with the economy.
- **Operator console**: CLI only (inspect, revert, moderate, revert a player, reports). Live console with
  freeze, move, live events and a web view: stage 2.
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
- **Screen-reader mode and accessibility tests**: stage 2.
- **Pack folders from the design doc not yet created**: genres, cultures, actions, abilities, origins, roles,
  values, milestones, vows, conditions, alchemy, dialogue, history, mythos, works, economy, systems, art.
  Create each with its schema when its stage needs it.
- **Test folders from the design doc not yet created**: contention, salience, budget, balance, economy, politics,
  empty-world, coverage, contact-sheets, accessibility. Each arrives with the system it tests.
