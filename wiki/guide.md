<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Guided first hour

Kind `guide`: 12 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/guide/core.json` | v2 | 10 | The guided first hour: goals in order, each with a hint. Hints fade as the player learns. |
| `packs/guide/v22.json` | v22 | 1 | The first hour, version 22: once a newcomer has picked something up, show them how to see how they are (health, hunger, thirst, what they carry), so they know the numbers before they matter. |
| `packs/guide/v26.json` | v26 | 1 | The first hour, version 26: the first time a creature is in view, show a newcomer that they can hunt or fight it, and that the line under it says how the fight would go. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `order` | integer |  |
| `verbs` | list of strings |  |
| `hint` | string |  |
| `away` | string | When this step needs a person and none is here: a hint that points toward the nearest settlement. {dir} and {dist} are filled in; the settlement becomes known. |
| `after` | string | The id of the step this one comes right after. Needed because the registry overwrites order with load order. |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [ask](guide.md#ask) |  | v2 |
| [examine](guide.md#examine) |  | v2 |
| [hunt](guide.md#hunt) |  | v26 |
| [inventory](guide.md#inventory) |  | v2 |
| [locate](guide.md#locate) |  | v2 |
| [look](guide.md#look) |  | v2 |
| [map](guide.md#map) |  | v2 |
| [move](guide.md#move) |  | v2 |
| [read](guide.md#read) |  | v2 |
| [status](guide.md#status) |  | v22 |
| [take](guide.md#take) |  | v2 |
| [talk](guide.md#talk) |  | v2 |

<a id="ask"></a>

### ask

Since v2. Pack **core** (`packs/guide/core.json`).

- **order**: 7
- **verbs**: [ask](verbs.md#ask)
- **hint**: People know things about their home. Try ask about this place, or ask about water.
- **when**: actor

<a id="examine"></a>

### examine

Since v2. Pack **core** (`packs/guide/core.json`).

- **order**: 2
- **verbs**: [examine](verbs.md#examine), [read](verbs.md#read)
- **hint**: Look closer at something you notice: examine and its name, for example examine the stone.
- **when**: things

<a id="hunt"></a>

### hunt

Since v26. Pack **core** (`packs/guide/v26.json`).

- **order**: 9
- **after**: status
- **verbs**: [attack](verbs.md#attack), [shoot](verbs.md#shoot), [flee](verbs.md#flee)
- **hint**: You can hunt or fight a creature with attack, for example attack the deer. The line under it says how the fight would go; walk away if it looks too strong.
- **when**: creature

<a id="inventory"></a>

### inventory

Since v2. Pack **core** (`packs/guide/core.json`).

- **order**: 8
- **verbs**: [inventory](verbs.md#inventory)
- **hint**: See what you carry with inventory, or just i.

<a id="locate"></a>

### locate

Since v2. Pack **core** (`packs/guide/core.json`).

- **order**: 10
- **verbs**: [locate](verbs.md#locate)
- **hint**: You remember places you have seen or been told about. Try where is water, or where is a village.

<a id="look"></a>

### look

Since v2. Pack **core** (`packs/guide/core.json`).

- **order**: 1
- **verbs**: [look](verbs.md#look)
- **hint**: Type look to see where you are, or just press Enter.

<a id="map"></a>

### map

Since v2. Pack **core** (`packs/guide/core.json`).

- **order**: 9
- **verbs**: [map](verbs.md#map)
- **hint**: Type map to see the land you have walked.

<a id="move"></a>

### move

Since v2. Pack **core** (`packs/guide/core.json`).

- **order**: 3
- **verbs**: [go](verbs.md#go), [climb](verbs.md#climb), [enter](verbs.md#enter)
- **hint**: Walk somewhere: north, south, east or west, or just n, s, e, w.

<a id="read"></a>

### read

Since v2. Pack **core** (`packs/guide/core.json`).

- **order**: 5
- **verbs**: [read](verbs.md#read)
- **hint**: Something here has writing on it. Try read and its name.
- **when**: readable

<a id="status"></a>

### status

Since v22. Pack **core** (`packs/guide/v22.json`).

- **order**: 5
- **after**: take
- **verbs**: [status](verbs.md#status)
- **hint**: See how you are, your health, hunger and thirst, with status.

<a id="take"></a>

### take

Since v2. Pack **core** (`packs/guide/core.json`).

- **order**: 4
- **verbs**: [take](verbs.md#take)
- **hint**: Pick something up with take, for example take the stick.
- **when**: things

<a id="talk"></a>

### talk

Since v2. Pack **core** (`packs/guide/core.json`).

- **order**: 6
- **verbs**: [talk](verbs.md#talk), [ask](verbs.md#ask)
- **hint**: Someone is here. Say hello with talk.
- **when**: actor
- **away**: Smoke rises {dist} to the {dir}: people live that way. Walk toward it, and type where is the village to keep your bearings.
