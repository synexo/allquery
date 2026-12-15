<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Rhythms

Kind `rhythms`: 3 entries. [All kinds](README.md).

Rhythms (generator v17): from version 17 a bodily need follows the world clock while you act, keyed by need (hunger, thirst, fatigue). It rises by one when this many world minutes have passed since its last rise, at most once a turn, so time away doesn't count and a quick player isn't punished. Open schema: unknown fields are allowed and kept.

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/rhythms/v17.json` | v17 | 3 | Rhythms (generator v17): with the world clock at about ten minutes a turn, needs follow the clock while you play: as hungry and thirsty a turn as a person typing every fifteen seconds was before (a meal about once a day, a drink every day or two), and a night's sleep every day or so. Time away never counts, and no need rises more than once a turn. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `minutes` | integer | World minutes of play for each point the need rises |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [fatigue](rhythms.md#fatigue) |  | v17 |
| [hunger](rhythms.md#hunger) |  | v17 |
| [thirst](rhythms.md#thirst) |  | v17 |

<a id="fatigue"></a>

### fatigue

Since v17. Pack **core-rhythms** (`packs/rhythms/v17.json`).

- **minutes**: 25

<a id="hunger"></a>

### hunger

Since v17. Pack **core-rhythms** (`packs/rhythms/v17.json`).

- **minutes**: 80

<a id="thirst"></a>

### thirst

Since v17. Pack **core-rhythms** (`packs/rhythms/v17.json`).

- **minutes**: 50
