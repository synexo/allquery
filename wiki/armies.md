<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Armies

Kind `armies`: 19 entries. [All kinds](README.md).

Armies (generator v12): one entry per government id, raised when its realm goes to war. Open schema: unknown fields are allowed and kept.

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/armies/v12.json` | v12 | 19 | Armies that march (version 12): one for each government, raised when its realm goes to war. They march from the seat to the front, between battlefields and home when peace comes. Read by systems/armies.ts. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string | What the army is called (host, legion, posse) |
| `soldiers` | string | What its fighters are called, plural |
| `min` | integer | Fewest hundreds it raises in a year |
| `max` | integer | Most hundreds it raises in a year |
| `speed` | number | Regions it marches in a world day |
| `sight` | string | What a player sees at the heart of the region the army is in |
| `quarter` | number | What food and drink cost while it is quartered in a region (a multiplier) |
| `lines` | object | Lines for marching, camp, the march home and falling in; {army}, {realm}, {size}, {soldiers}, {dir}, {enemy}, {days} |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [ai-council](armies.md#ai-council) | drone column | v12 |
| [assembly](armies.md#assembly) | people's brigade | v12 |
| [brethren](armies.md#brethren) | landing party | v12 |
| [corporate-zone](armies.md#corporate-zone) | security division | v12 |
| [county](armies.md#county) | militia | v12 |
| [free-towns](armies.md#free-towns) | town levy | v12 |
| [governorate](armies.md#governorate) | regiment | v12 |
| [harmony](armies.md#harmony) | peacekeepers | v12 |
| [jarldom](armies.md#jarldom) | war host | v12 |
| [kingdom](armies.md#kingdom) | royal host | v12 |
| [moot](armies.md#moot) | war party | v12 |
| [polis-league](armies.md#polis-league) | phalanx | v12 |
| [process](armies.md#process) | assault process | v12 |
| [scrap-council](armies.md#scrap-council) | salvage column | v12 |
| [shelter-command](armies.md#shelter-command) | shelter detail | v12 |
| [territory](armies.md#territory) | posse | v12 |
| [theocracy](armies.md#theocracy) | holy host | v12 |
| [viceroyalty](armies.md#viceroyalty) | legion | v12 |
| [warlord](armies.md#warlord) | war band | v12 |

<a id="ai-council"></a>

### ai-council

Since v12. Pack **core** (`packs/armies/v12.json`).

- **word**: drone column
- **soldiers**: units
- **min**: 10
- **max**: 30
- **speed**: 3
- **sight**: machines walk in perfect step, their lamps sweeping the ground
- **quarter**: 1.5
- **lines**
  - **march**: The {army} of {realm}, about {size} {soldiers}, is on the march here, heading {dir} toward the war with {enemy}.
  - **camp**: The {army} of {realm} has made camp here, about {size} {soldiers}, before the next battle with {enemy}.
  - **home**: The {army} of {realm} is marching home, heading {dir}.
  - **join**: You fall in with the {army} of {realm}. You will march with them to the next battle against {enemy}, in {days} days.

<a id="assembly"></a>

### assembly

Since v12. Pack **core** (`packs/armies/v12.json`).

- **word**: people's brigade
- **soldiers**: volunteers
- **min**: 8
- **max**: 30
- **speed**: 3
- **sight**: volunteers on bicycles and in solar carts ride in a loose column
- **quarter**: 1.5
- **lines**
  - **march**: The {army} of {realm}, about {size} {soldiers}, is on the march here, heading {dir} toward the war with {enemy}.
  - **camp**: The {army} of {realm} has made camp here, about {size} {soldiers}, before the next battle with {enemy}.
  - **home**: The {army} of {realm} is marching home, heading {dir}.
  - **join**: You fall in with the {army} of {realm}. You will march with them to the next battle against {enemy}, in {days} days.

<a id="brethren"></a>

### brethren

Since v12. Pack **core** (`packs/armies/v12.json`).

- **word**: landing party
- **soldiers**: corsairs
- **min**: 6
- **max**: 25
- **speed**: 3
- **sight**: corsairs march with cutlasses and a stolen cannon on a cart
- **quarter**: 1.5
- **lines**
  - **march**: The {army} of {realm}, about {size} {soldiers}, is on the march here, heading {dir} toward the war with {enemy}.
  - **camp**: The {army} of {realm} has made camp here, about {size} {soldiers}, before the next battle with {enemy}.
  - **home**: The {army} of {realm} is marching home, heading {dir}.
  - **join**: You fall in with the {army} of {realm}. You will march with them to the next battle against {enemy}, in {days} days.

<a id="corporate-zone"></a>

### corporate-zone

Since v12. Pack **core** (`packs/armies/v12.json`).

- **word**: security division
- **soldiers**: contractors
- **min**: 10
- **max**: 40
- **speed**: 3
- **sight**: armoured carriers roll past with the corporate logo on every door
- **quarter**: 1.5
- **lines**
  - **march**: The {army} of {realm}, about {size} {soldiers}, is on the march here, heading {dir} toward the war with {enemy}.
  - **camp**: The {army} of {realm} has made camp here, about {size} {soldiers}, before the next battle with {enemy}.
  - **home**: The {army} of {realm} is marching home, heading {dir}.
  - **join**: You fall in with the {army} of {realm}. You will march with them to the next battle against {enemy}, in {days} days.

<a id="county"></a>

### county

Since v12. Pack **core** (`packs/armies/v12.json`).

- **word**: militia
- **soldiers**: deputies
- **min**: 5
- **max**: 20
- **speed**: 3
- **sight**: lanterns bob along a column of deputies with shotguns
- **quarter**: 1.5
- **lines**
  - **march**: The {army} of {realm}, about {size} {soldiers}, is on the march here, heading {dir} toward the war with {enemy}.
  - **camp**: The {army} of {realm} has made camp here, about {size} {soldiers}, before the next battle with {enemy}.
  - **home**: The {army} of {realm} is marching home, heading {dir}.
  - **join**: You fall in with the {army} of {realm}. You will march with them to the next battle against {enemy}, in {days} days.

<a id="free-towns"></a>

### free-towns

Since v12. Pack **core** (`packs/armies/v12.json`).

- **word**: town levy
- **soldiers**: levies
- **min**: 10
- **max**: 35
- **speed**: 3
- **sight**: a column of townsfolk with pikes and borrowed helmets trudges past
- **quarter**: 1.5
- **lines**
  - **march**: The {army} of {realm}, about {size} {soldiers}, is on the march here, heading {dir} toward the war with {enemy}.
  - **camp**: The {army} of {realm} has made camp here, about {size} {soldiers}, before the next battle with {enemy}.
  - **home**: The {army} of {realm} is marching home, heading {dir}.
  - **join**: You fall in with the {army} of {realm}. You will march with them to the next battle against {enemy}, in {days} days.

<a id="governorate"></a>

### governorate

Since v12. Pack **core** (`packs/armies/v12.json`).

- **word**: regiment
- **soldiers**: fusiliers
- **min**: 15
- **max**: 50
- **speed**: 3
- **sight**: a brass band leads a regiment in red coats, a steam tractor hauling the guns
- **quarter**: 1.5
- **lines**
  - **march**: The {army} of {realm}, about {size} {soldiers}, is on the march here, heading {dir} toward the war with {enemy}.
  - **camp**: The {army} of {realm} has made camp here, about {size} {soldiers}, before the next battle with {enemy}.
  - **home**: The {army} of {realm} is marching home, heading {dir}.
  - **join**: You fall in with the {army} of {realm}. You will march with them to the next battle against {enemy}, in {days} days.

<a id="harmony"></a>

### harmony

Since v12. Pack **core** (`packs/armies/v12.json`).

- **word**: peacekeepers
- **soldiers**: keepers
- **min**: 5
- **max**: 20
- **speed**: 3
- **sight**: keepers in pale uniforms walk in quiet, ordered rows
- **quarter**: 1.5
- **lines**
  - **march**: The {army} of {realm}, about {size} {soldiers}, is on the march here, heading {dir} toward the war with {enemy}.
  - **camp**: The {army} of {realm} has made camp here, about {size} {soldiers}, before the next battle with {enemy}.
  - **home**: The {army} of {realm} is marching home, heading {dir}.
  - **join**: You fall in with the {army} of {realm}. You will march with them to the next battle against {enemy}, in {days} days.

<a id="jarldom"></a>

### jarldom

Since v12. Pack **core** (`packs/armies/v12.json`).

- **word**: war host
- **soldiers**: huscarls
- **min**: 8
- **max**: 30
- **speed**: 3
- **sight**: axemen march under raven banners, singing
- **quarter**: 1.5
- **lines**
  - **march**: The {army} of {realm}, about {size} {soldiers}, is on the march here, heading {dir} toward the war with {enemy}.
  - **camp**: The {army} of {realm} has made camp here, about {size} {soldiers}, before the next battle with {enemy}.
  - **home**: The {army} of {realm} is marching home, heading {dir}.
  - **join**: You fall in with the {army} of {realm}. You will march with them to the next battle against {enemy}, in {days} days.

<a id="kingdom"></a>

### kingdom

Since v12. Pack **core** (`packs/armies/v12.json`).

- **word**: royal host
- **soldiers**: men-at-arms
- **min**: 20
- **max**: 60
- **speed**: 3
- **sight**: banners of {realm} snap above a column of spears
- **quarter**: 1.5
- **lines**
  - **march**: The {army} of {realm}, about {size} {soldiers}, is on the march here, heading {dir} toward the war with {enemy}.
  - **camp**: The {army} of {realm} has made camp here, about {size} {soldiers}, before the next battle with {enemy}.
  - **home**: The {army} of {realm} is marching home, heading {dir}.
  - **join**: You fall in with the {army} of {realm}. You will march with them to the next battle against {enemy}, in {days} days.

<a id="moot"></a>

### moot

Since v12. Pack **core** (`packs/armies/v12.json`).

- **word**: war party
- **soldiers**: warriors
- **min**: 5
- **max**: 25
- **speed**: 3
- **sight**: painted warriors run in a long loose line, drums beating
- **quarter**: 1.5
- **lines**
  - **march**: The {army} of {realm}, about {size} {soldiers}, is on the march here, heading {dir} toward the war with {enemy}.
  - **camp**: The {army} of {realm} has made camp here, about {size} {soldiers}, before the next battle with {enemy}.
  - **home**: The {army} of {realm} is marching home, heading {dir}.
  - **join**: You fall in with the {army} of {realm}. You will march with them to the next battle against {enemy}, in {days} days.

<a id="polis-league"></a>

### polis-league

Since v12. Pack **core** (`packs/armies/v12.json`).

- **word**: phalanx
- **soldiers**: hoplites
- **min**: 10
- **max**: 40
- **speed**: 3
- **sight**: bronze shields catch the light as the phalanx marches in step
- **quarter**: 1.5
- **lines**
  - **march**: The {army} of {realm}, about {size} {soldiers}, is on the march here, heading {dir} toward the war with {enemy}.
  - **camp**: The {army} of {realm} has made camp here, about {size} {soldiers}, before the next battle with {enemy}.
  - **home**: The {army} of {realm} is marching home, heading {dir}.
  - **join**: You fall in with the {army} of {realm}. You will march with them to the next battle against {enemy}, in {days} days.

<a id="process"></a>

### process

Since v12. Pack **core** (`packs/armies/v12.json`).

- **word**: assault process
- **soldiers**: frames
- **min**: 10
- **max**: 35
- **speed**: 3
- **sight**: heavy frames stride in a grid, scanning everything they pass
- **quarter**: 1.5
- **lines**
  - **march**: The {army} of {realm}, about {size} {soldiers}, is on the march here, heading {dir} toward the war with {enemy}.
  - **camp**: The {army} of {realm} has made camp here, about {size} {soldiers}, before the next battle with {enemy}.
  - **home**: The {army} of {realm} is marching home, heading {dir}.
  - **join**: You fall in with the {army} of {realm}. You will march with them to the next battle against {enemy}, in {days} days.

<a id="scrap-council"></a>

### scrap-council

Since v12. Pack **core** (`packs/armies/v12.json`).

- **word**: salvage column
- **soldiers**: scrappers
- **min**: 8
- **max**: 30
- **speed**: 3
- **sight**: patched carts and welded rigs rattle along in a line
- **quarter**: 1.5
- **lines**
  - **march**: The {army} of {realm}, about {size} {soldiers}, is on the march here, heading {dir} toward the war with {enemy}.
  - **camp**: The {army} of {realm} has made camp here, about {size} {soldiers}, before the next battle with {enemy}.
  - **home**: The {army} of {realm} is marching home, heading {dir}.
  - **join**: You fall in with the {army} of {realm}. You will march with them to the next battle against {enemy}, in {days} days.

<a id="shelter-command"></a>

### shelter-command

Since v12. Pack **core** (`packs/armies/v12.json`).

- **word**: shelter detail
- **soldiers**: troopers
- **min**: 6
- **max**: 25
- **speed**: 3
- **sight**: troopers in sealed suits march behind a radiation-shielded crawler
- **quarter**: 1.5
- **lines**
  - **march**: The {army} of {realm}, about {size} {soldiers}, is on the march here, heading {dir} toward the war with {enemy}.
  - **camp**: The {army} of {realm} has made camp here, about {size} {soldiers}, before the next battle with {enemy}.
  - **home**: The {army} of {realm} is marching home, heading {dir}.
  - **join**: You fall in with the {army} of {realm}. You will march with them to the next battle against {enemy}, in {days} days.

<a id="territory"></a>

### territory

Since v12. Pack **core** (`packs/armies/v12.json`).

- **word**: posse
- **soldiers**: riders
- **min**: 4
- **max**: 15
- **speed**: 3
- **sight**: a posse rides past in a cloud of dust, rifles across their saddles
- **quarter**: 1.5
- **lines**
  - **march**: The {army} of {realm}, about {size} {soldiers}, is on the march here, heading {dir} toward the war with {enemy}.
  - **camp**: The {army} of {realm} has made camp here, about {size} {soldiers}, before the next battle with {enemy}.
  - **home**: The {army} of {realm} is marching home, heading {dir}.
  - **join**: You fall in with the {army} of {realm}. You will march with them to the next battle against {enemy}, in {days} days.

<a id="theocracy"></a>

### theocracy

Since v12. Pack **core** (`packs/armies/v12.json`).

- **word**: holy host
- **soldiers**: faithful
- **min**: 15
- **max**: 45
- **speed**: 3
- **sight**: hymns rise from a column of pilgrims under arms
- **quarter**: 1.5
- **lines**
  - **march**: The {army} of {realm}, about {size} {soldiers}, is on the march here, heading {dir} toward the war with {enemy}.
  - **camp**: The {army} of {realm} has made camp here, about {size} {soldiers}, before the next battle with {enemy}.
  - **home**: The {army} of {realm} is marching home, heading {dir}.
  - **join**: You fall in with the {army} of {realm}. You will march with them to the next battle against {enemy}, in {days} days.

<a id="viceroyalty"></a>

### viceroyalty

Since v12. Pack **core** (`packs/armies/v12.json`).

- **word**: legion
- **soldiers**: troopers
- **min**: 20
- **max**: 60
- **speed**: 3
- **sight**: troopers in white armour march beneath hovering gunships
- **quarter**: 1.5
- **lines**
  - **march**: The {army} of {realm}, about {size} {soldiers}, is on the march here, heading {dir} toward the war with {enemy}.
  - **camp**: The {army} of {realm} has made camp here, about {size} {soldiers}, before the next battle with {enemy}.
  - **home**: The {army} of {realm} is marching home, heading {dir}.
  - **join**: You fall in with the {army} of {realm}. You will march with them to the next battle against {enemy}, in {days} days.

<a id="warlord"></a>

### warlord

Since v12. Pack **core** (`packs/armies/v12.json`).

- **word**: war band
- **soldiers**: raiders
- **min**: 10
- **max**: 40
- **speed**: 3
- **sight**: trucks bristling with spikes roar past in a cloud of dust
- **quarter**: 1.5
- **lines**
  - **march**: The {army} of {realm}, about {size} {soldiers}, is on the march here, heading {dir} toward the war with {enemy}.
  - **camp**: The {army} of {realm} has made camp here, about {size} {soldiers}, before the next battle with {enemy}.
  - **home**: The {army} of {realm} is marching home, heading {dir}.
  - **join**: You fall in with the {army} of {realm}. You will march with them to the next battle against {enemy}, in {days} days.
