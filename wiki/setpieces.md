<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Set pieces

Kind `setpieces`: 3 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/setpieces/core-v3.json` | v3 | 3 | Stage 3 set pieces: rare rooms that put the new systems in reach (a lock to pick, gear to wield, hides to work). Each one is on its own stream, so they only appear in regions first drawn at version 3 or later. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `biomes` | list of strings |  |
| `chance` | number | Per-room chance; keep set pieces rare. |
| `title` | string |  |
| `line` | string |  |
| `fixtures` | list of strings |  |
| `slots` | list of objects |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [hidden-strongbox](setpieces.md#hidden-strongbox) | A cairn of piled stones | v3 |
| [hunters-camp](setpieces.md#hunters-camp) | An abandoned camp | v3 |
| [old-battlefield](setpieces.md#old-battlefield) | An old battlefield | v3 |

<a id="hidden-strongbox"></a>

### hidden-strongbox

Since v3. Pack **core** (`packs/setpieces/core-v3.json`).

- **biomes**: [crags](biomes.md#crags), [hills](biomes.md#hills), [snow](biomes.md#snow), [shore](biomes.md#shore), [peak](biomes.md#peak)
- **chance**: 0.004
- **title**: A cairn of piled stones
- **line**: Under an overhang someone wedged an iron-bound box between two rocks and piled stones over it, not quite well enough.
- **fixtures**: [strongbox](kinds.md#strongbox)
- **slots**
  - **kinds**: [rag](kinds.md#rag), [bone](kinds.md#bone); **chance**: 0.5

<a id="hunters-camp"></a>

### hunters-camp

Since v3. Pack **core** (`packs/setpieces/core-v3.json`).

- **biomes**: [woods](biomes.md#woods), [forest](biomes.md#forest), [heath](biomes.md#heath)
- **chance**: 0.006
- **title**: An abandoned camp
- **line**: Someone made camp here and left in a hurry: a lean-to of branches half fallen in, and a ring of stones around cold ashes.
- **fixtures**: [cold hearth](kinds.md#cold-hearth)
- **slots**
  - **kinds**: [hide](kinds.md#hide), [pelt](kinds.md#pelt); **chance**: 0.7
  - **kinds**: [cord](kinds.md#cord); **chance**: 0.5
  - **kinds**: [spear](kinds.md#spear), [hunting bow](kinds.md#hunting-bow); **chance**: 0.25
  - **kinds**: [bone](kinds.md#bone); **chance**: 0.6

<a id="old-battlefield"></a>

### old-battlefield

Since v3. Pack **core** (`packs/setpieces/core-v3.json`).

- **biomes**: [meadow](biomes.md#meadow), [hills](biomes.md#hills), [heath](biomes.md#heath), [scrub](biomes.md#scrub)
- **chance**: 0.004
- **title**: An old battlefield
- **line**: Bones lie half sunk in the turf here, among rust-red shapes that were once weapons. The grass grows thin and pale.
- **fixtures**: [bone](kinds.md#bone)
- **slots**
  - **kinds**: [crude blade](kinds.md#crude-blade), [short sword](kinds.md#short-sword), [rebar club](kinds.md#rebar-club); **chance**: 0.6
  - **kinds**: [bone](kinds.md#bone); **chance**: 0.8
  - **kinds**: [chain shirt](kinds.md#chain-shirt), [leather jerkin](kinds.md#leather-jerkin); **chance**: 0.15
