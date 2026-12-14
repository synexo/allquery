<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Tactics

Kind `tactics`: 3 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/tactics/v11.json` | v11 | 3 | How a party fights together (stage 12, generator v11): side by side, guarding each other, and sharing what a kill counts for. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `line` | string | What the player reads when the tactic works |
| `bonus` | number | Flank: added to the hit for each party member on the same creature |
| `max` | number | Flank: the most it adds |
| `minutes` | number | World minutes a strike counts as fighting the creature |
| `turns` | integer | Guard: turns a guard holds |
| `guardLine` | string | Guard: what the guard reads |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [flank](tactics.md#flank) |  | v11 |
| [guard](tactics.md#guard) |  | v11 |
| [share](tactics.md#share) |  | v11 |

<a id="flank"></a>

### flank

Since v11. Pack **group** (`packs/tactics/v11.json`).

- **bonus**: 1
- **max**: 2
- **minutes**: 10
- **line**: With {allies} on it too, you find an opening.

<a id="guard"></a>

### guard

Since v11. Pack **group** (`packs/tactics/v11.json`).

- **turns**: 6
- **line**: {guard} steps in front of you and takes the {creature}'s attack.
- **guardLine**: You step in front of {ward} and take the {creature}'s attack.

<a id="share"></a>

### share

Since v11. Pack **group** (`packs/tactics/v11.json`).

- **minutes**: 10
- **line**: You fought the {creature} with {killer}. It counts for you too.
