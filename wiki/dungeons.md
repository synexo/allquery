<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Dungeons

Kind `dungeons`: 10 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/dungeons/core.json` | v8 | 10 | Dungeons (generator v8): one may lie under a region, themed by the genre of the land above. Foes and loot are lists by depth, shallow to deep; guardians keep the hoard on the last level. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `word` | string | What people call it (a crypt, a sea cave). |
| `genres` | list of strings | Genres of the land above where it may lie. |
| `biome` | string | The biome of its rooms: their look, lines and objects. |
| `chance` | number | Chance a version 8 region of one of its genres holds it. |
| `levels` | list of integers | Fewest and most levels. |
| `names` | list of strings | Names; {name} is drawn from the place grammar. |
| `foes` | list | Who lairs there, a list of creatures per depth band, shallow to deep. |
| `guardians` | list of strings | Who keeps the hoard on the last level. |
| `loot` | list | What lies in dead ends and caches, a list of kinds per depth band, shallow to deep; the last band fills the hoard. |
| `key` | string | The kind of key that lies before each level's locked door. |
| `door` | string | The kind of each level's locked door (a thing with a lock). |
| `hoard` | string | What holds the hoard on the last level. |
| `entrance` | string | Said at the entrance on the ground; {name} is the dungeon's name. |
| `stairs` | string | What the stairs down are, said on each level. |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [bunker](dungeons.md#bunker) | bunker | v8 |
| [crypt](dungeons.md#crypt) | crypt | v8 |
| [derelict](dungeons.md#derelict) | derelict | v8 |
| [foundry](dungeons.md#foundry) | foundry | v8 |
| [grotto](dungeons.md#grotto) | sea cave | v8 |
| [mine](dungeons.md#mine) | mine | v8 |
| [sewer](dungeons.md#sewer) | sewer | v8 |
| [tomb](dungeons.md#tomb) | tomb | v8 |
| [undercity](dungeons.md#undercity) | undercity | v8 |
| [vault](dungeons.md#vault) | vault | v8 |

<a id="bunker"></a>

### bunker

Since v8. Pack **dungeons** (`packs/dungeons/core.json`).

- **word**: bunker
- **genres**: [post-apocalypse](genres.md#post-apocalypse), [nuclear-wastes](genres.md#nuclear-wastes)
- **biome**: [bunker](biomes.md#bunker)
- **chance**: 0.22
- **levels**: 2, 5
- **names**: Vault {name}, the {name} Bunker, Shelter {name}
- **foes**
  - 1: [rad-rat](creatures.md#rad-rat), [glow-roach](creatures.md#glow-roach), [scrap-crawler](creatures.md#scrap-crawler)
  - 2: [raider](creatures.md#raider), [ghoul](creatures.md#ghoul), [glass-scorpion](creatures.md#glass-scorpion)
  - 3: [ghoul](creatures.md#ghoul), [mutant-brute](creatures.md#mutant-brute), [glass-scorpion](creatures.md#glass-scorpion)
- **guardians**: [vault-horror](creatures.md#vault-horror), [behemoth](creatures.md#behemoth), [mutant-brute](creatures.md#mutant-brute)
- **loot**
  - 1: [bottle cap](kinds.md#bottle-cap), [canned beans](kinds.md#canned-beans), [rad pills](kinds.md#rad-pills), [purified water](kinds.md#purified-water)
  - 2: [pipe gun](kinds.md#pipe-gun), [stimpak](kinds.md#stimpak), [rad-away](kinds.md#rad-away), [scrap plate](kinds.md#scrap-plate)
  - 3: [pre-war chip](kinds.md#pre-war-chip), [rad suit](kinds.md#rad-suit), [stimpak](kinds.md#stimpak), [geiger counter](kinds.md#geiger-counter)
- **key**: [keycard](kinds.md#keycard)
- **door**: [blast door](kinds.md#blast-door)
- **hoard**: [locker](kinds.md#locker)
- **entrance**: A rusted blast hatch stands open on stairs going down: the way into {name}.
- **stairs**: Concrete stairs

<a id="crypt"></a>

### crypt

Since v8. Pack **dungeons** (`packs/dungeons/core.json`).

- **word**: crypt
- **genres**: [high-fantasy](genres.md#high-fantasy), [wild](genres.md#wild), [supernatural](genres.md#supernatural)
- **biome**: [crypt](biomes.md#crypt)
- **chance**: 0.22
- **levels**: 2, 5
- **names**: the Crypt of {name}, the Barrow of {name}, {name}'s Tomb
- **foes**
  - 1: [bats](creatures.md#bats), [cave-spider](creatures.md#cave-spider), [restless-ghost](creatures.md#restless-ghost), [goblin](creatures.md#goblin)
  - 2: [goblin](creatures.md#goblin), [restless-ghost](creatures.md#restless-ghost), [wolf](creatures.md#wolf), [cave-spider](creatures.md#cave-spider)
  - 3: [troll](creatures.md#troll), [black-dog](creatures.md#black-dog), [restless-ghost](creatures.md#restless-ghost), [bog-lurker](creatures.md#bog-lurker)
- **guardians**: [barrow-king](creatures.md#barrow-king), [troll](creatures.md#troll), [wendigo](creatures.md#wendigo)
- **loot**
  - 1: [candle](kinds.md#candle), [bone](kinds.md#bone), [coin](kinds.md#coin), [silver dagger](kinds.md#silver-dagger), [healing herb](kinds.md#healing-herb)
  - 2: [rune blade](kinds.md#rune-blade), [warding charm](kinds.md#warding-charm), [gold ring](kinds.md#gold-ring), [healing salve](kinds.md#healing-salve), [chain shirt](kinds.md#chain-shirt)
  - 3: [jewelled torc](kinds.md#jewelled-torc), [gold cup](kinds.md#gold-cup), [holy water](kinds.md#holy-water), [mana crystal](kinds.md#mana-crystal)
- **key**: [iron key](kinds.md#iron-key)
- **door**: [barred door](kinds.md#barred-door)
- **hoard**: [strongbox](kinds.md#strongbox)
- **entrance**: Worn steps lead down into the dark here: the way into {name}.
- **stairs**: Worn stone steps

<a id="derelict"></a>

### derelict

Since v8. Pack **dungeons** (`packs/dungeons/core.json`).

- **word**: derelict
- **genres**: [space-opera](genres.md#space-opera)
- **biome**: [derelict](biomes.md#derelict)
- **chance**: 0.22
- **levels**: 2, 5
- **names**: the Wreck of the {name}, the Derelict {name}, the Buried Ship {name}
- **foes**
  - 1: [void-raider](creatures.md#void-raider), [rad-rat](creatures.md#rad-rat)
  - 2: [void-raider](creatures.md#void-raider), [xeno-stalker](creatures.md#xeno-stalker)
  - 3: [xeno-stalker](creatures.md#xeno-stalker), [void-raider](creatures.md#void-raider)
- **guardians**: [xeno-stalker](creatures.md#xeno-stalker), [war-frame](creatures.md#war-frame)
- **loot**
  - 1: [ration pack](kinds.md#ration-pack), [bacta patch](kinds.md#bacta-patch), [galactic credit chit](kinds.md#galactic-credit-chit), [nutrient cube](kinds.md#nutrient-cube)
  - 2: [blaster](kinds.md#blaster), [vibro-blade](kinds.md#vibro-blade), [power cell](kinds.md#power-cell), [star chart](kinds.md#star-chart)
  - 3: [alien salvage](kinds.md#alien-salvage), [compute core](kinds.md#compute-core), [star iron](kinds.md#star-iron), [pre-war chip](kinds.md#pre-war-chip)
- **key**: [keycard](kinds.md#keycard)
- **door**: [blast door](kinds.md#blast-door)
- **hoard**: [locker](kinds.md#locker)
- **entrance**: The broken hull of a buried ship opens on a shaft going down: the way into {name}.
- **stairs**: A maintenance shaft

<a id="foundry"></a>

### foundry

Since v8. Pack **dungeons** (`packs/dungeons/core.json`).

- **word**: foundry
- **genres**: [robots](genres.md#robots)
- **biome**: [foundry](biomes.md#foundry)
- **chance**: 0.22
- **levels**: 2, 5
- **names**: the {name} Foundry, Assembly Deep {name}, the {name} Works
- **foes**
  - 1: [scrap-crawler](creatures.md#scrap-crawler), [rogue-drone](creatures.md#rogue-drone)
  - 2: [scrap-crawler](creatures.md#scrap-crawler), [rogue-drone](creatures.md#rogue-drone), [runaway-automaton](creatures.md#runaway-automaton)
  - 3: [runaway-automaton](creatures.md#runaway-automaton), [rogue-drone](creatures.md#rogue-drone)
- **guardians**: [war-frame](creatures.md#war-frame)
- **loot**
  - 1: [scrap](kinds.md#scrap), [servo](kinds.md#servo), [brass cog](kinds.md#brass-cog), [power cell](kinds.md#power-cell)
  - 2: [repair kit](kinds.md#repair-kit), [arc welder](kinds.md#arc-welder), [power cell](kinds.md#power-cell), [servo](kinds.md#servo)
  - 3: [compute core](kinds.md#compute-core), [pre-war chip](kinds.md#pre-war-chip), [star iron](kinds.md#star-iron)
- **key**: [keycard](kinds.md#keycard)
- **door**: [blast door](kinds.md#blast-door)
- **hoard**: [locker](kinds.md#locker)
- **entrance**: A loading ramp runs down into a humming dark: the way into {name}.
- **stairs**: A cargo ramp

<a id="grotto"></a>

### grotto

Since v8. Pack **dungeons** (`packs/dungeons/core.json`).

- **word**: sea cave
- **genres**: [pirates](genres.md#pirates)
- **biome**: [grotto](biomes.md#grotto)
- **chance**: 0.22
- **levels**: 2, 4
- **names**: {name}'s Grotto, the Smugglers' Cave of {name}, the Drowned Caves of {name}
- **foes**
  - 1: [crab](creatures.md#crab), [bats](creatures.md#bats), [drowned-sailor](creatures.md#drowned-sailor)
  - 2: [drowned-sailor](creatures.md#drowned-sailor), [cave-spider](creatures.md#cave-spider), [crab](creatures.md#crab)
  - 3: [drowned-sailor](creatures.md#drowned-sailor), [bog-lurker](creatures.md#bog-lurker)
- **guardians**: [sea-serpent](creatures.md#sea-serpent), [drowned-sailor](creatures.md#drowned-sailor)
- **loot**
  - 1: [doubloon](kinds.md#doubloon), [salted fish](kinds.md#salted-fish), [rope](kinds.md#rope), [message in a bottle](kinds.md#message-in-a-bottle)
  - 2: [cutlass](kinds.md#cutlass), [flintlock](kinds.md#flintlock), [doubloon](kinds.md#doubloon), [cask of rum](kinds.md#cask-of-rum)
  - 3: [gold cup](kinds.md#gold-cup), [jewelled torc](kinds.md#jewelled-torc), [doubloon](kinds.md#doubloon), [star chart](kinds.md#star-chart)
- **key**: [iron key](kinds.md#iron-key)
- **door**: [barred door](kinds.md#barred-door)
- **hoard**: [chest](kinds.md#chest)
- **entrance**: A cleft in the rocks drops down to the sound of the sea: the way into {name}.
- **stairs**: Slick rock steps

<a id="mine"></a>

### mine

Since v8. Pack **dungeons** (`packs/dungeons/core.json`).

- **word**: mine
- **genres**: [steampunk](genres.md#steampunk), [weird-west](genres.md#weird-west)
- **biome**: [mine](biomes.md#mine)
- **chance**: 0.2
- **levels**: 2, 5
- **names**: the {name} Mine, the {name} Diggings, {name}'s Shaft
- **foes**
  - 1: [bats](creatures.md#bats), [rattler](creatures.md#rattler), [cave-spider](creatures.md#cave-spider)
  - 2: [clockwork-hound](creatures.md#clockwork-hound), [rattler](creatures.md#rattler), [cave-spider](creatures.md#cave-spider)
  - 3: [runaway-automaton](creatures.md#runaway-automaton), [black-dog](creatures.md#black-dog), [bog-lurker](creatures.md#bog-lurker)
- **guardians**: [runaway-automaton](creatures.md#runaway-automaton), [wendigo](creatures.md#wendigo)
- **loot**
  - 1: [coal sack](kinds.md#coal-sack), [rope](kinds.md#rope), [kerosene lamp](kinds.md#kerosene-lamp), [brass cog](kinds.md#brass-cog)
  - 2: [ghost rock](kinds.md#ghost-rock), [pocket watch](kinds.md#pocket-watch), [silver dollar](kinds.md#silver-dollar), [six-shooter](kinds.md#six-shooter)
  - 3: [ghost rock](kinds.md#ghost-rock), [aether crystal](kinds.md#aether-crystal), [gold cup](kinds.md#gold-cup), [steam pistol](kinds.md#steam-pistol)
- **key**: [iron key](kinds.md#iron-key)
- **door**: [barred door](kinds.md#barred-door)
- **hoard**: [strongbox](kinds.md#strongbox)
- **entrance**: A timbered shaft with a rusted cage lift goes down here: the way into {name}.
- **stairs**: A ladder bolted to the rock

<a id="sewer"></a>

### sewer

Since v8. Pack **dungeons** (`packs/dungeons/core.json`).

- **word**: sewer
- **genres**: [cyberpunk](genres.md#cyberpunk)
- **biome**: [sewer](biomes.md#sewer)
- **chance**: 0.2
- **levels**: 2, 4
- **names**: the {name} Sewers, Undercity Drain {name}, the {name} Tunnels
- **foes**
  - 1: [rad-rat](creatures.md#rad-rat), [rogue-drone](creatures.md#rogue-drone), [bats](creatures.md#bats)
  - 2: [rogue-drone](creatures.md#rogue-drone), [cyber-psycho](creatures.md#cyber-psycho), [rad-rat](creatures.md#rad-rat)
  - 3: [cyber-psycho](creatures.md#cyber-psycho), [rogue-drone](creatures.md#rogue-drone)
- **guardians**: [cyber-psycho](creatures.md#cyber-psycho), [war-frame](creatures.md#war-frame)
- **loot**
  - 1: [credstick](kinds.md#credstick), [bowl of noodles](kinds.md#bowl-of-noodles), [stim injector](kinds.md#stim-injector), [scrap](kinds.md#scrap)
  - 2: [mono-knife](kinds.md#mono-knife), [data chip](kinds.md#data-chip), [power cell](kinds.md#power-cell), [smart pistol](kinds.md#smart-pistol)
  - 3: [compute core](kinds.md#compute-core), [pre-war chip](kinds.md#pre-war-chip), [data chip](kinds.md#data-chip), [credstick](kinds.md#credstick)
- **key**: [keycard](kinds.md#keycard)
- **door**: [blast door](kinds.md#blast-door)
- **hoard**: [locker](kinds.md#locker)
- **entrance**: A grate stands open on a ladder into the dark: the way into {name}.
- **stairs**: A rusted service ladder

<a id="tomb"></a>

### tomb

Since v8. Pack **dungeons** (`packs/dungeons/core.json`).

- **word**: tomb
- **genres**: [mythology](genres.md#mythology), [sword-sorcery](genres.md#sword-sorcery)
- **biome**: [tomb](biomes.md#tomb)
- **chance**: 0.22
- **levels**: 2, 5
- **names**: the Tomb of {name}, the Labyrinth of {name}, the Hollow of {name}
- **foes**
  - 1: [bats](creatures.md#bats), [cave-spider](creatures.md#cave-spider), [serpent-man](creatures.md#serpent-man)
  - 2: [serpent-man](creatures.md#serpent-man), [harpy](creatures.md#harpy), [sabre-cat](creatures.md#sabre-cat)
  - 3: [bronze-bull](creatures.md#bronze-bull), [sabre-cat](creatures.md#sabre-cat), [serpent-man](creatures.md#serpent-man)
- **guardians**: [bronze-bull](creatures.md#bronze-bull), [barrow-king](creatures.md#barrow-king)
- **loot**
  - 1: [bronze obol](kinds.md#bronze-obol), [votive figurine](kinds.md#votive-figurine), [bronze dagger](kinds.md#bronze-dagger), [olive branch](kinds.md#olive-branch)
  - 2: [bronze spear](kinds.md#bronze-spear), [jade idol](kinds.md#jade-idol), [gold ring](kinds.md#gold-ring), [amphora of oil](kinds.md#amphora-of-oil)
  - 3: [jade idol](kinds.md#jade-idol), [gold cup](kinds.md#gold-cup), [jewelled torc](kinds.md#jewelled-torc), [great axe](kinds.md#great-axe)
- **key**: [iron key](kinds.md#iron-key)
- **door**: [barred door](kinds.md#barred-door)
- **hoard**: [strongbox](kinds.md#strongbox)
- **entrance**: A stone doorway carved with faded figures opens on stairs down: the way into {name}.
- **stairs**: Steep carved stairs

<a id="undercity"></a>

### undercity

Since v8. Pack **dungeons** (`packs/dungeons/core.json`).

- **word**: undercity
- **genres**: [solarpunk](genres.md#solarpunk), [utopia](genres.md#utopia)
- **biome**: [undercity](biomes.md#undercity)
- **chance**: 0.18
- **levels**: 2, 4
- **names**: the Old Underways of {name}, the {name} Undercity, the Roots of {name}
- **foes**
  - 1: [blight-beetle](creatures.md#blight-beetle), [bats](creatures.md#bats), [compliance-drone](creatures.md#compliance-drone)
  - 2: [rewilded-bear](creatures.md#rewilded-bear), [cave-spider](creatures.md#cave-spider), [blight-beetle](creatures.md#blight-beetle)
  - 3: [rewilded-bear](creatures.md#rewilded-bear), [bog-lurker](creatures.md#bog-lurker)
- **guardians**: [rewilded-bear](creatures.md#rewilded-bear), [runaway-automaton](creatures.md#runaway-automaton)
- **loot**
  - 1: [seed packet](kinds.md#seed-packet), [jar of honey](kinds.md#jar-of-honey), [solar lantern](kinds.md#solar-lantern), [algae cake](kinds.md#algae-cake)
  - 2: [pruning hook](kinds.md#pruning-hook), [herb seedling](kinds.md#herb-seedling), [art print](kinds.md#art-print), [seed packet](kinds.md#seed-packet)
  - 3: [mana crystal](kinds.md#mana-crystal), [gold ring](kinds.md#gold-ring), [jade idol](kinds.md#jade-idol)
- **key**: [iron key](kinds.md#iron-key)
- **door**: [barred door](kinds.md#barred-door)
- **hoard**: [chest](kinds.md#chest)
- **entrance**: Overgrown steps lead down to the forgotten ways under the town: the way into {name}.
- **stairs**: Root-wrapped stairs

<a id="vault"></a>

### vault

Since v8. Pack **dungeons** (`packs/dungeons/core.json`).

- **word**: vault
- **genres**: [cyberpunk](genres.md#cyberpunk), [utopia](genres.md#utopia)
- **biome**: [vault](biomes.md#vault)
- **chance**: 0.16
- **levels**: 2, 5
- **names**: the {name} Vault, the {name} Archive, Sublevel {name}
- **foes**
  - 1: [compliance-drone](creatures.md#compliance-drone), [rogue-drone](creatures.md#rogue-drone)
  - 2: [rogue-drone](creatures.md#rogue-drone), [compliance-drone](creatures.md#compliance-drone), [cyber-psycho](creatures.md#cyber-psycho)
  - 3: [cyber-psycho](creatures.md#cyber-psycho), [rogue-drone](creatures.md#rogue-drone)
- **guardians**: [war-frame](creatures.md#war-frame), [runaway-automaton](creatures.md#runaway-automaton)
- **loot**
  - 1: [merit token](kinds.md#merit-token), [calm patch](kinds.md#calm-patch), [time credit slip](kinds.md#time-credit-slip), [data chip](kinds.md#data-chip)
  - 2: [stun baton](kinds.md#stun-baton), [credstick](kinds.md#credstick), [compute core](kinds.md#compute-core), [comm band](kinds.md#comm-band)
  - 3: [pre-war chip](kinds.md#pre-war-chip), [compute core](kinds.md#compute-core), [prototype core](kinds.md#prototype-core)
- **key**: [keycard](kinds.md#keycard)
- **door**: [blast door](kinds.md#blast-door)
- **hoard**: [locker](kinds.md#locker)
- **entrance**: A sealed service hatch stands ajar over stairs going down: the way into {name}.
- **stairs**: A spiral of steel stairs
