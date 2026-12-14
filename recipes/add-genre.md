# Recipe: add a genre

A genre is a costume over the same world: words, names, palettes and art. It never changes what exists,
only how it's described and drawn, so it can't break rule one.

1. Create `packs/genres/<genre>.json` with a schema `schemas/genres.schema.json` (first genre only): the genre
   id, which tags it costumes, and the word and name replacements.
2. Names and phrases go in new files under `packs/names/` and `packs/text/` keyed by genre. Draw them from a
   new stream `stream(S, 'genre:<id>', entity, purpose)`.
3. Art: palettes, materials and overlays under `packs/art/` (later stage). The renderer reads the structured
   scene; it never invents facts.
4. Which genre a player sees is a client or server setting, not world state; it is never a delta.
5. Tests: snapshots unchanged (genres must not alter base generation), a sweep over several seeds with the
   genre on checks no text is empty or contains `undefined`, and contact sheets once `tests/contact-sheets`
   exists.
6. Finish as in CLAUDE.md ("Every change").
