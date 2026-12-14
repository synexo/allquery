<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Structures

Kind `structures`: 12 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/structures/core.json` | v5 | 6 | Building (version 5): a structure is a rule over tags and counts, built from what you carry and what lies here. The build is one spawn that names its materials, which go into the structure. Homes belong to their builder. |
| `packs/structures/v6-machines.json` | v6 | 6 | Machines to build (version 6): each is a structure whose kind carries a machine entry that systems/machines.ts reads. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `makes` | string |  |
| `needs` | list |  |
| `tool` | list of strings |  |
| `home` | boolean |  |
| `genres` | list of strings |  |
| `text` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [cottage](structures.md#cottage) |  | v5 |
| [hut](structures.md#hut) |  | v5 |
| [lamp-post](structures.md#lamp-post) |  | v6 |
| [lean-to](structures.md#lean-to) |  | v5 |
| [ley-stone](structures.md#ley-stone) |  | v6 |
| [prefab dome](structures.md#prefab-dome) |  | v5 |
| [pump](structures.md#pump) |  | v6 |
| [scrap shack](structures.md#scrap-shack) |  | v5 |
| [sun-panel](structures.md#sun-panel) |  | v6 |
| [water-wheel](structures.md#water-wheel) |  | v6 |
| [windmill](structures.md#windmill) |  | v6 |
| [workbench](structures.md#workbench) |  | v5 |

<a id="cottage"></a>

### cottage

Since v5. Pack **core** (`packs/structures/core.json`).

- **makes**: [cottage](kinds.md#cottage)
- **needs**
  - **tags**: [stone](tags.md#stone); **count**: 6
  - **tags**: [wood](tags.md#wood); **count**: 2
- **text**: Stone by stone you raise four walls and lay a roof across them. The cottage is yours.
- **home**: true

<a id="hut"></a>

### hut

Since v5. Pack **core** (`packs/structures/core.json`).

- **makes**: [hut](kinds.md#hut)
- **needs**
  - **tags**: [wood](tags.md#wood); **count**: 6
  - **tags**: [hide](tags.md#hide); **count**: 2
- **text**: You raise poles, lash them and stretch hides over them. The hut is yours.
- **tool**: sharp
- **home**: true

<a id="lamp-post"></a>

### lamp-post

Since v6. Pack **core** (`packs/structures/v6-machines.json`).

- **makes**: [lamp post](kinds.md#lamp-post)
- **needs**
  - **tags**: [metal](tags.md#metal); **count**: 2
  - **tags**: [glass](tags.md#glass); **count**: 1
- **text**: You raise the post and set the lamp on it. It waits for power.
- **machine**: true

<a id="lean-to"></a>

### lean-to

Since v5. Pack **core** (`packs/structures/core.json`).

- **makes**: [lean-to](kinds.md#lean-to)
- **needs**
  - **tags**: [wood](tags.md#wood); **count**: 4
- **text**: You prop the wood up into a rough lean-to. It will keep the rain off.

<a id="ley-stone"></a>

### ley-stone

Since v6. Pack **core** (`packs/structures/v6-machines.json`).

- **makes**: [ley stone](kinds.md#ley-stone)
- **needs**
  - **tags**: [stone](tags.md#stone); **count**: 4
- **text**: You stand the stones one on another over the line of the land. They begin to hum.
- **machine**: true

<a id="prefab-dome"></a>

### prefab dome

Since v5. Pack **core** (`packs/structures/core.json`).

- **makes**: [prefab dome](kinds.md#prefab-dome)
- **needs**
  - **tags**: [metal](tags.md#metal); **count**: 4
  - **tags**: [tech](tags.md#tech); **count**: 2
- **text**: The panels click together and the dome seals with a hiss. It is yours.
- **home**: true
- **genres**: [cyberpunk](genres.md#cyberpunk), [space-opera](genres.md#space-opera), [robots](genres.md#robots), [utopia](genres.md#utopia), [solarpunk](genres.md#solarpunk)

<a id="pump"></a>

### pump

Since v6. Pack **core** (`packs/structures/v6-machines.json`).

- **makes**: [pump](kinds.md#pump)
- **needs**
  - **tags**: [metal](tags.md#metal); **count**: 3
  - **tags**: [wood](tags.md#wood); **count**: 1
- **text**: You bore down, sink the pipe and bolt the pump over it. It waits for power.
- **machine**: true
- **tool**: sharp

<a id="scrap-shack"></a>

### scrap shack

Since v5. Pack **core** (`packs/structures/core.json`).

- **makes**: [scrap shack](kinds.md#scrap-shack)
- **needs**
  - **tags**: [metal](tags.md#metal); **count**: 6
- **text**: You bend and wire the scrap into walls and a roof. The shack is yours.
- **tool**: sharp
- **home**: true

<a id="sun-panel"></a>

### sun-panel

Since v6. Pack **core** (`packs/structures/v6-machines.json`).

- **makes**: [sun panel](kinds.md#sun-panel)
- **needs**
  - **tags**: [glass](tags.md#glass); **count**: 2
  - **tags**: [metal](tags.md#metal); **count**: 2
- **text**: You set the glass in its frame and tilt it toward the sky.
- **machine**: true

<a id="water-wheel"></a>

### water-wheel

Since v6. Pack **core** (`packs/structures/v6-machines.json`).

- **makes**: [water wheel](kinds.md#water-wheel)
- **needs**
  - **tags**: [wood](tags.md#wood); **count**: 4
  - **tags**: [metal](tags.md#metal); **count**: 1
- **text**: You set the wheel in the water and pin the shaft. The current takes it.
- **machine**: true
- **tool**: sharp

<a id="windmill"></a>

### windmill

Since v6. Pack **core** (`packs/structures/v6-machines.json`).

- **makes**: [windmill](kinds.md#windmill)
- **needs**
  - **tags**: [wood](tags.md#wood); **count**: 6
  - **tags**: [cloth](tags.md#cloth); **count**: 2
- **text**: You raise the frame, lash the sails and let the wind find them.
- **machine**: true
- **tool**: sharp

<a id="workbench"></a>

### workbench

Since v5. Pack **core** (`packs/structures/core.json`).

- **makes**: [workbench](kinds.md#workbench)
- **needs**
  - **tags**: [metal](tags.md#metal); **count**: 3
  - **tags**: [wood](tags.md#wood); **count**: 2
- **text**: You knock together a workbench. Things that need a bench can be made here now.
