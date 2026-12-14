# Recipe: add content (things, places, people, verbs, actions, creatures, dialogue)

Small additions follow the same pattern as psionics, without a system.

- **A thing** (`packs/kinds/`): a new file, `since` = current version + 1 if it should appear on its own
  (use `spawn` with biomes and a chance; it draws from its own stream). Give it examine lines and tags that
  something reads. To reach visited places, add an event that spawns it.
- **A place** (`packs/sites/`, `packs/biomes/`): new entries in new files with `since` set. They appear only in
  regions first seen after the bump.
- **A person** (`packs/actors/`, `packs/actors/traits`): new roles and traits. Hidden depths for people already
  met are latent properties (`packs/latent/`), woken by events.
- **A verb** (`packs/grammar/`): words, args and a help line, plus a handler in a system and a scenario.
- **An action** (a verb with costs or durations, `packs/actions/`, later stage): the numbers go in the pack.
  Durations arrive with the shared clock (stage 7).
- **A creature body plan** (`packs/creatures/`, later stage): parts, materials and behaviours, drawn from its
  own stream, with art under `packs/art/`.
- **A dialogue grammar** (`packs/dialogue/`, later stage): lines keyed by role, trait and topic; every topic must
  be reachable from a verb.

Always: unique ids, no edits to existing entries, `npm run lock`, `npm run check`, CHANGELOG entry.
