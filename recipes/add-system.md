# Recipe: add a system

A system is code that reads content: verb handlers and event-effect handlers (`engine/systems.ts`).
Content (things, words, numbers) stays in packs.

1. Write `systems/<id>.ts` exporting a `System` with `id`, `description`, `actions` and/or `effects`.
   Copy `tests/fixtures/trial-pack/system.ts` for the smallest example, `systems/core.ts` for real ones.
2. Register it in `systems/index.ts`. Two systems can't handle the same verb or effect; the engine refuses.
3. Add its verbs to a new file in `packs/grammar/`. From version 3 the parser is built for the game's version,
   so a verb with `since` = N is only offered in games at N or later; give a verb that changes play the
   version its system arrives with.
4. Randomness: new named streams only, `c.world.streamFor('<id>', entity, purpose)`.
5. **Secrets (rule two)**: list which of its facts are secret in the system's doc comment and in SECURITY.md,
   and draw those from `c.secrets` (it is `null` offline without a key: handle that).
6. State changes: only through `c.record(...)` deltas. Moving a thing: `c.transfer(id, from, to)`, which
   refuses if it isn't there. Making a thing: a `spawn` delta with a `source` naming the faucet. Never
   mutate anything else.
7. Player text: always through `checkPlayerText` (engine/moderation.ts).
8. Kill switch: the system's verbs and effects can be turned off with `ALLQUERY_DISABLE`; say so in its help.
9. Money: only `pay` deltas, from a named `faucet:<name>` (with a `why`) or a player's purse, to a purse or a
   `sink:<name>`. Never mint coin any other way, and test that buying then selling loses money.
10. Time: if the system acts each turn, give it a `tick`; verbs that only read (like `status`) go in
   `TIMELESS` in engine/game.ts so reading never costs a turn.
11. Tests: unit tests for its rules, a scenario in `tests/sim/scenarios/`, and if it moves or makes things,
   an invariant in `tools/sim.ts` plus a conservation test.
12. From v4: if it shows anything in a place, add it to the picture with a `picture(ctx, art)` hook and give it a
   part; if players can do something people would talk about, call `recordDeed` and add a deed; if anything
   happens while nobody watches, compute it in closed form from the seed and the clock (see
   `engine/travellers.ts`) and add an empty-world check; new verbs need paraphrases (`packs/paraphrases/`).
13. From v5: to change what an older system does, add to its hook list (CLAUDE.md, stage 5) rather than editing
   it, and add a hook list of your own where a later system will want to reach in. If a verb word is already
   taken by an older verb (`cast` by `use`, `hack` by `cut`), take it through that verb's hook. A thing you
   make for the player is spawned where they stand and then transferred into the pack. Things that grow or wear
   over time (crops, ruin, fuel) are pure functions of the clock read when someone looks, not ticks.
14. Finish as in CLAUDE.md ("Every change").
