<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Summons and constructs (version 6)

Kind `bindings`: 5 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/bindings/core-v6.json` | v6 | 5 | Summoned and made creatures bound to a player (version 6), systems/bindings.ts. |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [bright-guardian](bindings.md#bright-guardian) | bright guardian | v6 |
| [clockwork-hound](bindings.md#clockwork-hound) | clockwork hound | v6 |
| [spirit-wolf](bindings.md#spirit-wolf) | spirit wolf | v6 |
| [stone-golem](bindings.md#stone-golem) | stone golem | v6 |
| [thought-form](bindings.md#thought-form) | thought form | v6 |

<a id="bright-guardian"></a>

### bright-guardian

Since v6. Pack **core** (`packs/bindings/core-v6.json`).

- **word**: bright guardian
- **how**: summon
- **power**: [faith](sources.md#faith)
- **cost**: 6
- **attack**: 4
- **days**: 1
- **line**: A bright guardian stands at your shoulder, more light than shape.
- **fade**: Your bright guardian folds into the light and is gone.

<a id="clockwork-hound"></a>

### clockwork-hound

Since v6. Pack **core** (`packs/bindings/core-v6.json`).

- **word**: clockwork hound
- **how**: animate
- **needs**
  - **tag**: [metal](tags.md#metal); **n**: 2
  - **tag**: [wood](tags.md#wood); **n**: 1
- **attack**: 3
- **days**: 3
- **line**: The clockwork hound ticks, shakes itself, and trots to your heel.
- **fade**: Your clockwork hound winds down with a sigh of springs and falls to pieces.

<a id="spirit-wolf"></a>

### spirit-wolf

Since v6. Pack **core** (`packs/bindings/core-v6.json`).

- **word**: spirit wolf
- **how**: summon
- **power**: [mana](sources.md#mana)
- **cost**: 6
- **attack**: 3
- **days**: 1
- **line**: A spirit wolf pads out of the air and paces at your side, shimmering.
- **fade**: Your spirit wolf thins to mist and is gone.

<a id="stone-golem"></a>

### stone-golem

Since v6. Pack **core** (`packs/bindings/core-v6.json`).

- **word**: stone golem
- **how**: animate
- **needs**
  - **tag**: [stone](tags.md#stone); **n**: 3
- **attack**: 4
- **days**: 4
- **line**: The stones grind together and stand up: a stone golem, waiting on your word.
- **fade**: Your stone golem slows, stops, and falls apart into a heap of stone.

<a id="thought-form"></a>

### thought-form

Since v6. Pack **core** (`packs/bindings/core-v6.json`).

- **word**: thought form
- **how**: summon
- **power**: [psi](sources.md#psi)
- **cost**: 5
- **attack**: 2
- **days**: 2
- **line**: A thought form hangs beside you, a shape held by your will.
- **fade**: Your thought form unravels, and your head is quiet again.
