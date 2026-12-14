<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Portals

Kind `portals`: 5 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/portals/core.json` | v5 | 5 | Portals (version 5): a structure with two addresses. The far end is a hash of the portal id, so it is the same for every player; leads limits it to places of those genres. The far side is drawn the first time anyone steps through. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `kind` | string |  |
| `genres` | list of strings |  |
| `chance` | number |  |
| `leads` | list of strings |  |
| `cost` | object |  |
| `line` | string |  |
| `arrive` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [fairy-ring](portals.md#fairy-ring) |  | v5 |
| [jump-pad](portals.md#jump-pad) |  | v5 |
| [rift-gate](portals.md#rift-gate) |  | v5 |
| [storm-drain](portals.md#storm-drain) |  | v5 |
| [wormhole](portals.md#wormhole) |  | v5 |

<a id="fairy-ring"></a>

### fairy-ring

Since v5. Pack **core** (`packs/portals/core.json`).

- **kind**: [fairy ring](kinds.md#fairy-ring)
- **genres**: [wild](genres.md#wild), [high-fantasy](genres.md#high-fantasy), [mythology](genres.md#mythology), [supernatural](genres.md#supernatural), [solarpunk](genres.md#solarpunk)
- **chance**: 0.2
- **cost**
  - **source**: [mana](sources.md#mana)
  - **amount**: 2
- **line**: A ring of pale mushrooms stands in the grass. The air inside it shimmers.
- **arrive**: You step out of a ring of mushrooms, dizzy, into a different light.

<a id="jump-pad"></a>

### jump-pad

Since v5. Pack **core** (`packs/portals/core.json`).

- **kind**: [jump pad](kinds.md#jump-pad)
- **genres**: [space-opera](genres.md#space-opera), [cyberpunk](genres.md#cyberpunk), [robots](genres.md#robots), [utopia](genres.md#utopia)
- **chance**: 0.2
- **cost**
  - **source**: [charge](sources.md#charge)
  - **amount**: 2
- **line**: A round pad set into the ground glows with a slow pulse, waiting for someone to stand on it.
- **arrive**: The world blinks white, and you are somewhere else entirely.

<a id="rift-gate"></a>

### rift-gate

Since v5. Pack **core** (`packs/portals/core.json`).

- **kind**: [rift gate](kinds.md#rift-gate)
- **genres**: [high-fantasy](genres.md#high-fantasy), [sword-sorcery](genres.md#sword-sorcery), [mythology](genres.md#mythology)
- **chance**: 0.15
- **leads**: cyberpunk, space-opera, robots, steampunk
- **cost**
  - **source**: [mana](sources.md#mana)
  - **amount**: 3
- **line**: Two standing stones lean together, and between them hangs a crack of cold blue light. Strange hums come through it.
- **arrive**: You fall through blue light and land hard. Somewhere, a machine is humming.

<a id="storm-drain"></a>

### storm-drain

Since v5. Pack **core** (`packs/portals/core.json`).

- **kind**: [storm drain](kinds.md#storm-drain)
- **genres**: [post-apocalypse](genres.md#post-apocalypse), [cyberpunk](genres.md#cyberpunk), [steampunk](genres.md#steampunk)
- **chance**: 0.12
- **leads**: steampunk, weird-west, post-apocalypse
- **line**: A rusted grate covers an old storm drain. Warm air rises from it, smelling of coal smoke from long ago.
- **arrive**: You climb out of a drain into air that smells of coal and horses.

<a id="wormhole"></a>

### wormhole

Since v5. Pack **core** (`packs/portals/core.json`).

- **kind**: [wormhole](kinds.md#wormhole)
- **genres**: [space-opera](genres.md#space-opera), [nuclear-wastes](genres.md#nuclear-wastes), [weird-west](genres.md#weird-west)
- **chance**: 0.1
- **leads**: pirates, mythology, weird-west, sword-sorcery
- **line**: The air folds in on itself here: a slow whirlpool of starlight hangs a foot off the ground.
- **arrive**: You tumble out of the dark between stars, into a place that smells of old times.
