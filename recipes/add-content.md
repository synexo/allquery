# Recipe: add content (things, places, people, verbs, actions, creatures, dialogue)

Small additions follow the same pattern as psionics, without a system.

- **A thing** (`packs/kinds/`): a new file, `since` = current version + 1 if it should appear on its own
  (use `spawn` with biomes and a chance; it draws from its own stream). Give it examine lines and tags that
  something reads. To reach visited places, add an event that spawns it.
- **A place** (`packs/sites/`, `packs/biomes/`): new entries in new files with `since` set. They appear only in
  regions first seen after the bump.
- **A person** (`packs/people/`, since v2): a role, a job, `knows` (how many regions around their home they
  know) and lore; list them in a genre's `people` or a settlement's `elder`/`residents`. Older v1 roles and
  traits live in `packs/actors/`. Hidden depths for people already met are latent properties
  (`packs/latent/`), woken by events.
- **A material** (`packs/materials/`): the tags it implies (wood implies flammable). A kind with that material
  gets the tags, so every rule that reads them works on it.
- **A state** (`packs/states/`): a word (lit, full), tags it adds and removes, and an examine line. Rules set
  states; the thing reads differently and other rules see the new tags.
- **A history event** (`packs/history/`): text with `{name}` and `{place}`, the genre it happens in, years and
  `words`. People, books and `where is` read it.
- **A guide step** (`packs/guide/`): an order, the verbs that finish it, a hint, and `when` (only hint where the
  room has things, writing or a person). `away` points newcomers toward people when nobody is here.
- **A verb** (`packs/grammar/`): words, args and a help line, plus a handler in a system and a scenario.
- **An action rule** (`packs/actions/`, since v2): a verb (from `packs/grammar/`), the tags the target `needs`
  and must `not` have, an optional `tool` tag and `place` tag, and an `effect`: `becomes` a kind, takes a
  `state`, and/or `yields` kinds. Everything made comes from the faucet `action:<rule id>` and conservation
  checks it. Help for the verb is written from the rules. Durations arrive with the shared clock (stage 7).
- **A creature body plan** (`packs/creatures/`, later stage): parts, materials and behaviours, drawn from its
  own stream, with art under `packs/art/`.
- **Dialogue lines** (`packs/text/dialogue.json` style, kind `phrases`): ids `dlg.*` with options and `{slots}`;
  add new options as new ids in a new file. Every line must be reachable from `ask` or `talk`, and the sim
  checks no `{slot}` is left unfilled.

Always: unique ids, no edits to existing entries, `npm run lock`, `npm run check`, CHANGELOG entry.
