<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# States

Kind `states`: 5 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/states/core.json` | v2 | 5 | States a thing can be put in by an action rule. A state adds or removes tags, so later rules see it. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string |  |
| `adds` | list of strings |  |
| `removes` | list of strings |  |
| `examine` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [cut](states.md#cut) | cut | v2 |
| [empty](states.md#empty) | empty | v2 |
| [full](states.md#full) | full | v2 |
| [lit](states.md#lit) | lit | v2 |
| [out](states.md#out) | unlit | v2 |

<a id="cut"></a>

### cut

Since v2. Pack **core** (`packs/states/core.json`).

- **word**: cut
- **removes**: [cuttable](tags.md#cuttable)
- **examine**: Someone has cut into it.

**Named by**: [cut-plant (actions)](actions.md#cut-plant), [cut-timber (actions)](actions.md#cut-timber)

<a id="empty"></a>

### empty

Since v2. Pack **core** (`packs/states/core.json`).

- **word**: empty
- **removes**: [water-source](tags.md#water-source)
- **examine**: It is empty.

**Named by**: [empty (actions)](actions.md#empty)

<a id="full"></a>

### full

Since v2. Pack **core** (`packs/states/core.json`).

- **word**: full
- **adds**: [water-source](tags.md#water-source)
- **examine**: It sloshes with water.

**Named by**: [fill (actions)](actions.md#fill)

<a id="lit"></a>

### lit

Since v2. Pack **core** (`packs/states/core.json`).

- **word**: lit
- **adds**: [fire](tags.md#fire)
- **examine**: A small flame burns in it.

**Named by**: [light-candle (actions)](actions.md#light-candle), [light-lamp (actions)](actions.md#light-lamp), [light-torch (actions)](actions.md#light-torch)

<a id="out"></a>

### out

Since v2. Pack **core** (`packs/states/core.json`).

- **word**: unlit
- **removes**: [fire](tags.md#fire)
- **examine**: It is cold and dark.

**Named by**: [douse (actions)](actions.md#douse)
