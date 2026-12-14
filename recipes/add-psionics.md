# Recipe: add psionics

The model recipe for adding a whole new system to a running world. If psionics can land this way, so can
magic, cybernetics or anything else. Nobody restarts, nothing anyone has seen changes, and players watch the
change arrive through an event.

Let **N** be the current generator version (`currentVersion(registry)`); everything new here says `since: N+1`
and `requires: ["core"]` (plus any other pack it reads). Use one pack name, e.g. `"pack": "psionics"`.

Folders marked *(later stage)* don't exist yet. Create the folder with a schema in `schemas/` when you first
need it (copy an existing open schema; keep `additionalProperties` open).

## 1. Concepts: `packs/tags/psionic.json`

Tags such as `psionic`, `mind`, `psi-resonant`. Mark spoilers `secret: true` (rule two), e.g. a tag for who is
secretly a psion. Code ignores tags it doesn't know, so adding tags is always safe.

## 2. Hidden depths in people already met: `packs/latent/psi-potential.json`

```json
{ "id": "psi_potential", "appliesTo": ["actor"], "chance": 0.08,
  "awakenedText": "Something behind their eyes is listening." }
```

Every existing person rolls this from its own stream (`latent:psi_potential`), so it lands on everyone at
once without changing anything visible: it is dormant until an event awakens it. If knowing who has
potential would spoil play, draw it from the secret layer instead (`c.secrets.draw('psi', id, 'potential')`)
and say so in SECURITY.md.

## 3. The rules: `systems/psionics.ts` and `packs/systems/psi-focus.json` *(later stage)*

A system adds verb and effect handlers (recipes/add-system.md). Keep numbers (focus pool, costs, ranges) in
the pack, not the code, so they can be tuned without code changes. Draw any randomness from new named
streams: `stream(S, 'psi', entity, 'probe')`. Never reuse a core stream name.

## 4. What psions can do: `packs/abilities/psionics/` *(later stage)*

One file per ability family. Each ability names the verb that uses it, its cost and what it reads
(rule two: an ability nobody can use doesn't ship).

## 5. Who becomes a psion: `packs/roles/psion.json` and `packs/milestones/` *(later stage)*

The role, how a player takes it up, and the milestones along the way.

## 6. How it touches everything else: interaction rules

Write down (in the system and its tests) how psionics meets what exists: psionic probes against people with
`psi_potential`, shields against probes, which places resonate (`psi-resonant` tags on sites or kinds in a
*new* pack file that adds tags to new kinds; never edit an existing entry).

## 7. Genre costumes: `packs/genres/*` *(later stage)*

The same power under different names and looks per genre: "the Sight" in a fantasy genre, "psi" in science
fiction. Mechanics stay one system; only words and art change.

## 8. How it arrives: `packs/events/the-awakening.json`

```json
{ "id": "the_awakening", "trigger": { "turn": 50 },
  "message": "A pressure builds behind your eyes, then breaks. For a moment you hear many voices.",
  "effects": [ { "type": "awaken", "latent": "psi_potential" } ] }
```

This is the only way new content reaches places players have already seen. Regions nobody has seen simply
generate with psionics from the start (they pin at N+1).

## 9. Words: verbs PROBE, PUSH, SHIELD in `packs/grammar/psionics.json`

```json
{ "id": "probe", "words": ["probe", "read mind"], "args": "one", "help": "probe <someone>" }
```

Each verb needs a handler in the system, a help line, a scenario in `tests/sim/scenarios/`, and paraphrases
(`packs/paraphrases/psionics.json`, at least four each, like "look into their mind" for PROBE), so the advisor's
intent model learns the new words when the pack loads. A psion's glow is a `picture` hook and an overlay part;
reading a mind is a deed (`packs/deeds/`) that some factions frown on.

## 10. Tests

- **Snapshots unchanged**: `npm test` must pass without touching `tests/snapshots/` or `tests/golden/`.
- **Trial-style gate**: a test like `tests/trial-pack.test.ts`: open a saved world made before psionics,
  add the pack, check every seen room is unchanged, then check the awakening wakes only latent people.
- **Balance** *(tests/balance, later stage)*: psionics doesn't make other paths pointless.
- **Empty world** *(tests/empty-world)*: the system behaves when no psion exists nearby.
- **Coverage** *(tests/coverage)*: every new tag, ability and verb is read by something.
- **Secrets**: if potential is secret, prove it can't be computed from the seed (see tests/secrets.test.ts).
- **Sim**: run `npm run sim -- --turns 3000`; add a bot that uses the new verbs if they change the economy.

## 11. Finish

`npm run lock`, `npm run check`, `npm run snapshots:add` (adds v N+1 snapshots, never rewrites old ones),
a `## Generator vN+1` entry in CHANGELOG.md, and remove psionics from GAPS.md.
