<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Milestones

Kind `milestones`: 7 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/milestones/core.json` | v3 | 6 | Milestones: first deeds that unlock something new. Growth is wide (abilities, tags), with height capped (a stat rises by at most 2 from milestones). |
| `packs/milestones/v8-dungeons.json` | v8 | 1 | Milestones of dungeons (generator v8). |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string |  |
| `when` | object |  |
| `unlocks` | object |  |
| `text` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [delver](milestones.md#delver) | Delver | v8 |
| [far-walker](milestones.md#far-walker) | Far walker | v3 |
| [first-blood](milestones.md#first-blood) | First blood | v3 |
| [good-neighbour](milestones.md#good-neighbour) | Good neighbour | v3 |
| [maker](milestones.md#maker) | Maker | v3 |
| [monster-slayer](milestones.md#monster-slayer) | Monster slayer | v3 |
| [survivor](milestones.md#survivor) | Survivor | v3 |

<a id="delver"></a>

### delver

Since v8. Pack **dungeons** (`packs/milestones/v8-dungeons.json`).

- **word**: Delver
- **when**
  - **kind**: delve
- **unlocks**
  - **stat**: [will](stats.md#will)
- **text**: You have gone down to the bottom of a dungeon and come out of it changed.

<a id="far-walker"></a>

### far-walker

Since v3. Pack **core** (`packs/milestones/core.json`).

- **word**: Far walker
- **when**
  - **kind**: settlement
  - **min**: 3
- **unlocks**
  - **tag**: [warm](tags.md#warm)
- **text**: You have walked far enough to know how to keep warm on the road.

<a id="first-blood"></a>

### first-blood

Since v3. Pack **core** (`packs/milestones/core.json`).

- **word**: First blood
- **when**
  - **kind**: kill
- **unlocks**
  - **stat**: [body](stats.md#body)
- **text**: You have fought for your life and won.

<a id="good-neighbour"></a>

### good-neighbour

Since v3. Pack **core** (`packs/milestones/core.json`).

- **word**: Good neighbour
- **when**
  - **kind**: quest
  - **min**: 1
- **unlocks**
  - **stat**: [presence](stats.md#presence)
- **text**: Someone's life is better because you came by.

<a id="maker"></a>

### maker

Since v3. Pack **core** (`packs/milestones/core.json`).

- **word**: Maker
- **when**
  - **kind**: craft
  - **min**: 3
- **unlocks**
  - **stat**: [mind](stats.md#mind)
- **text**: Your hands have learned to make things.

<a id="monster-slayer"></a>

### monster-slayer

Since v3. Pack **core** (`packs/milestones/core.json`).

- **word**: Monster slayer
- **when**
  - **kind**: kill
  - **danger**: 3
- **unlocks**
  - **ability**: [power-strike](abilities.md#power-strike)
- **text**: You have killed something that should have killed you.

<a id="survivor"></a>

### survivor

Since v3. Pack **core** (`packs/milestones/core.json`).

- **word**: Survivor
- **when**
  - **kind**: death
- **unlocks**
  - **ability**: [second-wind](abilities.md#second-wind)
- **text**: You came back. You know now how to keep going.
