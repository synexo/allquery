<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Set pieces

Kind `setpieces`: 13 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/setpieces/core-v3.json` | v3 | 3 | Stage 3 set pieces: rare rooms that put the new systems in reach (a lock to pick, gear to wield, hides to work). Each one is on its own stream, so they only appear in regions first drawn at version 3 or later. |
| `packs/setpieces/dungeons.json` | v8 | 10 | Set pieces in dungeons (generator v8): one theme each. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `biomes` | list of strings |  |
| `chance` | number | Per-room chance; keep set pieces rare. |
| `title` | string |  |
| `line` | string |  |
| `fixtures` | list of strings |  |
| `slots` | list of objects |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [assembly-cradle](setpieces.md#assembly-cradle) | An assembly cradle | v8 |
| [buried-garden](setpieces.md#buried-garden) | A buried garden | v8 |
| [collapsed-gallery](setpieces.md#collapsed-gallery) | A collapsed gallery | v8 |
| [escape-pod-bay](setpieces.md#escape-pod-bay) | An escape pod bay | v8 |
| [hall-of-the-dead-king](setpieces.md#hall-of-the-dead-king) | The hall of a dead king | v8 |
| [hidden-strongbox](setpieces.md#hidden-strongbox) | A cairn of piled stones | v3 |
| [hunters-camp](setpieces.md#hunters-camp) | An abandoned camp | v3 |
| [old-battlefield](setpieces.md#old-battlefield) | An old battlefield | v3 |
| [ossuary-shrine](setpieces.md#ossuary-shrine) | An ossuary shrine | v8 |
| [overseers-office](setpieces.md#overseers-office) | The overseer's office | v8 |
| [server-hall](setpieces.md#server-hall) | A dead server hall | v8 |
| [smugglers-cache-room](setpieces.md#smugglers-cache-room) | A smugglers' store | v8 |
| [squatters-den](setpieces.md#squatters-den) | A squatters' den | v8 |

<a id="assembly-cradle"></a>

### assembly-cradle

Since v8. Pack **dungeons** (`packs/setpieces/dungeons.json`).

- **biomes**: [foundry](biomes.md#foundry)
- **chance**: 0.04
- **title**: An assembly cradle
- **line**: A half-built machine hangs in a cradle of arms, waiting for parts that never came.
- **fixtures**: none
- **slots**
  - **kinds**: [servo](kinds.md#servo), [brass cog](kinds.md#brass-cog); **chance**: 0.8
  - **kinds**: [power cell](kinds.md#power-cell); **chance**: 0.5
  - **kinds**: [repair kit](kinds.md#repair-kit); **chance**: 0.3

<a id="buried-garden"></a>

### buried-garden

Since v8. Pack **dungeons** (`packs/setpieces/dungeons.json`).

- **biomes**: [undercity](biomes.md#undercity)
- **chance**: 0.04
- **title**: A buried garden
- **line**: Under a shaft of daylight, old planters have run wild into a small green room.
- **fixtures**: none
- **slots**
  - **kinds**: [berries](kinds.md#berries), [flower](kinds.md#flower); **chance**: 0.8
  - **kinds**: [seed packet](kinds.md#seed-packet), [herb seedling](kinds.md#herb-seedling); **chance**: 0.5
  - **kinds**: [jar of honey](kinds.md#jar-of-honey); **chance**: 0.4

<a id="collapsed-gallery"></a>

### collapsed-gallery

Since v8. Pack **dungeons** (`packs/setpieces/dungeons.json`).

- **biomes**: [mine](biomes.md#mine)
- **chance**: 0.04
- **title**: A collapsed gallery
- **line**: Half the gallery has come down; a miner's pack lies crushed under the fall.
- **fixtures**: none
- **slots**
  - **kinds**: [kerosene lamp](kinds.md#kerosene-lamp), [rope](kinds.md#rope); **chance**: 0.7
  - **kinds**: [ghost rock](kinds.md#ghost-rock); **chance**: 0.4
  - **kinds**: [silver dollar](kinds.md#silver-dollar), [pocket watch](kinds.md#pocket-watch); **chance**: 0.3

<a id="escape-pod-bay"></a>

### escape-pod-bay

Since v8. Pack **dungeons** (`packs/setpieces/dungeons.json`).

- **biomes**: [derelict](biomes.md#derelict)
- **chance**: 0.04
- **title**: An escape pod bay
- **line**: Empty launch cradles line the bay; only one pod is left, its hatch jammed open.
- **fixtures**: [locker](kinds.md#locker)
- **slots**
  - **kinds**: [ration pack](kinds.md#ration-pack), [nutrient cube](kinds.md#nutrient-cube); **chance**: 0.7
  - **kinds**: [bacta patch](kinds.md#bacta-patch); **chance**: 0.5
  - **kinds**: [blaster](kinds.md#blaster), [star chart](kinds.md#star-chart); **chance**: 0.3

<a id="hall-of-the-dead-king"></a>

### hall-of-the-dead-king

Since v8. Pack **dungeons** (`packs/setpieces/dungeons.json`).

- **biomes**: [tomb](biomes.md#tomb)
- **chance**: 0.04
- **title**: The hall of a dead king
- **line**: A long hall of painted pillars ends at a fallen statue of a crowned figure.
- **fixtures**: [toppled idol](kinds.md#toppled-idol)
- **slots**
  - **kinds**: [bronze obol](kinds.md#bronze-obol), [votive figurine](kinds.md#votive-figurine); **chance**: 0.8
  - **kinds**: [jade idol](kinds.md#jade-idol), [gold ring](kinds.md#gold-ring); **chance**: 0.3
  - **kinds**: [bronze spear](kinds.md#bronze-spear); **chance**: 0.3

<a id="hidden-strongbox"></a>

### hidden-strongbox

Since v3. Pack **core** (`packs/setpieces/core-v3.json`).

- **biomes**: [crags](biomes.md#crags), [hills](biomes.md#hills), [snow](biomes.md#snow), [shore](biomes.md#shore), [peak](biomes.md#peak)
- **chance**: 0.004
- **title**: A cairn of piled stones
- **line**: Under an overhang someone wedged an iron-bound box between two rocks and piled stones over it, not quite well enough.
- **fixtures**: [strongbox](kinds.md#strongbox)
- **slots**
  - **kinds**: [rag](kinds.md#rag), [bone](kinds.md#bone); **chance**: 0.5

<a id="hunters-camp"></a>

### hunters-camp

Since v3. Pack **core** (`packs/setpieces/core-v3.json`).

- **biomes**: [woods](biomes.md#woods), [forest](biomes.md#forest), [heath](biomes.md#heath)
- **chance**: 0.006
- **title**: An abandoned camp
- **line**: Someone made camp here and left in a hurry: a lean-to of branches half fallen in, and a ring of stones around cold ashes.
- **fixtures**: [cold hearth](kinds.md#cold-hearth)
- **slots**
  - **kinds**: [hide](kinds.md#hide), [pelt](kinds.md#pelt); **chance**: 0.7
  - **kinds**: [cord](kinds.md#cord); **chance**: 0.5
  - **kinds**: [spear](kinds.md#spear), [hunting bow](kinds.md#hunting-bow); **chance**: 0.25
  - **kinds**: [bone](kinds.md#bone); **chance**: 0.6

<a id="old-battlefield"></a>

### old-battlefield

Since v3. Pack **core** (`packs/setpieces/core-v3.json`).

- **biomes**: [meadow](biomes.md#meadow), [hills](biomes.md#hills), [heath](biomes.md#heath), [scrub](biomes.md#scrub)
- **chance**: 0.004
- **title**: An old battlefield
- **line**: Bones lie half sunk in the turf here, among rust-red shapes that were once weapons. The grass grows thin and pale.
- **fixtures**: [bone](kinds.md#bone)
- **slots**
  - **kinds**: [crude blade](kinds.md#crude-blade), [short sword](kinds.md#short-sword), [rebar club](kinds.md#rebar-club); **chance**: 0.6
  - **kinds**: [bone](kinds.md#bone); **chance**: 0.8
  - **kinds**: [chain shirt](kinds.md#chain-shirt), [leather jerkin](kinds.md#leather-jerkin); **chance**: 0.15

<a id="ossuary-shrine"></a>

### ossuary-shrine

Since v8. Pack **dungeons** (`packs/setpieces/dungeons.json`).

- **biomes**: [crypt](biomes.md#crypt)
- **chance**: 0.04
- **title**: An ossuary shrine
- **line**: Skulls are stacked into an arch around a small altar, and someone still leaves candles here.
- **fixtures**: [offering bowl](kinds.md#offering-bowl)
- **slots**
  - **kinds**: [candle](kinds.md#candle); **chance**: 0.8
  - **kinds**: [holy water](kinds.md#holy-water), [warding charm](kinds.md#warding-charm); **chance**: 0.4
  - **kinds**: [coin](kinds.md#coin), [silver dagger](kinds.md#silver-dagger); **chance**: 0.3

<a id="overseers-office"></a>

### overseers-office

Since v8. Pack **dungeons** (`packs/setpieces/dungeons.json`).

- **biomes**: [bunker](biomes.md#bunker)
- **chance**: 0.04
- **title**: The overseer's office
- **line**: A desk sits behind armoured glass; a terminal on it still shows a list of names.
- **fixtures**: [locker](kinds.md#locker)
- **slots**
  - **kinds**: [purified water](kinds.md#purified-water), [canned beans](kinds.md#canned-beans); **chance**: 0.7
  - **kinds**: [stimpak](kinds.md#stimpak), [rad-away](kinds.md#rad-away); **chance**: 0.5
  - **kinds**: [pre-war chip](kinds.md#pre-war-chip); **chance**: 0.25

<a id="server-hall"></a>

### server-hall

Since v8. Pack **dungeons** (`packs/setpieces/dungeons.json`).

- **biomes**: [vault](biomes.md#vault)
- **chance**: 0.04
- **title**: A dead server hall
- **line**: Rows of black cabinets fill the room, one rack still blinking green.
- **fixtures**: [locker](kinds.md#locker)
- **slots**
  - **kinds**: [data chip](kinds.md#data-chip); **chance**: 0.8
  - **kinds**: [compute core](kinds.md#compute-core); **chance**: 0.3
  - **kinds**: [merit token](kinds.md#merit-token), [time credit slip](kinds.md#time-credit-slip); **chance**: 0.5

<a id="smugglers-cache-room"></a>

### smugglers-cache-room

Since v8. Pack **dungeons** (`packs/setpieces/dungeons.json`).

- **biomes**: [grotto](biomes.md#grotto)
- **chance**: 0.04
- **title**: A smugglers' store
- **line**: Barrels and crates are stacked high in a dry hollow above the tide line.
- **fixtures**: [chest](kinds.md#chest)
- **slots**
  - **kinds**: [cask of rum](kinds.md#cask-of-rum); **chance**: 0.7
  - **kinds**: [doubloon](kinds.md#doubloon); **chance**: 0.6
  - **kinds**: [flintlock](kinds.md#flintlock), [cutlass](kinds.md#cutlass); **chance**: 0.3

<a id="squatters-den"></a>

### squatters-den

Since v8. Pack **dungeons** (`packs/setpieces/dungeons.json`).

- **biomes**: [sewer](biomes.md#sewer)
- **chance**: 0.04
- **title**: A squatters' den
- **line**: Mattresses and a cold cookpot fill a dry side chamber; the people who lived here left fast.
- **fixtures**: none
- **slots**
  - **kinds**: [bowl of noodles](kinds.md#bowl-of-noodles), [ration bar](kinds.md#ration-bar); **chance**: 0.7
  - **kinds**: [stim injector](kinds.md#stim-injector); **chance**: 0.4
  - **kinds**: [credstick](kinds.md#credstick), [data chip](kinds.md#data-chip); **chance**: 0.3
