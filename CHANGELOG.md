# Changelog

Newest first. Every generator version gets a heading of the form `## Generator vN`; a test checks this.
Engine changes that do not change what the world generates go under **Unreleased engine**.

## Generator v1

The first generator of the TypeScript engine (stage 1). Worlds are opened by seed; every region is pinned to
the generator version that first drew it.

- Terrain, biomes, sites, landmarks, rooms, things and creatures from the core packs.
- Named random streams for every system; stream names in v1 are frozen.
- Public layer from the seed, secret layer from the server key (hidden caches found by `search`).
- Golden hashes in `tests/golden/v1.json`, observed-state snapshots in `tests/snapshots/v1.json`.

The stage-0 prototype's worlds and saves are not carried over: v1 is a clean start.
