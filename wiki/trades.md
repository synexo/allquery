<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Trades

Kind `trades`: 3 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/trades/v10.json` | v10 | 3 | Ranks in a trade (generator v10): reached by skill in the work you do for people, they raise your wage and count with councils that choose rulers by merit. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `level` | number | Skill level in the work you do that reaches this rank. |
| `rank` | number | The rank, from 1. |
| `title` | string | What you are called. |
| `bonus` | number | Extra wage for work that uses that skill, as a share of the wage. |
| `line` | string | Said by an employer when you reach it; {name} and {skill} are filled in. |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [apprentice](trades.md#apprentice) | apprentice | v10 |
| [journeyman](trades.md#journeyman) | journeyman | v10 |
| [master](trades.md#master) | master | v10 |

<a id="apprentice"></a>

### apprentice

Since v10. Pack **power** (`packs/trades/v10.json`).

- **level**: 2
- **rank**: 1
- **title**: apprentice
- **bonus**: 0.25
- **line**: {name} nods at your work. "You're no beginner now. Call yourself an apprentice in {skill}."

<a id="journeyman"></a>

### journeyman

Since v10. Pack **power** (`packs/trades/v10.json`).

- **level**: 4
- **rank**: 2
- **title**: journeyman
- **bonus**: 0.5
- **line**: {name} looks your work over twice. "That's journeyman's work, in {skill}. I'll pay you like one."

<a id="master"></a>

### master

Since v10. Pack **power** (`packs/trades/v10.json`).

- **level**: 6
- **rank**: 3
- **title**: master
- **bonus**: 1
- **line**: {name} goes quiet, then bows. "There's nothing more I can show you in {skill}. Master."
