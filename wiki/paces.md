<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Paces

Kind `paces`: 4 entries. [All kinds](README.md).

Paces (generator v14): the most a bodily need can rise in a stretch of world time, keyed by need (hunger, thirst, fatigue). Effort still drives a need; a pace only stops a quick player from growing hungrier than a body can in a day. Open schema: unknown fields are allowed and kept.

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/paces/v14.json` | v14 | 3 | Paces (generator v14): however busy you are, you grow no hungrier than about three meals a day, no thirstier than five drinks, and no wearier than one night's sleep makes good. |
| `packs/paces/v15.json` | v15 | 1 | Paces (generator v15): out in snow or rain without shelter or warm things, the body cools no faster than about three hours to the cold that hurts, however quickly you act. Warming up under a roof is never paced. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `minutes` | integer | World minutes that must pass between two rises of the need |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [cold](paces.md#cold) |  | v15 |
| [fatigue](paces.md#fatigue) |  | v14 |
| [hunger](paces.md#hunger) |  | v14 |
| [thirst](paces.md#thirst) |  | v14 |

<a id="cold"></a>

### cold

Since v15. Pack **core-paces-cold** (`packs/paces/v15.json`).

- **minutes**: 3

<a id="fatigue"></a>

### fatigue

Since v14. Pack **core-paces** (`packs/paces/v14.json`).

- **minutes**: 15

<a id="hunger"></a>

### hunger

Since v14. Pack **core-paces** (`packs/paces/v14.json`).

- **minutes**: 18

<a id="thirst"></a>

### thirst

Since v14. Pack **core-paces** (`packs/paces/v14.json`).

- **minutes**: 12
