<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Conversions

Kind `conversions`: 7 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/conversions/core.json` | v5 | 7 | Conversion rules (version 5): currencies, power sources and skills can be traded or translated at a cost. A currency exchange needs a settlement; a source exchange needs one of the listed fixtures; a skill counts at a rate toward another. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `from` | string |  |
| `to` | string |  |
| `rate` | number |  |
| `at` | list of strings |  |
| `word` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [charge-to-mana](conversions.md#charge-to-mana) | the engine's sparks | v5 |
| [faith-to-charge](conversions.md#faith-to-charge) | the machine-priests' rite | v5 |
| [locks-as-hacking](conversions.md#locks-as-hacking) | picking locks of another kind | v5 |
| [mana-to-charge](conversions.md#mana-to-charge) | the engine's sparks | v5 |
| [money](conversions.md#money) | a money changer's rate | v5 |
| [power-as-hacking](conversions.md#power-as-hacking) | spellcraft turned to code | v5 |
| [psi-to-mana](conversions.md#psi-to-mana) | the old marks | v5 |

<a id="charge-to-mana"></a>

### charge-to-mana

Since v5. Pack **core** (`packs/conversions/core.json`).

- **from**: charge
- **to**: mana
- **rate**: 0.5
- **at**: aether engine, flickering rune stone
- **word**: the engine's sparks

<a id="faith-to-charge"></a>

### faith-to-charge

Since v5. Pack **core** (`packs/conversions/core.json`).

- **from**: faith
- **to**: charge
- **rate**: 0.5
- **at**: engine altar
- **word**: the machine-priests' rite

<a id="locks-as-hacking"></a>

### locks-as-hacking

Since v5. Pack **core** (`packs/conversions/core.json`).

- **from**: skill:locks
- **to**: skill:hacking
- **rate**: 0.5
- **word**: picking locks of another kind

<a id="mana-to-charge"></a>

### mana-to-charge

Since v5. Pack **core** (`packs/conversions/core.json`).

- **from**: mana
- **to**: charge
- **rate**: 0.5
- **at**: aether engine, humming pylon
- **word**: the engine's sparks

<a id="money"></a>

### money

Since v5. Pack **core** (`packs/conversions/core.json`).

- **from**: currency
- **to**: currency
- **rate**: 0.8
- **word**: a money changer's rate

<a id="power-as-hacking"></a>

### power-as-hacking

Since v5. Pack **core** (`packs/conversions/core.json`).

- **from**: skill:power
- **to**: skill:hacking
- **rate**: 0.5
- **word**: spellcraft turned to code

<a id="psi-to-mana"></a>

### psi-to-mana

Since v5. Pack **core** (`packs/conversions/core.json`).

- **from**: psi
- **to**: mana
- **rate**: 0.5
- **at**: street shrine, flickering rune stone
- **word**: the old marks
