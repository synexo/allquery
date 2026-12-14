<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Power sources

Kind `sources`: 5 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/sources/core.json` | v5 | 5 | Power sources (version 5): mana, faith and psi are pools the character carries, refilling where the local blend lets them; charge and fuel are held in things. Each works only where its axis is strong enough. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string |  |
| `axis` | string |  |
| `min` | number |  |
| `pool` | object |  |
| `holder` | string |  |
| `every` | integer |  |
| `fails` | string |  |
| `works` | string |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [charge](sources.md#charge) | charge | v5 |
| [faith](sources.md#faith) | faith | v5 |
| [fuel](sources.md#fuel) | fuel | v5 |
| [mana](sources.md#mana) | mana | v5 |
| [psi](sources.md#psi) | psi | v5 |

<a id="charge"></a>

### charge

Since v5. Pack **core** (`packs/sources/core.json`).

- **word**: charge
- **axis**: tech
- **min**: -1
- **holder**: charged
- **works**: Your devices hum happily.
- **fails**: Your devices whine and die: something here drinks the charge.
- **skill**: [craft](skills.md#craft)

**Named by**: [comm band (kinds)](kinds.md#comm-band), [power cell (kinds)](kinds.md#power-cell), [prototype core (kinds)](kinds.md#prototype-core), [jump-pad (portals)](portals.md#jump-pad), [arc-cutter (spells)](spells.md#arc-cutter), [overload (spells)](spells.md#overload), [scan (spells)](spells.md#scan), [wild-fizz (suppressions)](suppressions.md#wild-fizz)

<a id="faith"></a>

### faith

Since v5. Pack **core** (`packs/sources/core.json`).

- **word**: faith
- **axis**: divinity
- **min**: -0.4
- **pool**
  - **stat**: [will](stats.md#will)
  - **base**: 2
  - **per**: 2
- **every**: 0
- **works**: The gods feel close here.
- **fails**: The gods feel very far away here, and your prayers fall flat.
- **skill**: [power](skills.md#power)

**Named by**: [bright-guardian (bindings)](bindings.md#bright-guardian), [banish (spells)](spells.md#banish), [bless (spells)](spells.md#bless), [holy-fire (spells)](spells.md#holy-fire), [mend-wounds (spells)](spells.md#mend-wounds), [godless-machine (suppressions)](suppressions.md#godless-machine)

<a id="fuel"></a>

### fuel

Since v5. Pack **core** (`packs/sources/core.json`).

- **word**: fuel
- **axis**: tech
- **min**: -1.5
- **holder**: fuelled
- **works**: Fuel burns clean here.
- **fails**: The fuel won't catch here.
- **skill**: [ranged](skills.md#ranged)

**Named by**: [fuel can (kinds)](kinds.md#fuel-can), [kerosene lamp (kinds)](kinds.md#kerosene-lamp), [flamer (spells)](spells.md#flamer), [flare (spells)](spells.md#flare), [strange-fuel (suppressions)](suppressions.md#strange-fuel)

<a id="mana"></a>

### mana

Since v5. Pack **core** (`packs/sources/core.json`).

- **word**: mana
- **axis**: magic
- **min**: -0.2
- **pool**
  - **stat**: [mind](stats.md#mind)
  - **base**: 2
  - **per**: 2
- **every**: 3
- **works**: Magic runs in the ground here.
- **fails**: Magic is thin here: your mana has nothing to hold to.
- **skill**: [power](skills.md#power)

**Named by**: [spirit-wolf (bindings)](bindings.md#spirit-wolf), [fairy-ring (portals)](portals.md#fairy-ring), [rift-gate (portals)](portals.md#rift-gate), [fireball (spells)](spells.md#fireball), [flame-dart (spells)](spells.md#flame-dart), [frost-touch (spells)](spells.md#frost-touch), [knock (spells)](spells.md#knock), [witchlight (spells)](spells.md#witchlight), [grid-hum (suppressions)](suppressions.md#grid-hum)

<a id="psi"></a>

### psi

Since v5. Pack **core** (`packs/sources/core.json`).

- **word**: psi
- **axis**: strangeness
- **min**: -0.1
- **pool**
  - **stat**: [mind](stats.md#mind)
  - **base**: 1
  - **per**: 2
- **every**: 4
- **works**: Your thoughts ring a little louder here.
- **fails**: Your mind feels muffled here, as if wrapped in wool.
- **skill**: [power](skills.md#power)

**Named by**: [thought-form (bindings)](bindings.md#thought-form), [calm-mind (spells)](spells.md#calm-mind), [crush (spells)](spells.md#crush), [mind-spike (spells)](spells.md#mind-spike), [perfect-quiet (suppressions)](suppressions.md#perfect-quiet)
