<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Directions

Kind `directions`: 6 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/grammar/directions.json` | v1 | 6 | Directions of movement. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `words` | list of strings |  |
| `name` | string |  |
| `dx` | integer |  |
| `dy` | integer |  |
| `dz` | integer |  |
| `opposite` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [d](directions.md#d) | down | v1 |
| [e](directions.md#e) | east | v1 |
| [n](directions.md#n) | north | v1 |
| [s](directions.md#s) | south | v1 |
| [u](directions.md#u) | up | v1 |
| [w](directions.md#w) | west | v1 |

<a id="d"></a>

### d

Since v1. Pack **core** (`packs/grammar/directions.json`).

- **words**: d, down
- **name**: down
- **dx**: 0
- **dy**: 0
- **dz**: -1
- **opposite**: u

<a id="e"></a>

### e

Since v1. Pack **core** (`packs/grammar/directions.json`).

- **words**: e, east
- **name**: east
- **dx**: 1
- **dy**: 0
- **dz**: 0
- **opposite**: w

<a id="n"></a>

### n

Since v1. Pack **core** (`packs/grammar/directions.json`).

- **words**: n, north
- **name**: north
- **dx**: 0
- **dy**: 1
- **dz**: 0
- **opposite**: s

<a id="s"></a>

### s

Since v1. Pack **core** (`packs/grammar/directions.json`).

- **words**: s, south
- **name**: south
- **dx**: 0
- **dy**: -1
- **dz**: 0
- **opposite**: n

<a id="u"></a>

### u

Since v1. Pack **core** (`packs/grammar/directions.json`).

- **words**: u, up
- **name**: up
- **dx**: 0
- **dy**: 0
- **dz**: 1
- **opposite**: d

<a id="w"></a>

### w

Since v1. Pack **core** (`packs/grammar/directions.json`).

- **words**: w, west
- **name**: west
- **dx**: -1
- **dy**: 0
- **dz**: 0
- **opposite**: e
