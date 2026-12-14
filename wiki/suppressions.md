<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Suppression zones

Kind `suppressions`: 5 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/suppressions/core.json` | v5 | 5 | Suppression zones (version 5): places where a power source fails, whatever the axis says. A force or a very strong axis can drown a source out. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `sources` | list of strings |  |
| `force` | string |  |
| `above` | object |  |
| `line` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [godless-machine](suppressions.md#godless-machine) |  | v5 |
| [grid-hum](suppressions.md#grid-hum) |  | v5 |
| [perfect-quiet](suppressions.md#perfect-quiet) |  | v5 |
| [strange-fuel](suppressions.md#strange-fuel) |  | v5 |
| [wild-fizz](suppressions.md#wild-fizz) |  | v5 |

<a id="godless-machine"></a>

### godless-machine

Since v5. Pack **core** (`packs/suppressions/core.json`).

- **sources**: [faith](sources.md#faith)
- **force**: [ghost-in-the-machine](forces.md#ghost-in-the-machine)
- **line**: The haunted network here swallows prayers whole.

<a id="grid-hum"></a>

### grid-hum

Since v5. Pack **core** (`packs/suppressions/core.json`).

- **sources**: [mana](sources.md#mana)
- **above**: tech 1.3
- **line**: The hum of machines here drowns out the magic.

<a id="perfect-quiet"></a>

### perfect-quiet

Since v5. Pack **core** (`packs/suppressions/core.json`).

- **sources**: [psi](sources.md#psi)
- **above**: order 1.4
- **line**: The perfect order of this place leaves no room for stray thoughts.

<a id="strange-fuel"></a>

### strange-fuel

Since v5. Pack **core** (`packs/suppressions/core.json`).

- **sources**: [fuel](sources.md#fuel)
- **above**: strangeness 1.6
- **line**: Fire behaves oddly here and will not catch on the fuel.

<a id="wild-fizz"></a>

### wild-fizz

Since v5. Pack **core** (`packs/suppressions/core.json`).

- **sources**: [charge](sources.md#charge)
- **force**: [wild-magic](forces.md#wild-magic)
- **line**: Wild magic fizzes in your devices and kills the charge.
