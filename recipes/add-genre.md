# Recipe: add a genre

Since generator v2 a genre is part of the world, not only a costume: eight noise axes (tech, magic, divinity,
decay, order, strangeness, sea, scale) are blended into the genres in `packs/genres`, and the strongest genre
at a place decides its settlements, finds, people, roads and the air you feel there. Where two genres are
close, the place is a borderland: its air can carry the neighbouring genre, and forces (`packs/forces`) can
show where they meet. The engine is `engine/genre.ts` (axes and blend) and `engine/places.ts` (settlements,
roads, forces, history, the landmark index).

Regions already seen keep the genres of their version (`reg.at('genres', v)`), so a new genre only appears in
regions nobody has seen yet. Old regions meet it through events.

1. **The genre**: a new file `packs/genres/<id>.json`, `since` = current version + 1. Give it:
   - `axes`: the axis gains that make it strong (e.g. `{ "strangeness": 1.6, "order": -0.8 }`). A gain of 1.5
     makes the genre win clearly where that axis is high. Keep `base` low unless it should be everywhere.
   - `costumes`: the genre's words for shared ideas (currency, healer, threat, ruler, faith, light, energy,
     vessel). People read these when asked.
   - `air` and `airChance`: lines about the feel of a place. Every line should be something a player could act
     on or learn from, not decoration.
   - `finds`: kinds that turn up in the open (with a chance and optional biomes). New kinds go in a new file in
     `packs/kinds/` with tags that rules read.
   - `settlement`: chance, a name set (`packs/names/`), the word (village, holdfast...), square and street
     titles, lines, buildings, trades (each with a kind that shows the trade), the elder and residents
     (`packs/people/`).
   - `road`: a title and a line with `{dirs}`.
   - `people`: wandering people (ids in `packs/people/`), each with `knows` (regions of knowing) and lore.
2. **History**: deep-history events for the genre in `packs/history/` (each on its own stream
   `history/<id>/*`), with `words` people and books answer to.
3. **Forces**: where the new genre meets an old one, a force in `packs/forces/` with its pair, threshold, line
   and kinds.
4. **Art**: palettes and overlays under `packs/art/` (later stage). The renderer reads the scene; it never
   invents facts.
5. **Tests**: `tests/salience.test.ts` (most rooms plain, neighbouring settlements differ in something you can
   use), `tests/gate-stage2.test.ts` (a border walk reads as one place, people know only what they could),
   and the trial-pack gate. Probe the shares with a quick script over a few seeds: a genre that takes more than
   about half the world, or almost none of it, needs its gains changed before it ships.
6. Finish as in CLAUDE.md ("Every change"): lock, check, `npm run snapshots:add` after the bump, CHANGELOG.

Never change an existing genre's axes, chances or lists: that would change every v2 region. Add a new genre,
or a new entry with its own `since`.
