<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Hacks

Kind `hacks`: 4 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/hacks/core.json` | v5 | 4 | Hacking (version 5): spells for machines, as rules over networked and locked tags. A breach is recorded on the thing, so it stays breached for you. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `needs` | list of strings |  |
| `kinds` | list of strings |  |
| `effect` | string |  |
| `difficulty` | integer |  |
| `text` | string |  |
| `fail` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [dispense](hacks.md#dispense) |  | v5 |
| [read-net](hacks.md#read-net) |  | v5 |
| [shutdown](hacks.md#shutdown) |  | v5 |
| [unlock](hacks.md#unlock) |  | v5 |

<a id="dispense"></a>

### dispense

Since v5. Pack **core** (`packs/hacks/core.json`).

- **needs**: [networked](tags.md#networked), [container](tags.md#container)
- **effect**: dispense
- **difficulty**: 6
- **text**: Something clunks down into the tray.
- **fail**: The machine flashes TAMPER ALERT and goes dark.

<a id="read-net"></a>

### read-net

Since v5. Pack **core** (`packs/hacks/core.json`).

- **needs**: [networked](tags.md#networked), [readable](tags.md#readable)
- **effect**: reveal
- **difficulty**: 5
- **text**: Old records scroll past: maps, names, places.
- **fail**: The screen fills with static and a warning in red.

<a id="shutdown"></a>

### shutdown

Since v5. Pack **core** (`packs/hacks/core.json`).

- **needs**: [machine](tags.md#machine)
- **effect**: shutdown
- **difficulty**: 7
- **text**: The {name} twitches, its lights go dim, and it stops.
- **fail**: The {name} shrugs off your intrusion.

<a id="unlock"></a>

### unlock

Since v5. Pack **core** (`packs/hacks/core.json`).

- **needs**: [networked](tags.md#networked)
- **effect**: unlock
- **difficulty**: 6
- **text**: The lock's little light turns from red to green.
- **fail**: The lock buzzes angrily and stays shut.
- **locked**: true
