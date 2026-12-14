# Recipe: add a set piece

A set piece is a rare authored room that replaces an ordinary one in regions generated after it lands.

1. Add `packs/setpieces/<id>.json` (schema `schemas/setpieces.schema.json`), `since` = current version + 1:
   `id`, `title`, `line` (the room's description), `biomes` it can appear in, `chance` (≤ 0.05), `fixtures` (kinds always there) and
   `slots` (kinds that may be there, each with a chance). Example: `tests/fixtures/trial-pack/packs/setpieces/crater.json`.
2. It draws from its own stream `setpiece:<id>`, so adding it shifts nothing else. Set pieces never appear on
   sites or the start room.
3. Every thing it holds must be a kind that exists (the pack test checks references) and must be read by
   something (rule two): an examine line, a verb, a query.
4. To put it in places already seen, write an event that spawns its contents; never edit the room.
5. Tests: snapshots unchanged; a test that it appears somewhere in a sweep of new regions.
6. Finish as in CLAUDE.md ("Every change").
