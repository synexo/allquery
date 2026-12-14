# Changelog

Newest first. Every generator version gets a heading of the form `## Generator vN`; a test checks this.
Engine changes that do not change what the world generates go under **Unreleased engine**.

## Generator v2

Stage 2: world depth, the first genre blend and play for everyone. Regions pinned at v1 look exactly as before
(the v1 snapshots and golden hashes still pass); everything below appears only in regions first seen at v2.

- Genre axes: eight noise fields (tech, magic, divinity, decay, order, strangeness, sea, scale) on their own
  streams (`genre/axis/<name>`), blended into genres from `packs/genres` (the wild, high fantasy, post-apocalypse).
- Settlements per region (`settlement/*` streams), roads between neighbouring settlements, genre finds
  (`find:<genre>`), forces where genres meet (`force:<id>`, `packs/forces`), atmosphere lines (`genre/<room>/air`).
- A landmark index per region (settlements, landmarks, water, history) that `where is`, people and books read.
- Deep history once per world (`history/<id>/*`), each kind of event on its own stream.
- People with a role, a job, a home and a range of knowing (`packs/people`); dialogue grammar for ask about.
- Things as tags and properties: materials imply tags, states change them; verbs as rules over tags
  (`packs/actions`: burn, cut, break, light, douse, fill, empty). Books, map scraps, waystones and terminals
  are written from real facts and teach the places they name.
- Golden hashes in `tests/golden/v2.json`, snapshots in `tests/snapshots/v2.json`.

## Generator v1

The first generator of the TypeScript engine (stage 1). Worlds are opened by seed; every region is pinned to
the generator version that first drew it.

- Terrain, biomes, sites, landmarks, rooms, things and creatures from the core packs.
- Named random streams for every system; stream names in v1 are frozen.
- Public layer from the seed, secret layer from the server key (hidden caches found by `search`).
- Golden hashes in `tests/golden/v1.json`, observed-state snapshots in `tests/snapshots/v1.json`.

The stage-0 prototype's worlds and saves are not carried over: v1 is a clean start.
