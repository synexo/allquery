# Changelog

Newest first. Every generator version gets a heading of the form `## Generator vN`; a test checks this.
Engine changes that do not change what the world generates go under **Unreleased engine**.

## Generator v3

Stage 3: core systems and actor tiers. Regions pinned at v1 or v2 look exactly as before (their snapshots and
golden hashes still pass); everything below appears only in regions first seen at v3, and in games at v3.

(Draft: filled in as stage 3 lands.)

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
- In borderlands the air can carry the neighbouring genre (`genre/<room>/air-border`).
- Golden hashes in `tests/golden/v2.json`, snapshots in `tests/snapshots/v2.json` (the walk from each start plus
  the nearest settlement square and street, road, force, borderland, wandering person and air line).

Play for everyone (engine, v2 worlds):

- The did-you-mean advisor: up to three real commands that would work here, as tappable suggestions.
- A guided first hour (`packs/guide`) whose hints fade, then stop, and that points newcomers toward people.
- `where is`, player aliases (`alias peek = look`, `unalias`), `hints on|off`, help written from the rules.
- A gap log of unmatched words, unanswered questions and missing things, for designers.
- Protocol: scenes carry `alt` (the picture in words), suggestions carry `options`. The map has a summary in words.
- Web client: settings for text size, colours (high contrast, blue and orange, light), pictures as words,
  sound cues, reduced motion and tips; suggestion buttons.
- Operators: freeze and unfreeze a player, move a player, live events in character, revert since a time, the
  gap report.
- Tests: action rules, salience and perceptual difference, the stage 2 gate (a 50-room border walk, people
  answer only what they could know, a text-only player finishes the first hour), operator tools, new bots
  (guided, talker, crafter) and invariants (no unfilled slots, every picture has words, every suggestion can
  be tapped).

## Generator v1

The first generator of the TypeScript engine (stage 1). Worlds are opened by seed; every region is pinned to
the generator version that first drew it.

- Terrain, biomes, sites, landmarks, rooms, things and creatures from the core packs.
- Named random streams for every system; stream names in v1 are frozen.
- Public layer from the seed, secret layer from the server key (hidden caches found by `search`).
- Golden hashes in `tests/golden/v1.json`, observed-state snapshots in `tests/snapshots/v1.json`.

The stage-0 prototype's worlds and saves are not carried over: v1 is a clean start.
