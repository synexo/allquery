<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Freight

Kind `freight`: 10 entries. [All kinds](README.md).

Freight (generator v13): one entry per good (packs/goods id), the crate it travels in and what a crate of it is worth where it is made. Open schema: unknown fields are allowed and kept.

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/freight/v13.json` | v13 | 10 | Freight (generator v13): what a crate of each good costs where it is made. A town short of it pays more. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `crate` | string | The kind of thing a crate of this good is (packs/kinds) |
| `price` | integer | What one crate costs where the good is made, before scarcity |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [cloth](freight.md#cloth) |  | v13 |
| [food](freight.md#food) |  | v13 |
| [fuel](freight.md#fuel) |  | v13 |
| [medicine](freight.md#medicine) |  | v13 |
| [metal](freight.md#metal) |  | v13 |
| [ore](freight.md#ore) |  | v13 |
| [tech](freight.md#tech) |  | v13 |
| [timber](freight.md#timber) |  | v13 |
| [tools](freight.md#tools) |  | v13 |
| [water](freight.md#water) |  | v13 |

<a id="cloth"></a>

### cloth

Since v13. Pack **freight** (`packs/freight/v13.json`).

- **crate**: [crate of cloth](kinds.md#crate-of-cloth)
- **price**: 8

<a id="food"></a>

### food

Since v13. Pack **freight** (`packs/freight/v13.json`).

- **crate**: [crate of food](kinds.md#crate-of-food)
- **price**: 4

<a id="fuel"></a>

### fuel

Since v13. Pack **freight** (`packs/freight/v13.json`).

- **crate**: [crate of fuel](kinds.md#crate-of-fuel)
- **price**: 6

<a id="medicine"></a>

### medicine

Since v13. Pack **freight** (`packs/freight/v13.json`).

- **crate**: [crate of medicine](kinds.md#crate-of-medicine)
- **price**: 14

<a id="metal"></a>

### metal

Since v13. Pack **freight** (`packs/freight/v13.json`).

- **crate**: [crate of metal](kinds.md#crate-of-metal)
- **price**: 12

<a id="ore"></a>

### ore

Since v13. Pack **freight** (`packs/freight/v13.json`).

- **crate**: [crate of ore](kinds.md#crate-of-ore)
- **price**: 6

<a id="tech"></a>

### tech

Since v13. Pack **freight** (`packs/freight/v13.json`).

- **crate**: [crate of parts](kinds.md#crate-of-parts)
- **price**: 18

<a id="timber"></a>

### timber

Since v13. Pack **freight** (`packs/freight/v13.json`).

- **crate**: [crate of timber](kinds.md#crate-of-timber)
- **price**: 5

<a id="tools"></a>

### tools

Since v13. Pack **freight** (`packs/freight/v13.json`).

- **crate**: [crate of tools](kinds.md#crate-of-tools)
- **price**: 15

<a id="water"></a>

### water

Since v13. Pack **freight** (`packs/freight/v13.json`).

- **crate**: [crate of clean water](kinds.md#crate-of-clean-water)
- **price**: 3
