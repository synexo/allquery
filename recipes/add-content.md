# Recipe: add content (things, places, people, verbs, actions, creatures, dialogue)

Small additions follow the same pattern as psionics, without a system.

- **A thing** (`packs/kinds/`): a new file, `since` = current version + 1 if it should appear on its own
  (use `spawn` with biomes and a chance; it draws from its own stream). Give it examine lines and tags that
  something reads. To reach visited places, add an event that spawns it. From v4 it must be drawn: either its
  tags or material match an existing `thing` part in `packs/parts/`, or add a part (run `npm run contact` and
  look at the sheet).
- **Art** (`packs/parts/`, `packs/palettes/`, since v4): a part is a small pixel grid (`rows`, where digits are
  shades) in a `kit` (thing, fixture, roof, wall, body, beast, creature, overlay, portrait), with the `tags` or
  `kinds` it draws; a palette (`of` genre, material, biome, weather, people or map) gives the colours that
  shades are painted with. A new state that should show needs an overlay part.
- **A culture, government, law, faction, deed, rumour distortion, traveller, trap, disease, job or backstory**
  (since v4): each is data in its own folder. A deed needs `values` that factions weigh; a law names a deed
  (`act`) and a `minOrder`; a traveller kind says what it `carries` (goods, faith or news) and its lines; a disease names how it spreads
  (`transmission`), how far, its symptoms and the tags that `cure` it.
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
  From v4, also a `packs/paraphrases/` entry with at least four everyday ways to say it (`{thing}`,
  `{creature}`, `{person}`, `{dir}`, `{topic}` and `{ware}` are slots), so the advisor's intent model learns it.
  Check with `npm run intent -- "<your words>"`.
- **An action rule** (`packs/actions/`, since v2): a verb (from `packs/grammar/`), the tags the target `needs`
  and must `not` have, an optional `tool` tag and `place` tag, and an `effect`: `becomes` a kind, takes a
  `state`, and/or `yields` kinds. Everything made comes from the faucet `action:<rule id>` and conservation
  checks it. Help for the verb is written from the rules. Durations arrive with the shared clock (stage 7).
- **Stage 6 data** (since v6), each in its own folder and read by one system:
  a **producer** (`packs/producers/`: what it `makes`, what it `needs`, an `alt` for a need another good can stand
  in for) and its **good** (`packs/goods/`, with a `fallback` producer so no chain has one source); a **machine**
  (a `packs/structures/` entry with `machine: true` making a kind with a `machine` spec: `gives` and `when`, or
  `needs` and `does`); a **charter** (`packs/charters/`, one per government); a **hull** and a **raider**
  (`packs/hulls/`, `packs/raiders/`: every vehicle needs a hull, every way vehicles go needs a raider); a **nature**
  (`packs/natures/`, plus the rule in bonds.ts that reads it); a **binding** (`packs/bindings/`: a summon with a
  `power` source and `cost`, or a construct with `needs` materials); a **song form** or **drift**
  (`packs/songforms/`, `packs/drifts/`); a **seer** (`packs/seers/`, keyed by a person id) and an **omen**
  (`packs/omens/`, keyed by a kind of chronicle event). Each has a test that checks it reaches real things.
- **A creature** (`packs/creatures/`, since v3): biomes or genres, a danger band, a behaviour (grazer,
  skittish, predator, territorial, trickster), hp, attack, a damage type, resistances and what it yields
  (each yield is made once, from the faucet `kill:<id>`). Run `tests/power.test.ts`: a creature must be a fair
  fight for its danger band, and a counter must work. From v4 it needs a picture: a `creature:*` part in
  `packs/parts/` whose tags match it (`tests/art.test.ts` checks every creature is drawn).
- **A shop** (`packs/shops/`, since v3): the roles that keep it, the tags it `sells` and `buys`, what it
  makes, its weekly `float` and its open and closed lines. Prices come from `packs/values`; shops always buy
  below what they sell for.
- **A need** (`packs/needs/`, since v3): a kind of trouble a person can have. Its handler in
  `systems/quests.ts` must make it real (a real animal somewhere, a real lair, a real person) or the person
  has no need; give each new type a test that it can be finished.
- **A recipe** (`packs/recipes/`): inputs by tags, an optional tool and place, and what it makes.
- **A vow, milestone, origin, role, skill or ability** (since v3): each is data; an ability also needs a
  cost and a cooldown inside the power budget (`tests/power.test.ts`).
- **Dialogue lines** (`packs/text/dialogue.json` style, kind `phrases`): ids `dlg.*` with options and `{slots}`;
  add new options as new ids in a new file. Every line must be reachable from `ask` or `talk`, and the sim
  checks no `{slot}` is left unfilled.

Always: unique ids, no edits to existing entries, `npm run lock`, `npm run check`, CHANGELOG entry.
