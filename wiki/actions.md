<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Action rules

Kind `actions`: 11 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/actions/core.json` | v2 | 10 | Verbs written as rules over tags. The first rule whose tags match the target applies; packs add rules freely. |
| `packs/actions/v13-light.json` | v13 | 1 | Torches, which shops have long sold 'ready to light', can be lit with a flame or a tinderbox; lit, they burn and light the way. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `verb` | string |  |
| `needs` | list of strings |  |
| `not` | list of strings |  |
| `tool` | list of strings |  |
| `place` | list of strings |  |
| `effect` | object |  |
| `text` | string | Slots: {name} (the target), {tool} (what made it possible). |
| `noTool` | string |  |
| `noPlace` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [break](actions.md#break) |  | v2 |
| [burn](actions.md#burn) |  | v2 |
| [cut-cloth](actions.md#cut-cloth) |  | v2 |
| [cut-plant](actions.md#cut-plant) |  | v2 |
| [cut-timber](actions.md#cut-timber) |  | v2 |
| [douse](actions.md#douse) |  | v2 |
| [empty](actions.md#empty) |  | v2 |
| [fill](actions.md#fill) |  | v2 |
| [light-candle](actions.md#light-candle) |  | v2 |
| [light-lamp](actions.md#light-lamp) |  | v2 |
| [light-torch](actions.md#light-torch) |  | v13 |

<a id="break"></a>

### break

Since v2. Pack **core** (`packs/actions/core.json`).

- **verb**: [break](verbs.md#break)
- **needs**: [brittle](tags.md#brittle)
- **not**: fixture, large
- **effect**
  - **becomes**: shards
- **text**: You strike the {name} against a stone. It shatters into shards.

<a id="burn"></a>

### burn

Since v2. Pack **core** (`packs/actions/core.json`).

- **verb**: [burn](verbs.md#burn)
- **needs**: [flammable](tags.md#flammable)
- **not**: fixture, wet, fire
- **tool**: fire
- **effect**
  - **becomes**: ash
- **text**: You hold the {name} to the {tool}. It catches and burns down to ash.
- **noTool**: You have nothing burning to set it alight with. A lit lantern or a campfire would do.

<a id="cut-cloth"></a>

### cut-cloth

Since v2. Pack **core** (`packs/actions/core.json`).

- **verb**: [cut](verbs.md#cut)
- **needs**: [cloth](tags.md#cloth), [cuttable](tags.md#cuttable)
- **not**: fixture
- **tool**: sharp
- **effect**
  - **becomes**: rag
- **text**: You cut the {name} into a rag with the {tool}.
- **noTool**: You need something sharp, like a knife or a flint.

<a id="cut-plant"></a>

### cut-plant

Since v2. Pack **core** (`packs/actions/core.json`).

- **verb**: [cut](verbs.md#cut)
- **needs**: [plant](tags.md#plant), [cuttable](tags.md#cuttable)
- **not**: fixture
- **tool**: sharp
- **effect**
  - **state**: [cut](states.md#cut)
- **text**: You trim the {name} with the {tool}.
- **noTool**: You need something sharp, like a knife or a flint.

<a id="cut-timber"></a>

### cut-timber

Since v2. Pack **core** (`packs/actions/core.json`).

- **verb**: [cut](verbs.md#cut)
- **needs**: [wood](tags.md#wood), [large](tags.md#large), [cuttable](tags.md#cuttable)
- **tool**: sharp
- **effect**
  - **state**: [cut](states.md#cut)
  - **yields**: [stick](kinds.md#stick)
- **text**: You hack at the {name} with the {tool} and cut a stick from it.
- **noTool**: You need something sharp, like a knife or a flint.

<a id="douse"></a>

### douse

Since v2. Pack **core** (`packs/actions/core.json`).

- **verb**: [douse](verbs.md#douse)
- **needs**: [fire](tags.md#fire)
- **not**: fixture
- **effect**
  - **state**: [out](states.md#out)
- **text**: You put out the {name}.

<a id="empty"></a>

### empty

Since v2. Pack **core** (`packs/actions/core.json`).

- **verb**: [empty](verbs.md#empty)
- **needs**: [vessel](tags.md#vessel), [water-source](tags.md#water-source)
- **effect**
  - **state**: [empty](states.md#empty)
- **text**: You pour the water out of the {name}.

<a id="fill"></a>

### fill

Since v2. Pack **core** (`packs/actions/core.json`).

- **verb**: [fill](verbs.md#fill)
- **needs**: [vessel](tags.md#vessel)
- **not**: water-source
- **place**: water, water-source
- **effect**
  - **state**: [full](states.md#full)
- **text**: You fill the {name} with water.
- **noPlace**: There is no water here to fill it from.

<a id="light-candle"></a>

### light-candle

Since v2. Pack **core** (`packs/actions/core.json`).

- **verb**: [light](verbs.md#light)
- **needs**: [tallow](tags.md#tallow)
- **not**: fire
- **tool**: fire, fire-starter
- **effect**
  - **state**: [lit](states.md#lit)
- **text**: The {name} takes the flame from the {tool} and burns with a small steady light.
- **noTool**: You need a flame or a tinderbox to light it.

<a id="light-lamp"></a>

### light-lamp

Since v2. Pack **core** (`packs/actions/core.json`).

- **verb**: [light](verbs.md#light)
- **needs**: [light-source](tags.md#light-source)
- **not**: fire
- **tool**: fire, fire-starter
- **effect**
  - **state**: [lit](states.md#lit)
- **text**: You light the {name} with the {tool}. It throws a warm glow.
- **noTool**: You need a flame or a tinderbox to light it.

<a id="light-torch"></a>

### light-torch

Since v13. Pack **v13-light** (`packs/actions/v13-light.json`).

- **verb**: [light](verbs.md#light)
- **needs**: [torch](tags.md#torch)
- **not**: fire
- **tool**: fire, fire-starter
- **effect**
  - **state**: [lit](states.md#lit)
- **text**: You put the {tool} to the {name}. The pitch catches, and it burns with a smoky light.
- **noTool**: You need a flame or a tinderbox to light it.
