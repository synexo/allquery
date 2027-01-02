<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Genres

Kind `genres`: 15 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/genres/cyberpunk.json` | v5 | 1 | Cyberpunk: neon sprawls under corporate towers. Strong where tech is high, order corporate and the world gone to seed. |
| `packs/genres/high-fantasy.json` | v2 | 1 | High fantasy: wild magic, old kingdoms, gods and bells. Strong where magic runs high and machines are few. |
| `packs/genres/mythology.json` | v5 | 1 | Mythology: gods walk close to the earth, heroes are made in the agora, and monsters are sent as punishment. Strong where divinity runs high and magic answers prayer. |
| `packs/genres/nuclear-wastes.json` | v5 | 1 | Nuclear wastes: shelter towns in a glowing ruin. Strong where decay and strangeness are both high. |
| `packs/genres/pirates.json` | v5 | 1 | Pirates: coves, ships and plunder. Strong where the sea axis runs high and the law runs thin. |
| `packs/genres/post-apocalypse.json` | v2 | 1 | Post-apocalypse: the ruins of a machine age, scavengers and walled holdfasts. Strong where tech and decay both run high. |
| `packs/genres/robots.json` | v5 | 1 | Robots: depots of machines who have built a world without their makers. Strong where tech and strangeness are high and the gods are far. |
| `packs/genres/solarpunk.json` | v5 | 1 | Solarpunk: green commons that mend the world. Strong where decay has been turned back and tech serves the land. |
| `packs/genres/space-opera.json` | v5 | 1 | Space opera: starports, starships and empires. Strong where scale is vast and tech high. |
| `packs/genres/steampunk.json` | v5 | 1 | Steampunk: brass, steam and airships under a Governor's order. Strong where tech and order both run high and nothing has decayed yet. |
| `packs/genres/supernatural.json` | v5 | 1 | Supernatural: quiet towns where things come out at night. Strong where strangeness runs high and the gods are near. |
| `packs/genres/sword-sorcery.json` | v5 | 1 | Sword and sorcery: lawless steadings, mead halls and sorcerers in black towers. Strong where magic is dark and order is weak. |
| `packs/genres/utopia.json` | v5 | 1 | Utopia: white arcologies where everyone is happy, or else. Strong where order is very high and nothing decays. |
| `packs/genres/weird-west.json` | v5 | 1 | Weird west: frontier towns, outlaws and strange things in the desert. Strong where order is weak and strangeness high. |
| `packs/genres/wild.json` | v2 | 1 | The wild: quiet, half-empty country of shepherds and hamlets. The background genre wherever no other force is strong. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `name` | string |  |
| `base` | number |  |
| `axes` | object |  |
| `costumes` | object |  |
| `air` | list of strings |  |
| `airChance` | number |  |
| `finds` | list of objects |  |
| `settlement` | object |  |
| `road` | object |  |
| `people` | list of strings |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [cyberpunk](genres.md#cyberpunk) | cyberpunk | v5 |
| [high-fantasy](genres.md#high-fantasy) | high fantasy | v2 |
| [mythology](genres.md#mythology) | mythology | v5 |
| [nuclear-wastes](genres.md#nuclear-wastes) | nuclear wastes | v5 |
| [pirates](genres.md#pirates) | pirates | v5 |
| [post-apocalypse](genres.md#post-apocalypse) | post-apocalypse | v2 |
| [robots](genres.md#robots) | robots | v5 |
| [solarpunk](genres.md#solarpunk) | solarpunk | v5 |
| [space-opera](genres.md#space-opera) | space opera | v5 |
| [steampunk](genres.md#steampunk) | steampunk | v5 |
| [supernatural](genres.md#supernatural) | supernatural | v5 |
| [sword-sorcery](genres.md#sword-sorcery) | sword and sorcery | v5 |
| [utopia](genres.md#utopia) | utopia | v5 |
| [weird-west](genres.md#weird-west) | weird west | v5 |
| [wild](genres.md#wild) | the wild | v2 |

<a id="cyberpunk"></a>

### cyberpunk

Since v5. Pack **core** (`packs/genres/cyberpunk.json`).

- **name**: cyberpunk
- **base**: 3.5
- **axes**: tech 1.6, order 0.6, decay 0.6, divinity -0.5
- **shuns**: magic
- **costumes**
  - **currency**: credits
  - **healer**: street doc
  - **light**: neon tube
  - **energy**: the grid
  - **vessel**: maglev
  - **threat**: the corporations
  - **ruler**: the board
  - **faith**: the Net
- **air**: Rain hisses on hot neon. Somewhere an ad sings your name., A drone buzzes overhead, its red eye sweeping the street., The air tastes of ozone and frying noodles., A billboard flickers, and for a second shows a face you don't know, crying.
- **airChance**: 0.5
- **finds**
  - **kind**: [credstick](kinds.md#credstick); **chance**: 0.015
  - **kind**: [data chip](kinds.md#data-chip); **chance**: 0.012
  - **kind**: [stim injector](kinds.md#stim-injector); **chance**: 0.004
  - **kind**: [vending machine](kinds.md#vending-machine); **chance**: 0.01; **biomes**: [meadow](biomes.md#meadow), [heath](biomes.md#heath), [scrub](biomes.md#scrub), [hills](biomes.md#hills), [shore](biomes.md#shore)
- **settlement**
  - **chance**: 0.6
  - **names**: [sprawl](names.md#sprawl)
  - **word**: sprawl
  - **square**: A plaza under the holo-billboards
  - **street**: A neon-lit alley
  - **lines**: Towers of glass and concrete crowd together, wrapped in neon., Stalls and noodle bars fill every gap beneath the walkways., A corporate arcology looms over everything, its top lost in cloud.
  - **buildings**: megablock, noodle bar, holo-billboard
  - **trades**
    - **id**: street-docs; **word**: street docs; **kind**: chop shop
    - **id**: fixers; **word**: fixers; **kind**: fixer booth
    - **id**: netrunners; **word**: netrunners; **kind**: net den
  - **elder**: corp-liaison
  - **residents**: street-doc, fixer, netrunner, noodle-cook, enforcer
- **road**
  - **title**: An expressway
  - **line**: An elevated expressway runs {dirs} on concrete pillars, humming with traffic you never see.
- **people**: [netrunner](people.md#netrunner), [courier-cy](people.md#courier-cy), [pedlar](people.md#pedlar)

**Named by**: [compass (artifacts)](artifacts.md#compass), [core (artifacts)](artifacts.md#core), [hologram (artworks)](artworks.md#hologram), [cyber-arm (augments)](augments.md#cyber-arm), [dermal-plating (augments)](augments.md#dermal-plating), [filter-lungs (augments)](augments.md#filter-lungs), [lingo-chip (augments)](augments.md#lingo-chip), [optic-implant (augments)](augments.md#optic-implant), [sprint-legs (augments)](augments.md#sprint-legs), [wiped (backstories)](backstories.md#wiped), [cyberpunk (bounties)](bounties.md#cyberpunk), [drug (brewstyles)](brewstyles.md#drug), [cyber-psycho (creatures)](creatures.md#cyber-psycho), [rogue-drone (creatures)](creatures.md#rogue-drone), [rogue-enforcer (creatures)](creatures.md#rogue-enforcer), [spy-rotor (creatures)](creatures.md#spy-rotor), [neon-kin (cultures)](cultures.md#neon-kin), [cy-fixer (dealers)](dealers.md#cy-fixer), [backup-death (deaths)](deaths.md#backup-death), [fleet-arrival (disasters)](disasters.md#fleet-arrival), [great-storm (disasters)](disasters.md#great-storm), [neural-static (diseases)](diseases.md#neural-static), [sewer (dungeons)](dungeons.md#sewer), [vault (dungeons)](dungeons.md#vault), [ghost-net (factions)](factions.md#ghost-net), [junk (forage)](forage.md#junk), [ghost-in-the-machine (forces)](forces.md#ghost-in-the-machine), [street-magic (forces)](forces.md#street-magic), [corporate-zone (governments)](governments.md#corporate-zone), [corp-wars (history)](history.md#corp-wars), [crate of chips (kinds)](kinds.md#crate-of-chips), [plaque (mysteries)](mysteries.md#plaque), [cure-illness (needs)](needs.md#cure-illness), [escort-traveller (needs)](needs.md#escort-traveller), [guard-home (needs)](needs.md#guard-home), [investigate-depths (needs)](needs.md#investigate-depths), [investigate-signal (needs)](needs.md#investigate-signal), [lost-apprentice (needs)](needs.md#lost-apprentice), [recover-cargo (needs)](needs.md#recover-cargo), [repair-circuit (needs)](needs.md#repair-circuit), [rescue-crew (needs)](needs.md#rescue-crew), [retrieve-data (needs)](needs.md#retrieve-data), [chromed (origins)](origins.md#chromed), [jump-pad (portals)](portals.md#jump-pad), [storm-drain (portals)](portals.md#storm-drain), [fab-plant (producers)](producers.md#fab-plant), [hydroponics (producers)](producers.md#hydroponics), [purifier (producers)](producers.md#purifier), [refinery (producers)](producers.md#refinery), [salvage-yard (producers)](producers.md#salvage-yard), [workshop (producers)](producers.md#workshop), [synthetic (races)](races.md#synthetic), [netrunner (roles)](roles.md#netrunner), [prefab dome (structures)](structures.md#prefab-dome), [hoverbike (transports)](transports.md#hoverbike), [shuttle (transports)](transports.md#shuttle), [black-ice-node (traps)](traps.md#black-ice-node), [laser-grid (traps)](traps.md#laser-grid), [monowire (traps)](traps.md#monowire), [needle-drones (traps)](traps.md#needle-drones), [sonic-emitter (traps)](traps.md#sonic-emitter), [turret (traps)](traps.md#turret), [runner (travellers)](travellers.md#runner), [seeker (travellers)](travellers.md#seeker), [trader (travellers)](travellers.md#trader), [acid-drizzle (weather)](weather.md#acid-drizzle), [neon-rain (weather)](weather.md#neon-rain)

<a id="high-fantasy"></a>

### high-fantasy

Since v2. Pack **core** (`packs/genres/high-fantasy.json`).

- **name**: high fantasy
- **axes**: magic 1.6, tech -1.1
- **costumes**
  - **currency**: silver crowns
  - **healer**: cleric
  - **light**: witchlight
  - **energy**: mana
  - **vessel**: griffon
  - **threat**: dragons
  - **ruler**: the old king
  - **faith**: the Bright Ones
- **air**: A faint chime hangs in the air, like a bell rung far away., Wisps of pale blue light drift between the stalks and vanish., The air tastes faintly of thunder, though the sky is clear., High above, something with great wings turns on the wind.
- **airChance**: 0.4
- **finds**
  - **kind**: [healing herb](kinds.md#healing-herb); **chance**: 0.03
  - **kind**: [rune blade](kinds.md#rune-blade); **chance**: 0.004
  - **kind**: [map scrap](kinds.md#map-scrap); **chance**: 0.008
  - **kind**: [tinderbox](kinds.md#tinderbox); **chance**: 0.008
- **settlement**
  - **chance**: 0.55
  - **names**: [place](names.md#place)
  - **word**: village
  - **square**: The market square
  - **street**: A cobbled street
  - **lines**: Timber houses lean together around a well, their eaves hung with charms., Smoke rises from carved chimneys, and somewhere a smith is hammering., Banners in faded colours hang from the gables.
  - **buildings**: timber hall, well, market stall, shrine bell
  - **trades**
    - **id**: smiths; **word**: smiths; **kind**: anvil
    - **id**: weavers; **word**: weavers; **kind**: loom
    - **id**: brewers; **word**: brewers; **kind**: brewing vat
    - **id**: herbalists; **word**: herbalists; **kind**: drying rack
  - **elder**: alderman
  - **residents**: smith, weaver, innkeeper, cleric, farmer
- **road**
  - **title**: The king's road
  - **line**: A cobbled road runs {dirs}, its stones worn smooth by centuries of feet.
- **people**: [knight-errant](people.md#knight-errant), [wandering-mage](people.md#wandering-mage), [herbalist](people.md#herbalist), [pedlar](people.md#pedlar)

**Named by**: [blade (artifacts)](artifacts.md#blade), [codex (artifacts)](artifacts.md#codex), [crown (artifacts)](artifacts.md#crown), [mural (artworks)](artworks.md#mural), [play (artworks)](artworks.md#play), [statue (artworks)](artworks.md#statue), [debt (backstories)](backstories.md#debt), [exile (backstories)](backstories.md#exile), [fire (backstories)](backstories.md#fire), [oath (backstories)](backstories.md#oath), [plague (backstories)](backstories.md#plague), [wander (backstories)](backstories.md#wander), [war (backstories)](backstories.md#war), [high-fantasy (bounties)](bounties.md#high-fantasy), [potion (brewstyles)](brewstyles.md#potion), [barrow-king (creatures)](creatures.md#barrow-king), [barrow-wight (creatures)](creatures.md#barrow-wight), [bear (creatures)](creatures.md#bear), [corpse-candle (creatures)](creatures.md#corpse-candle), [giant-badger (creatures)](creatures.md#giant-badger), [goblin (creatures)](creatures.md#goblin), [hill-ogre (creatures)](creatures.md#hill-ogre), [ice-drake (creatures)](creatures.md#ice-drake), [kobold (creatures)](creatures.md#kobold), [lynx (creatures)](creatures.md#lynx), [troll (creatures)](creatures.md#troll), [wisp (creatures)](creatures.md#wisp), [wolf (creatures)](creatures.md#wolf), [wyvern (creatures)](creatures.md#wyvern), [greenhollow (cultures)](cultures.md#greenhollow), [orrin (cultures)](cultures.md#orrin), [sunmarch (cultures)](cultures.md#sunmarch), [velish (cultures)](cultures.md#velish), [hf-cleric (dealers)](dealers.md#hf-cleric), [fantasy-death (deaths)](deaths.md#fantasy-death), [eruption (disasters)](disasters.md#eruption), [flood (disasters)](disasters.md#flood), [wild-surge (disasters)](disasters.md#wild-surge), [dread-dreams (diseases)](diseases.md#dread-dreams), [grey-cough (diseases)](diseases.md#grey-cough), [marsh-fever (diseases)](diseases.md#marsh-fever), [crypt (dungeons)](dungeons.md#crypt), [harvest-circle (factions)](factions.md#harvest-circle), [iron-order (factions)](factions.md#iron-order), [merchant-league (factions)](factions.md#merchant-league), [night-hands (factions)](factions.md#night-hands), [aether-engines (forces)](forces.md#aether-engines), [street-magic (forces)](forces.md#street-magic), [technomancy (forces)](forces.md#technomancy), [wild-magic (forces)](forces.md#wild-magic), [free-towns (governments)](governments.md#free-towns), [kingdom (governments)](governments.md#kingdom), [theocracy (governments)](governments.md#theocracy), [wild-magic (hazards)](hazards.md#wild-magic), [dragon-burned (history)](history.md#dragon-burned), [gate-opened (history)](history.md#gate-opened), [king-crowned (history)](history.md#king-crowned), [mages-war (history)](history.md#mages-war), [bolt of cloth (kinds)](kinds.md#bolt-of-cloth), [bundle of furs (kinds)](kinds.md#bundle-of-furs), [cask of ale (kinds)](kinds.md#cask-of-ale), [sack of grain (kinds)](kinds.md#sack-of-grain), [stone (mysteries)](mysteries.md#stone), [cure-illness (needs)](needs.md#cure-illness), [escort-traveller (needs)](needs.md#escort-traveller), [guard-home (needs)](needs.md#guard-home), [investigate-depths (needs)](needs.md#investigate-depths), [investigate-lights (needs)](needs.md#investigate-lights), [lost-child (needs)](needs.md#lost-child), [recover-heirloom (needs)](needs.md#recover-heirloom), [rescue-taken (needs)](needs.md#rescue-taken), [retrieve-relic (needs)](needs.md#retrieve-relic), [elf-kin (origins)](origins.md#elf-kin), [oath-sworn (origins)](origins.md#oath-sworn), [fairy-ring (portals)](portals.md#fairy-ring), [rift-gate (portals)](portals.md#rift-gate), [charcoal (producers)](producers.md#charcoal), [farm (producers)](producers.md#farm), [tannery (producers)](producers.md#tannery), [woodlot (producers)](producers.md#woodlot), [changeling (races)](races.md#changeling), [dwarf (races)](races.md#dwarf), [elf (races)](races.md#elf), [orc (races)](races.md#orc), [mage (roles)](roles.md#mage), [witch (roles)](roles.md#witch), [airship (transports)](transports.md#airship), [griffin (transports)](transports.md#griffin), [horse (transports)](transports.md#horse), [rowboat (transports)](transports.md#rowboat), [sloop (transports)](transports.md#sloop), [cursed-mirror (traps)](traps.md#cursed-mirror), [dragonfire-urn (traps)](traps.md#dragonfire-urn), [frost-glyph (traps)](traps.md#frost-glyph), [pit (traps)](traps.md#pit), [rune-ward (traps)](traps.md#rune-ward), [slitted-wall (traps)](traps.md#slitted-wall), [snare (traps)](traps.md#snare), [warding-bell (traps)](traps.md#warding-bell), [courier (travellers)](travellers.md#courier), [merchant (travellers)](travellers.md#merchant), [pilgrim (travellers)](travellers.md#pilgrim), [aurora (weather)](weather.md#aurora), [spell-wind (weather)](weather.md#spell-wind)

<a id="mythology"></a>

### mythology

Since v5. Pack **core** (`packs/genres/mythology.json`).

- **name**: mythology
- **base**: 1.57
- **axes**: divinity 1.7, magic 0.8, tech -0.6
- **costumes**
  - **currency**: bronze obols
  - **healer**: oracle
  - **light**: oil lamp
  - **energy**: the favour of the gods
  - **vessel**: trireme
  - **threat**: monsters sent by jealous gods
  - **ruler**: the tyrant
  - **faith**: the Twelve on the Mountain
- **air**: Somewhere above the clouds, thunder rolls once and stops, as if someone is listening., The scent of crushed thyme and old incense hangs on the warm air., A white bird circles three times overhead and flies west., Cicadas sing in the olive trees, loud and endless.
- **airChance**: 0.4
- **finds**
  - **kind**: [bronze obol](kinds.md#bronze-obol); **chance**: 0.02
  - **kind**: [votive figurine](kinds.md#votive-figurine); **chance**: 0.01
  - **kind**: [olive branch](kinds.md#olive-branch); **chance**: 0.03; **biomes**: [meadow](biomes.md#meadow), [hills](biomes.md#hills), [scrub](biomes.md#scrub), [heath](biomes.md#heath)
  - **kind**: [broken column](kinds.md#broken-column); **chance**: 0.012; **biomes**: [meadow](biomes.md#meadow), [hills](biomes.md#hills), [scrub](biomes.md#scrub), [heath](biomes.md#heath), [shore](biomes.md#shore)
- **settlement**
  - **chance**: 0.5
  - **names**: [polis](names.md#polis)
  - **word**: polis
  - **square**: The agora
  - **street**: A whitewashed street
  - **lines**: White houses climb the hillside around a marble temple., A stoa of columns shades the market from the sun., Statues of heroes stand in the square, their painted eyes chipped and staring.
  - **buildings**: marble temple, olive press, stoa
  - **trades**
    - **id**: potters; **word**: potters; **kind**: pottery wheel
    - **id**: oil-pressers; **word**: olive pressers; **kind**: olive press
    - **id**: smiths; **word**: bronze smiths; **kind**: anvil
  - **elder**: archon
  - **residents**: oracle, potter, bronze-smith, hoplite, farmer
- **road**
  - **title**: A sacred way
  - **line**: A paved sacred way runs {dirs}, lined with little shrines and stone markers.
- **people**: [rhapsode](people.md#rhapsode), [pilgrim-myth](people.md#pilgrim-myth), [pedlar](people.md#pedlar)

**Named by**: [blade (artifacts)](artifacts.md#blade), [codex (artifacts)](artifacts.md#codex), [crown (artifacts)](artifacts.md#crown), [idol (artifacts)](artifacts.md#idol), [mural (artworks)](artworks.md#mural), [statue (artworks)](artworks.md#statue), [oracle-told (backstories)](backstories.md#oracle-told), [mythology (bounties)](bounties.md#mythology), [potion (brewstyles)](brewstyles.md#potion), [brazen-ram (creatures)](creatures.md#brazen-ram), [bronze-bull (creatures)](creatures.md#bronze-bull), [harpy (creatures)](creatures.md#harpy), [siren (creatures)](creatures.md#siren), [hellenic (cultures)](cultures.md#hellenic), [myth-oracle (dealers)](dealers.md#myth-oracle), [shade-death (deaths)](deaths.md#shade-death), [eruption (disasters)](disasters.md#eruption), [wild-surge (disasters)](disasters.md#wild-surge), [gods-wrath (diseases)](diseases.md#gods-wrath), [tomb (dungeons)](dungeons.md#tomb), [hero-cult (factions)](factions.md#hero-cult), [automaton-guardians (forces)](forces.md#automaton-guardians), [machine-cult (forces)](forces.md#machine-cult), [polis-league (governments)](governments.md#polis-league), [hero-labours (history)](history.md#hero-labours), [titans-fell (history)](history.md#titans-fell), [amphora of oil (kinds)](kinds.md#amphora-of-oil), [stone (mysteries)](mysteries.md#stone), [cure-illness (needs)](needs.md#cure-illness), [escort-traveller (needs)](needs.md#escort-traveller), [guard-home (needs)](needs.md#guard-home), [investigate-depths (needs)](needs.md#investigate-depths), [investigate-lights (needs)](needs.md#investigate-lights), [lost-child (needs)](needs.md#lost-child), [recover-heirloom (needs)](needs.md#recover-heirloom), [rescue-taken (needs)](needs.md#rescue-taken), [retrieve-relic (needs)](needs.md#retrieve-relic), [demigod (origins)](origins.md#demigod), [fairy-ring (portals)](portals.md#fairy-ring), [rift-gate (portals)](portals.md#rift-gate), [charcoal (producers)](producers.md#charcoal), [farm (producers)](producers.md#farm), [fishery (producers)](producers.md#fishery), [tannery (producers)](producers.md#tannery), [woodlot (producers)](producers.md#woodlot), [elf (races)](races.md#elf), [god-born (races)](races.md#god-born), [priest (roles)](roles.md#priest), [camel (transports)](transports.md#camel), [flying carpet (transports)](transports.md#flying-carpet), [griffin (transports)](transports.md#griffin), [horse (transports)](transports.md#horse), [rowboat (transports)](transports.md#rowboat), [bronze-brazier (traps)](traps.md#bronze-brazier), [gorgon-mask (traps)](traps.md#gorgon-mask), [labyrinth-blade (traps)](traps.md#labyrinth-blade), [rolling-boulder (traps)](traps.md#rolling-boulder), [siren-crack (traps)](traps.md#siren-crack), [temple-ward (traps)](traps.md#temple-ward), [runner (travellers)](travellers.md#runner), [seeker (travellers)](travellers.md#seeker), [trader (travellers)](travellers.md#trader), [omen-storm (weather)](weather.md#omen-storm)

<a id="nuclear-wastes"></a>

### nuclear-wastes

Since v5. Pack **core** (`packs/genres/nuclear-wastes.json`).

- **name**: nuclear wastes
- **base**: 3.37
- **axes**: decay 1.6, strangeness 0.9, tech 0.7, order -0.4
- **costumes**
  - **currency**: water chits
  - **healer**: rad doctor
  - **light**: glowing tube
  - **energy**: salvaged reactors
  - **vessel**: lead-plated crawler
  - **threat**: the glow and what it made
  - **ruler**: the shelter warden
  - **faith**: the Children of the Atom
- **air**: The sky glows a sick green at the horizon., Your skin prickles. Somewhere near, the ground is hot., A geiger counter clicks faster and faster from somewhere, then stops., Ash falls like grey snow, warm on your face.
- **airChance**: 0.5
- **finds**
  - **kind**: [rad pills](kinds.md#rad-pills); **chance**: 0.008
  - **kind**: [geiger counter](kinds.md#geiger-counter); **chance**: 0.005
  - **kind**: [water chit](kinds.md#water-chit); **chance**: 0.015
  - **kind**: [warning sign](kinds.md#warning-sign); **chance**: 0.012; **biomes**: [meadow](biomes.md#meadow), [heath](biomes.md#heath), [scrub](biomes.md#scrub), [hills](biomes.md#hills), [crags](biomes.md#crags)
- **settlement**
  - **chance**: 0.35
  - **names**: [holdfast](names.md#holdfast)
  - **word**: shelter town
  - **square**: The yard above the shelter hatch
  - **street**: A tunnel lit by glowing tubes
  - **lines**: A great steel hatch stands open in the ground; the town lives below and above it., Lead sheets are hammered over every window., A decontamination arch hisses at the town gate.
  - **buildings**: shelter hatch, decon arch, lead shack
  - **trades**
    - **id**: rad-doctors; **word**: rad doctors; **kind**: decon booth
    - **id**: water-sellers; **word**: water sellers; **kind**: water purifier
    - **id**: salvagers; **word**: salvagers; **kind**: scrap heap
  - **elder**: shelter-warden
  - **residents**: rad-doctor, water-seller, salvager, guard, glow-priest
- **road**
  - **title**: A marked path
  - **line**: A path marked with painted stakes runs {dirs}, keeping walkers off the hot ground.
- **people**: [salvager](people.md#salvager), [glow-priest](people.md#glow-priest), [pedlar](people.md#pedlar)

**Named by**: [core (artifacts)](artifacts.md#core), [idol (artifacts)](artifacts.md#idol), [hologram (artworks)](artworks.md#hologram), [shelter-born (backstories)](backstories.md#shelter-born), [nuclear-wastes (bounties)](bounties.md#nuclear-wastes), [chem (brewstyles)](brewstyles.md#chem), [ash-mauler (creatures)](creatures.md#ash-mauler), [cinder-tick (creatures)](creatures.md#cinder-tick), [glow-roach (creatures)](creatures.md#glow-roach), [mutant-brute (creatures)](creatures.md#mutant-brute), [glowborn (cultures)](cultures.md#glowborn), [nw-salvager (dealers)](dealers.md#nw-salvager), [glow-death (deaths)](deaths.md#glow-death), [blight-swarm (disasters)](disasters.md#blight-swarm), [eruption (disasters)](disasters.md#eruption), [glow-sickness (diseases)](diseases.md#glow-sickness), [bunker (dungeons)](dungeons.md#bunker), [children-of-atom (factions)](factions.md#children-of-atom), [desperadoes (factions)](factions.md#desperadoes), [fallout (forage)](forage.md#fallout), [mutated-ecology (forces)](forces.md#mutated-ecology), [wild-magic (forces)](forces.md#wild-magic), [shelter-command (governments)](governments.md#shelter-command), [hot-zone (hazards)](hazards.md#hot-zone), [the-detonation (history)](history.md#the-detonation), [purified water (kinds)](kinds.md#purified-water), [cairn (mysteries)](mysteries.md#cairn), [cure-illness (needs)](needs.md#cure-illness), [escort-traveller (needs)](needs.md#escort-traveller), [guard-home (needs)](needs.md#guard-home), [investigate-depths (needs)](needs.md#investigate-depths), [investigate-signal (needs)](needs.md#investigate-signal), [lost-apprentice (needs)](needs.md#lost-apprentice), [recover-cargo (needs)](needs.md#recover-cargo), [rescue-crew (needs)](needs.md#rescue-crew), [retrieve-data (needs)](needs.md#retrieve-data), [glow-touched (origins)](origins.md#glow-touched), [wormhole (portals)](portals.md#wormhole), [hydroponics (producers)](producers.md#hydroponics), [purifier (producers)](producers.md#purifier), [refinery (producers)](producers.md#refinery), [salvage-yard (producers)](producers.md#salvage-yard), [mutant (races)](races.md#mutant), [psion (roles)](roles.md#psion), [wastelander (roles)](roles.md#wastelander), [dune buggy (transports)](transports.md#dune-buggy), [bear-trap (traps)](traps.md#bear-trap), [fallout-drift (traps)](traps.md#fallout-drift), [fuel-rod-shutter (traps)](traps.md#fuel-rod-shutter), [hot-drum (traps)](traps.md#hot-drum), [reactor-coolant (traps)](traps.md#reactor-coolant), [rusted-catwalk (traps)](traps.md#rusted-catwalk), [runner (travellers)](travellers.md#runner), [seeker (travellers)](travellers.md#seeker), [trader (travellers)](travellers.md#trader), [acid-drizzle (weather)](weather.md#acid-drizzle), [dust-storm (weather)](weather.md#dust-storm)

<a id="pirates"></a>

### pirates

Since v5. Pack **core** (`packs/genres/pirates.json`).

- **name**: pirates
- **base**: 0.74
- **axes**: sea 1.8, order -0.8
- **costumes**
  - **currency**: doubloons
  - **healer**: ship's surgeon
  - **light**: ship's lantern
  - **energy**: wind and sail
  - **vessel**: brigantine
  - **threat**: the navy and the sea itself
  - **ruler**: the pirate king
  - **faith**: the Drowned Lady
- **air**: Gulls wheel and scream over the water., The salt wind snaps at your clothes., Far out, a ship's sail shows white against the sky, then is gone., Somewhere a fiddle plays a sea shanty, badly.
- **airChance**: 0.45
- **finds**
  - **kind**: [doubloon](kinds.md#doubloon); **chance**: 0.02
  - **kind**: [message in a bottle](kinds.md#message-in-a-bottle); **chance**: 0.006; **biomes**: [shore](biomes.md#shore)
  - **kind**: [cutlass](kinds.md#cutlass); **chance**: 0.004
  - **kind**: [beached longboat](kinds.md#beached-longboat); **chance**: 0.015; **biomes**: [shore](biomes.md#shore), [marsh](biomes.md#marsh)
- **settlement**
  - **chance**: 0.5
  - **names**: [cove](names.md#cove)
  - **word**: port
  - **square**: The harbour front
  - **street**: A crooked alley of taverns
  - **lines**: Ships ride at anchor in a sheltered cove below a tumble of shacks., Nets hang drying between the houses, and every door has a lantern., A gibbet creaks on the harbour wall; the crows have been at it.
  - **buildings**: harbour wall, rum tavern, chandlery
  - **trades**
    - **id**: shipwrights; **word**: shipwrights; **kind**: slipway
    - **id**: fishers; **word**: fishers; **kind**: fish market
    - **id**: fences; **word**: fences; **kind**: smuggler cellar
  - **elder**: harbourmaster
  - **residents**: quartermaster, ships-surgeon, shipwright, fishwife, bosun
- **road**
  - **title**: A coast path
  - **line**: A cliff-top path runs {dirs}, with steps cut down to hidden coves.
- **people**: [buccaneer](people.md#buccaneer), [smuggler](people.md#smuggler), [pedlar](people.md#pedlar)

**Named by**: [blade (artifacts)](artifacts.md#blade), [compass (artifacts)](artifacts.md#compass), [crown (artifacts)](artifacts.md#crown), [idol (artifacts)](artifacts.md#idol), [song (artworks)](artworks.md#song), [marooned (backstories)](backstories.md#marooned), [pirates (bounties)](bounties.md#pirates), [herbal (brewstyles)](brewstyles.md#herbal), [barnacle-deckhand (creatures)](creatures.md#barnacle-deckhand), [brine-wyrm (creatures)](creatures.md#brine-wyrm), [drowned-sailor (creatures)](creatures.md#drowned-sailor), [sea-serpent (creatures)](creatures.md#sea-serpent), [reaver (cultures)](cultures.md#reaver), [tidefolk (cultures)](cultures.md#tidefolk), [pirate-quartermaster (dealers)](dealers.md#pirate-quartermaster), [drowned-death (deaths)](deaths.md#drowned-death), [eruption (disasters)](disasters.md#eruption), [flood (disasters)](disasters.md#flood), [great-storm (disasters)](disasters.md#great-storm), [scurvy (diseases)](diseases.md#scurvy), [grotto (dungeons)](dungeons.md#grotto), [free-captains (factions)](factions.md#free-captains), [wreck-coast (forage)](forage.md#wreck-coast), [reaver-fleets (forces)](forces.md#reaver-fleets), [void-sailing (forces)](forces.md#void-sailing), [brethren (governments)](governments.md#brethren), [great-armada (history)](history.md#great-armada), [cask of rum (kinds)](kinds.md#cask-of-rum), [cairn (mysteries)](mysteries.md#cairn), [cure-illness (needs)](needs.md#cure-illness), [escort-traveller (needs)](needs.md#escort-traveller), [guard-home (needs)](needs.md#guard-home), [investigate-depths (needs)](needs.md#investigate-depths), [investigate-signal (needs)](needs.md#investigate-signal), [lost-apprentice (needs)](needs.md#lost-apprentice), [recover-cargo (needs)](needs.md#recover-cargo), [rescue-taken (needs)](needs.md#rescue-taken), [retrieve-data (needs)](needs.md#retrieve-data), [sea-born (origins)](origins.md#sea-born), [charcoal (producers)](producers.md#charcoal), [farm (producers)](producers.md#farm), [fishery (producers)](producers.md#fishery), [tannery (producers)](producers.md#tannery), [woodlot (producers)](producers.md#woodlot), [sea-folk (races)](races.md#sea-folk), [gunslinger (roles)](roles.md#gunslinger), [airship (transports)](transports.md#airship), [horse (transports)](transports.md#horse), [rowboat (transports)](transports.md#rowboat), [sloop (transports)](transports.md#sloop), [cursed-doubloon (traps)](traps.md#cursed-doubloon), [deadfall-net (traps)](traps.md#deadfall-net), [hanging-anchor (traps)](traps.md#hanging-anchor), [jellyfish-pool (traps)](traps.md#jellyfish-pool), [swivel-gun (traps)](traps.md#swivel-gun), [tide-sluice (traps)](traps.md#tide-sluice), [runner (travellers)](travellers.md#runner), [seeker (travellers)](travellers.md#seeker), [trader (travellers)](travellers.md#trader), [squall (weather)](weather.md#squall)

<a id="post-apocalypse"></a>

### post-apocalypse

Since v2. Pack **core** (`packs/genres/post-apocalypse.json`).

- **name**: post-apocalypse
- **axes**: tech 1.4, decay 1.4
- **costumes**
  - **currency**: bottle caps
  - **healer**: medic
  - **light**: glowstick
  - **energy**: scavenged batteries
  - **vessel**: rusted truck
  - **threat**: raiders
  - **ruler**: the boss
  - **faith**: the Signal
- **air**: The wind carries the smell of rust and old smoke., A dead power line sags overhead between leaning poles., Somewhere a loose sheet of metal bangs in the wind., The ground is gritty with broken glass and grey dust.
- **airChance**: 0.4
- **finds**
  - **kind**: [scrap](kinds.md#scrap); **chance**: 0.04
  - **kind**: [bottle cap](kinds.md#bottle-cap); **chance**: 0.02
  - **kind**: [gas mask](kinds.md#gas-mask); **chance**: 0.006
  - **kind**: [tinderbox](kinds.md#tinderbox); **chance**: 0.01
  - **kind**: [rusted car](kinds.md#rusted-car); **chance**: 0.02; **biomes**: [meadow](biomes.md#meadow), [heath](biomes.md#heath), [scrub](biomes.md#scrub), [hills](biomes.md#hills)
  - **kind**: [oil drum](kinds.md#oil-drum); **chance**: 0.012
  - **kind**: [dead terminal](kinds.md#dead-terminal); **chance**: 0.006; **biomes**: [meadow](biomes.md#meadow), [heath](biomes.md#heath), [scrub](biomes.md#scrub), [hills](biomes.md#hills), [shore](biomes.md#shore)
- **settlement**
  - **chance**: 0.45
  - **names**: [holdfast](names.md#holdfast)
  - **word**: holdfast
  - **square**: The yard inside the barricade
  - **street**: A lane between scrap walls
  - **lines**: A barricade of car doors and corrugated iron rings a cluster of shacks., Shacks of sheet metal crowd together behind a wall of old tyres., A watchtower of scaffolding looks out over the shacks.
  - **buildings**: scrap shack, water tank, barter table
  - **trades**
    - **id**: tinkers; **word**: tinkers; **kind**: workbench
    - **id**: water; **word**: clean water; **kind**: still
    - **id**: scavengers; **word**: scavengers; **kind**: scrap heap
    - **id**: growers; **word**: growers; **kind**: grow rack
  - **elder**: boss
  - **residents**: tinker, medic, grower, guard
- **road**
  - **title**: An old highway
  - **line**: A cracked highway runs {dirs}, weeds pushing up through the asphalt.
- **people**: [scavenger](people.md#scavenger), [courier](people.md#courier), [pedlar](people.md#pedlar)

**Named by**: [core (artifacts)](artifacts.md#core), [idol (artifacts)](artifacts.md#idol), [song (artworks)](artworks.md#song), [debt (backstories)](backstories.md#debt), [fire (backstories)](backstories.md#fire), [plague (backstories)](backstories.md#plague), [vault (backstories)](backstories.md#vault), [wander (backstories)](backstories.md#wander), [war (backstories)](backstories.md#war), [post-apocalypse (bounties)](bounties.md#post-apocalypse), [chem (brewstyles)](brewstyles.md#chem), [ash-husk (creatures)](creatures.md#ash-husk), [behemoth (creatures)](creatures.md#behemoth), [dust-mole (creatures)](creatures.md#dust-mole), [ghoul (creatures)](creatures.md#ghoul), [glass-scorpion (creatures)](creatures.md#glass-scorpion), [rad-rat (creatures)](creatures.md#rad-rat), [raider (creatures)](creatures.md#raider), [road-reaver (creatures)](creatures.md#road-reaver), [ruin-tusker (creatures)](creatures.md#ruin-tusker), [salt-mantis (creatures)](creatures.md#salt-mantis), [scrap-crawler (creatures)](creatures.md#scrap-crawler), [sump-mother (creatures)](creatures.md#sump-mother), [vault-horror (creatures)](creatures.md#vault-horror), [wire-mite (creatures)](creatures.md#wire-mite), [dustwalker (cultures)](cultures.md#dustwalker), [rustborn (cultures)](cultures.md#rustborn), [vaultkin (cultures)](cultures.md#vaultkin), [pa-tinker (dealers)](dealers.md#pa-tinker), [wasteland-death (deaths)](deaths.md#wasteland-death), [blight-swarm (disasters)](disasters.md#blight-swarm), [grey-cough (diseases)](diseases.md#grey-cough), [rot-plague (diseases)](diseases.md#rot-plague), [static-rot (diseases)](diseases.md#static-rot), [bunker (dungeons)](dungeons.md#bunker), [merchant-league (factions)](factions.md#merchant-league), [night-hands (factions)](factions.md#night-hands), [road-wardens (factions)](factions.md#road-wardens), [signal-keepers (factions)](factions.md#signal-keepers), [ruins (forage)](forage.md#ruins), [failing-paradise (forces)](forces.md#failing-paradise), [technomancy (forces)](forces.md#technomancy), [ai-council (governments)](governments.md#ai-council), [free-towns (governments)](governments.md#free-towns), [scrap-council (governments)](governments.md#scrap-council), [warlord (governments)](governments.md#warlord), [radiation (hazards)](hazards.md#radiation), [bombs-fell (history)](history.md#bombs-fell), [machines-quiet (history)](history.md#machines-quiet), [ship-landed (history)](history.md#ship-landed), [crate of scrap (kinds)](kinds.md#crate-of-scrap), [purified water (kinds)](kinds.md#purified-water), [sack of grain (kinds)](kinds.md#sack-of-grain), [water barrel (kinds)](kinds.md#water-barrel), [cairn (mysteries)](mysteries.md#cairn), [cure-illness (needs)](needs.md#cure-illness), [escort-traveller (needs)](needs.md#escort-traveller), [guard-home (needs)](needs.md#guard-home), [investigate-depths (needs)](needs.md#investigate-depths), [investigate-signal (needs)](needs.md#investigate-signal), [lost-apprentice (needs)](needs.md#lost-apprentice), [recover-cargo (needs)](needs.md#recover-cargo), [rescue-crew (needs)](needs.md#rescue-crew), [retrieve-data (needs)](needs.md#retrieve-data), [mutant (origins)](origins.md#mutant), [vault-born (origins)](origins.md#vault-born), [storm-drain (portals)](portals.md#storm-drain), [purifier (producers)](producers.md#purifier), [refinery (producers)](producers.md#refinery), [salvage-yard (producers)](producers.md#salvage-yard), [mutant (races)](races.md#mutant), [tinker (roles)](roles.md#tinker), [wastelander (roles)](roles.md#wastelander), [camel (transports)](transports.md#camel), [dune buggy (transports)](transports.md#dune-buggy), [acid-tray (traps)](traps.md#acid-tray), [hanging-engine (traps)](traps.md#hanging-engine), [nail-board (traps)](traps.md#nail-board), [pipe-gun (traps)](traps.md#pipe-gun), [pit (traps)](traps.md#pit), [rigged-fuel-can (traps)](traps.md#rigged-fuel-can), [tripwire-mine (traps)](traps.md#tripwire-mine), [courier (travellers)](travellers.md#courier), [merchant (travellers)](travellers.md#merchant), [ashfall (weather)](weather.md#ashfall), [glowstorm (weather)](weather.md#glowstorm)

<a id="robots"></a>

### robots

Since v5. Pack **core** (`packs/genres/robots.json`).

- **name**: robots
- **base**: 1.87
- **axes**: tech 1.5, strangeness 0.8, divinity -0.9
- **shuns**: magic, holy
- **costumes**
  - **currency**: compute cycles
  - **healer**: repair unit
  - **light**: status LED
  - **energy**: power cells
  - **vessel**: cargo crawler
  - **threat**: rogue machines
  - **ruler**: the Prime Process
  - **faith**: the First Code
- **air**: Somewhere servos whine and click in a steady rhythm., A swarm of tiny repair drones streams past like bright insects., The ground is laid with metal plates that ring under your feet., A voice on a loudspeaker counts down from ten, then starts again.
- **airChance**: 0.45
- **finds**
  - **kind**: [servo](kinds.md#servo); **chance**: 0.025
  - **kind**: [power cell](kinds.md#power-cell); **chance**: 0.012
  - **kind**: [scrap](kinds.md#scrap); **chance**: 0.03
  - **kind**: [scrapped robot](kinds.md#scrapped-robot); **chance**: 0.012; **biomes**: [meadow](biomes.md#meadow), [heath](biomes.md#heath), [scrub](biomes.md#scrub), [hills](biomes.md#hills), [crags](biomes.md#crags)
- **settlement**
  - **chance**: 0.45
  - **names**: [depot](names.md#depot)
  - **word**: depot
  - **square**: The charging yard
  - **street**: A lane between stacked containers
  - **lines**: Machines of every size walk, roll and hover between stacked containers., Charging pylons stand in rows, each with a robot plugged in and dozing., A great crane arm swings overhead, sorting parts into bins.
  - **buildings**: charging dock, container stack, signal mast
  - **trades**
    - **id**: repairers; **word**: repair units; **kind**: repair bay
    - **id**: fabricators; **word**: fabricators; **kind**: fabricator
    - **id**: archivists; **word**: archivists; **kind**: data archive
  - **elder**: overseer-unit
  - **residents**: repair-unit, fabricator-unit, archivist-unit, sentry-unit, human-tinker
- **road**
  - **title**: A guide rail
  - **line**: A guide rail runs {dirs}, a strip of metal laid in the ground with lights every few paces.
- **people**: [wanderer-unit](people.md#wanderer-unit), [courier](people.md#courier), [pedlar](people.md#pedlar)

**Named by**: [compass (artifacts)](artifacts.md#compass), [core (artifacts)](artifacts.md#core), [hologram (artworks)](artworks.md#hologram), [cyber-arm (augments)](augments.md#cyber-arm), [dermal-plating (augments)](augments.md#dermal-plating), [filter-lungs (augments)](augments.md#filter-lungs), [lingo-chip (augments)](augments.md#lingo-chip), [optic-implant (augments)](augments.md#optic-implant), [sprint-legs (augments)](augments.md#sprint-legs), [wiped (backstories)](backstories.md#wiped), [robots (bounties)](bounties.md#robots), [nanite (brewstyles)](brewstyles.md#nanite), [rogue-drone (creatures)](creatures.md#rogue-drone), [runaway-automaton (creatures)](creatures.md#runaway-automaton), [scrap-crawler (creatures)](creatures.md#scrap-crawler), [siege-walker (creatures)](creatures.md#siege-walker), [spy-rotor (creatures)](creatures.md#spy-rotor), [steam-harvester (creatures)](creatures.md#steam-harvester), [war-frame (creatures)](creatures.md#war-frame), [wire-mite (creatures)](creatures.md#wire-mite), [chorus (cultures)](cultures.md#chorus), [reboot-death (deaths)](deaths.md#reboot-death), [fleet-arrival (disasters)](disasters.md#fleet-arrival), [neural-static (diseases)](diseases.md#neural-static), [foundry (dungeons)](dungeons.md#foundry), [ghost-net (factions)](factions.md#ghost-net), [makers-memory (factions)](factions.md#makers-memory), [junk (forage)](forage.md#junk), [automaton-guardians (forces)](forces.md#automaton-guardians), [green-machines (forces)](forces.md#green-machines), [process (governments)](governments.md#process), [first-waking (history)](history.md#first-waking), [compute core (kinds)](kinds.md#compute-core), [crate of chips (kinds)](kinds.md#crate-of-chips), [plaque (mysteries)](mysteries.md#plaque), [cure-illness (needs)](needs.md#cure-illness), [escort-traveller (needs)](needs.md#escort-traveller), [guard-home (needs)](needs.md#guard-home), [investigate-depths (needs)](needs.md#investigate-depths), [investigate-signal (needs)](needs.md#investigate-signal), [lost-apprentice (needs)](needs.md#lost-apprentice), [recover-cargo (needs)](needs.md#recover-cargo), [repair-circuit (needs)](needs.md#repair-circuit), [rescue-crew (needs)](needs.md#rescue-crew), [retrieve-data (needs)](needs.md#retrieve-data), [synthetic (origins)](origins.md#synthetic), [jump-pad (portals)](portals.md#jump-pad), [fab-plant (producers)](producers.md#fab-plant), [hydroponics (producers)](producers.md#hydroponics), [purifier (producers)](producers.md#purifier), [refinery (producers)](producers.md#refinery), [salvage-yard (producers)](producers.md#salvage-yard), [workshop (producers)](producers.md#workshop), [synthetic (races)](races.md#synthetic), [gadgeteer (roles)](roles.md#gadgeteer), [prefab dome (structures)](structures.md#prefab-dome), [hoverbike (transports)](transports.md#hoverbike), [shuttle (transports)](transports.md#shuttle), [coolant-spray (traps)](traps.md#coolant-spray), [reactor-vent (traps)](traps.md#reactor-vent), [rivet-gun (traps)](traps.md#rivet-gun), [scrap-press (traps)](traps.md#scrap-press), [shock-plate (traps)](traps.md#shock-plate), [virus-beacon (traps)](traps.md#virus-beacon), [runner (travellers)](travellers.md#runner), [seeker (travellers)](travellers.md#seeker), [trader (travellers)](travellers.md#trader), [static-storm (weather)](weather.md#static-storm)

<a id="solarpunk"></a>

### solarpunk

Since v5. Pack **core** (`packs/genres/solarpunk.json`).

- **name**: solarpunk
- **base**: 3.7
- **axes**: decay -1.4, tech 0.6, order 0.4, sea -0.3
- **costumes**
  - **currency**: time credits
  - **healer**: herbalist co-op
  - **light**: solar lantern
  - **energy**: sun and wind
  - **vessel**: cargo bike
  - **threat**: blight and old-world machines
  - **ruler**: the assembly
  - **faith**: the Green Covenant
- **air**: Wind turbines turn slowly on the hills, white against the sky., Bees drone in flowers that grow everywhere, even on the roofs., Someone is singing while they work, and others join in., Solar panels glitter like water on every slope.
- **airChance**: 0.4
- **finds**
  - **kind**: [seed packet](kinds.md#seed-packet); **chance**: 0.02
  - **kind**: [solar lantern](kinds.md#solar-lantern); **chance**: 0.006
  - **kind**: [time credit slip](kinds.md#time-credit-slip); **chance**: 0.015
  - **kind**: [rain garden](kinds.md#rain-garden); **chance**: 0.01; **biomes**: [meadow](biomes.md#meadow), [woods](biomes.md#woods), [heath](biomes.md#heath), [marsh](biomes.md#marsh), [hills](biomes.md#hills)
- **settlement**
  - **chance**: 0.55
  - **names**: [place](names.md#place)
  - **word**: commons
  - **square**: The commons green
  - **street**: A lane under vine-covered trellises
  - **lines**: Houses of timber and glass are half-buried in gardens., Every roof is green or glittering with solar panels., Children chase each other between the vegetable beds and the repair sheds.
  - **buildings**: green house, wind turbine, community hall
  - **trades**
    - **id**: growers; **word**: growers; **kind**: vertical garden
    - **id**: menders; **word**: menders; **kind**: repair cafe
    - **id**: herbalists; **word**: herbalists; **kind**: drying rack
  - **elder**: assembly-speaker
  - **residents**: mender, herbalist, grower, bee-keeper, farmer
- **road**
  - **title**: A greenway
  - **line**: A greenway of packed earth and wildflowers runs {dirs}, shaded by fruit trees.
- **people**: [seed-carrier](people.md#seed-carrier), [courier](people.md#courier), [pedlar](people.md#pedlar)

**Named by**: [codex (artifacts)](artifacts.md#codex), [core (artifacts)](artifacts.md#core), [mural (artworks)](artworks.md#mural), [dissent (backstories)](backstories.md#dissent), [solarpunk (bounties)](bounties.md#solarpunk), [herbal (brewstyles)](brewstyles.md#herbal), [blight-beetle (creatures)](creatures.md#blight-beetle), [gall-weevil (creatures)](creatures.md#gall-weevil), [restored-bison (creatures)](creatures.md#restored-bison), [rewilded-bear (creatures)](creatures.md#rewilded-bear), [verdant (cultures)](cultures.md#verdant), [sp-mender (dealers)](dealers.md#sp-mender), [compost-death (deaths)](deaths.md#compost-death), [blight-swarm (disasters)](disasters.md#blight-swarm), [flood (disasters)](disasters.md#flood), [blight-cough (diseases)](diseases.md#blight-cough), [undercity (dungeons)](dungeons.md#undercity), [seed-keepers (factions)](factions.md#seed-keepers), [green-machines (forces)](forces.md#green-machines), [assembly (governments)](governments.md#assembly), [great-greening (history)](history.md#great-greening), [art print (kinds)](kinds.md#art-print), [basket of greens (kinds)](kinds.md#basket-of-greens), [stone (mysteries)](mysteries.md#stone), [cure-illness (needs)](needs.md#cure-illness), [escort-traveller (needs)](needs.md#escort-traveller), [guard-home (needs)](needs.md#guard-home), [investigate-depths (needs)](needs.md#investigate-depths), [investigate-lights (needs)](needs.md#investigate-lights), [lost-child (needs)](needs.md#lost-child), [rescue-crew (needs)](needs.md#rescue-crew), [retrieve-relic (needs)](needs.md#retrieve-relic), [commoner (origins)](origins.md#commoner), [fairy-ring (portals)](portals.md#fairy-ring), [farm (producers)](producers.md#farm), [hydroponics (producers)](producers.md#hydroponics), [woodlot (producers)](producers.md#woodlot), [sylvan (races)](races.md#sylvan), [gadgeteer (roles)](roles.md#gadgeteer), [prefab dome (structures)](structures.md#prefab-dome), [hoverbike (transports)](transports.md#hoverbike), [rowboat (transports)](transports.md#rowboat), [burst-water-main (traps)](traps.md#burst-water-main), [compost-vent (traps)](traps.md#compost-vent), [guard-hive (traps)](traps.md#guard-hive), [ivy-turbine (traps)](traps.md#ivy-turbine), [solar-mirror (traps)](traps.md#solar-mirror), [vine-snare (traps)](traps.md#vine-snare), [runner (travellers)](travellers.md#runner), [seeker (travellers)](travellers.md#seeker), [trader (travellers)](travellers.md#trader), [pollen-drift (weather)](weather.md#pollen-drift)

<a id="space-opera"></a>

### space-opera

Since v5. Pack **core** (`packs/genres/space-opera.json`).

- **name**: space opera
- **base**: 1.76
- **axes**: scale 1.7, tech 1, sea 0.3
- **costumes**
  - **currency**: galactic credits
  - **healer**: medic droid
  - **light**: glow panel
  - **energy**: fusion
  - **vessel**: starship
  - **threat**: void raiders and the Empire
  - **ruler**: the Viceroy
  - **faith**: the Light Between Stars
- **air**: A starship screams overhead, low and fast, and is gone., Two moons hang in the day sky, one cracked., The air smells of hot metal and alien spice., A beam of light stabs down from orbit far away, then winks out.
- **airChance**: 0.45
- **finds**
  - **kind**: [ration pack](kinds.md#ration-pack); **chance**: 0.02
  - **kind**: [star chart](kinds.md#star-chart); **chance**: 0.006
  - **kind**: [galactic credit chit](kinds.md#galactic-credit-chit); **chance**: 0.015
  - **kind**: [crashed escape pod](kinds.md#crashed-escape-pod); **chance**: 0.008; **biomes**: [meadow](biomes.md#meadow), [heath](biomes.md#heath), [scrub](biomes.md#scrub), [hills](biomes.md#hills), [crags](biomes.md#crags), [snow](biomes.md#snow)
- **settlement**
  - **chance**: 0.5
  - **names**: [station](names.md#station)
  - **word**: starport
  - **square**: The landing field
  - **street**: A corridor of prefab domes
  - **lines**: Prefab domes cluster around a scorched landing field., Starships of every shape sit on the field, some steaming, some rusting., A control tower blinks above the domes; beings of a dozen worlds crowd the market.
  - **buildings**: landing pad, prefab dome, control tower
  - **trades**
    - **id**: mechanics; **word**: starship mechanics; **kind**: hangar
    - **id**: traders; **word**: spice traders; **kind**: spice market
    - **id**: medics; **word**: medics; **kind**: medbay
  - **elder**: port-master
  - **residents**: ship-mechanic, spice-trader, medic-droid, port-guard, cantina-keeper
- **road**
  - **title**: A transit line
  - **line**: Glowing transit markers run {dirs}, guiding hovercraft over the ground.
- **people**: [star-pilot](people.md#star-pilot), [bounty-hunter](people.md#bounty-hunter), [pedlar](people.md#pedlar)

**Named by**: [compass (artifacts)](artifacts.md#compass), [core (artifacts)](artifacts.md#core), [hologram (artworks)](artworks.md#hologram), [statue (artworks)](artworks.md#statue), [cyber-arm (augments)](augments.md#cyber-arm), [dermal-plating (augments)](augments.md#dermal-plating), [filter-lungs (augments)](augments.md#filter-lungs), [lingo-chip (augments)](augments.md#lingo-chip), [optic-implant (augments)](augments.md#optic-implant), [sprint-legs (augments)](augments.md#sprint-legs), [stowaway (backstories)](backstories.md#stowaway), [space-opera (bounties)](bounties.md#space-opera), [nanite (brewstyles)](brewstyles.md#nanite), [acid-lurker (creatures)](creatures.md#acid-lurker), [hull-scavenger (creatures)](creatures.md#hull-scavenger), [void-raider (creatures)](creatures.md#void-raider), [xeno-stalker (creatures)](creatures.md#xeno-stalker), [starfarer (cultures)](cultures.md#starfarer), [so-spice-trader (dealers)](dealers.md#so-spice-trader), [clone-death (deaths)](deaths.md#clone-death), [fleet-arrival (disasters)](disasters.md#fleet-arrival), [xeno-spores (diseases)](diseases.md#xeno-spores), [derelict (dungeons)](dungeons.md#derelict), [free-captains (factions)](factions.md#free-captains), [rebellion (factions)](factions.md#rebellion), [void-sailing (forces)](forces.md#void-sailing), [viceroyalty (governments)](governments.md#viceroyalty), [first-landing (history)](history.md#first-landing), [crate of spice (kinds)](kinds.md#crate-of-spice), [plaque (mysteries)](mysteries.md#plaque), [cure-illness (needs)](needs.md#cure-illness), [escort-traveller (needs)](needs.md#escort-traveller), [guard-home (needs)](needs.md#guard-home), [investigate-depths (needs)](needs.md#investigate-depths), [investigate-signal (needs)](needs.md#investigate-signal), [lost-apprentice (needs)](needs.md#lost-apprentice), [recover-cargo (needs)](needs.md#recover-cargo), [repair-circuit (needs)](needs.md#repair-circuit), [rescue-crew (needs)](needs.md#rescue-crew), [retrieve-data (needs)](needs.md#retrieve-data), [spacer (origins)](origins.md#spacer), [jump-pad (portals)](portals.md#jump-pad), [wormhole (portals)](portals.md#wormhole), [fab-plant (producers)](producers.md#fab-plant), [hydroponics (producers)](producers.md#hydroponics), [purifier (producers)](producers.md#purifier), [refinery (producers)](producers.md#refinery), [workshop (producers)](producers.md#workshop), [star-folk (races)](races.md#star-folk), [synthetic (races)](races.md#synthetic), [psion (roles)](roles.md#psion), [prefab dome (structures)](structures.md#prefab-dome), [hoverbike (transports)](transports.md#hoverbike), [shuttle (transports)](transports.md#shuttle), [gravity-plate (traps)](traps.md#gravity-plate), [lockdown-eye (traps)](traps.md#lockdown-eye), [plasma-arc (traps)](traps.md#plasma-arc), [rogue-airlock (traps)](traps.md#rogue-airlock), [spore-pod (traps)](traps.md#spore-pod), [turret (traps)](traps.md#turret), [runner (travellers)](travellers.md#runner), [seeker (travellers)](travellers.md#seeker), [trader (travellers)](travellers.md#trader), [meteor-shower (weather)](weather.md#meteor-shower)

<a id="steampunk"></a>

### steampunk

Since v5. Pack **core** (`packs/genres/steampunk.json`).

- **name**: steampunk
- **base**: 3.63
- **axes**: tech 0.9, order 1, magic -0.5, decay -0.4
- **costumes**
  - **currency**: brass sovereigns
  - **healer**: surgeon
  - **light**: gas lamp
  - **energy**: steam and coal
  - **vessel**: airship
  - **threat**: anarchists and runaway engines
  - **ruler**: the Lord Governor
  - **faith**: the Church of the Great Engine
- **air**: A great airship drones overhead, its shadow sliding over the ground., Somewhere a steam whistle shrieks the hour., Soot drifts down like black snow., The ground hums faintly with the beat of distant engines.
- **airChance**: 0.4
- **finds**
  - **kind**: [brass cog](kinds.md#brass-cog); **chance**: 0.03
  - **kind**: [pocket watch](kinds.md#pocket-watch); **chance**: 0.006
  - **kind**: [brass goggles](kinds.md#brass-goggles); **chance**: 0.006
  - **kind**: [steam pipe](kinds.md#steam-pipe); **chance**: 0.012; **biomes**: [meadow](biomes.md#meadow), [heath](biomes.md#heath), [hills](biomes.md#hills), [scrub](biomes.md#scrub)
- **settlement**
  - **chance**: 0.55
  - **names**: [works](names.md#works)
  - **word**: town
  - **square**: The clock square
  - **street**: A gas-lit street of brick
  - **lines**: Brick chimneys stand over the rooftops, each puffing its own smoke., A clock tower with a glass face rules the square; its gears turn in plain sight., Pipes run along every wall, hissing where the joints leak.
  - **buildings**: clock tower, airship mast, brick terrace
  - **trades**
    - **id**: engineers; **word**: engineers; **kind**: steam forge
    - **id**: clockmakers; **word**: clockmakers; **kind**: clockwork bench
    - **id**: surgeons; **word**: surgeons; **kind**: surgery
  - **elder**: alderman
  - **residents**: engineer, clockmaker, surgeon, constable, grower
- **road**
  - **title**: A rail line
  - **line**: Iron rails run {dirs} on a raised bed of cinders, warm to the touch.
- **people**: [aeronaut](people.md#aeronaut), [courier](people.md#courier), [pedlar](people.md#pedlar)

**Named by**: [compass (artifacts)](artifacts.md#compass), [crown (artifacts)](artifacts.md#crown), [play (artworks)](artworks.md#play), [statue (artworks)](artworks.md#statue), [cyber-arm (augments)](augments.md#cyber-arm), [dermal-plating (augments)](augments.md#dermal-plating), [filter-lungs (augments)](augments.md#filter-lungs), [lingo-chip (augments)](augments.md#lingo-chip), [optic-implant (augments)](augments.md#optic-implant), [sprint-legs (augments)](augments.md#sprint-legs), [apprentice-flight (backstories)](backstories.md#apprentice-flight), [steampunk (bounties)](bounties.md#steampunk), [drug (brewstyles)](brewstyles.md#drug), [clockwork-hound (creatures)](creatures.md#clockwork-hound), [clockwork-lynx (creatures)](creatures.md#clockwork-lynx), [runaway-automaton (creatures)](creatures.md#runaway-automaton), [steam-harvester (creatures)](creatures.md#steam-harvester), [vapourine (cultures)](cultures.md#vapourine), [st-engineer (dealers)](dealers.md#st-engineer), [surgery-death (deaths)](deaths.md#surgery-death), [flood (disasters)](disasters.md#flood), [great-storm (disasters)](disasters.md#great-storm), [black-lung (diseases)](diseases.md#black-lung), [mine (dungeons)](dungeons.md#mine), [engineers-guild (factions)](factions.md#engineers-guild), [works-litter (forage)](forage.md#works-litter), [aether-engines (forces)](forces.md#aether-engines), [machine-cult (forces)](forces.md#machine-cult), [governorate (governments)](governments.md#governorate), [great-engine (history)](history.md#great-engine), [tin of tea (kinds)](kinds.md#tin-of-tea), [plaque (mysteries)](mysteries.md#plaque), [cure-illness (needs)](needs.md#cure-illness), [escort-traveller (needs)](needs.md#escort-traveller), [guard-home (needs)](needs.md#guard-home), [investigate-depths (needs)](needs.md#investigate-depths), [investigate-signal (needs)](needs.md#investigate-signal), [lost-apprentice (needs)](needs.md#lost-apprentice), [recover-heirloom (needs)](needs.md#recover-heirloom), [rescue-crew (needs)](needs.md#rescue-crew), [retrieve-data (needs)](needs.md#retrieve-data), [guild-apprentice (origins)](origins.md#guild-apprentice), [storm-drain (portals)](portals.md#storm-drain), [charcoal (producers)](producers.md#charcoal), [hydroponics (producers)](producers.md#hydroponics), [purifier (producers)](producers.md#purifier), [refinery (producers)](producers.md#refinery), [woodlot (producers)](producers.md#woodlot), [workshop (producers)](producers.md#workshop), [automaton (races)](races.md#automaton), [dwarf (races)](races.md#dwarf), [gadgeteer (roles)](roles.md#gadgeteer), [airship (transports)](transports.md#airship), [rowboat (transports)](transports.md#rowboat), [sloop (transports)](transports.md#sloop), [steam carriage (transports)](transports.md#steam-carriage), [boiler-bomb (traps)](traps.md#boiler-bomb), [clockwork-spider (traps)](traps.md#clockwork-spider), [pneumatic-piston (traps)](traps.md#pneumatic-piston), [smoke-bellows (traps)](traps.md#smoke-bellows), [steam-jet (traps)](traps.md#steam-jet), [violet-lens (traps)](traps.md#violet-lens), [runner (travellers)](travellers.md#runner), [seeker (travellers)](travellers.md#seeker), [trader (travellers)](travellers.md#trader), [smog (weather)](weather.md#smog)

<a id="supernatural"></a>

### supernatural

Since v5. Pack **core** (`packs/genres/supernatural.json`).

- **name**: supernatural
- **base**: 1.76
- **axes**: strangeness 1.6, divinity 0.6, magic 0.3
- **costumes**
  - **currency**: dollars
  - **healer**: hedge witch
  - **light**: flashlight
  - **energy**: belief
  - **vessel**: pickup truck
  - **threat**: things that come out at night
  - **ruler**: the mayor
  - **faith**: the little white church
- **air**: A dog barks somewhere and then stops very suddenly., The streetlights flicker in a pattern, as if spelling something out., You have the feeling that someone just said your name., The trees here grow bent, as if listening to the ground.
- **airChance**: 0.45
- **finds**
  - **kind**: [salt pouch](kinds.md#salt-pouch); **chance**: 0.015
  - **kind**: [tarot card](kinds.md#tarot-card); **chance**: 0.01
  - **kind**: [old photograph](kinds.md#old-photograph); **chance**: 0.008
  - **kind**: [lych gate](kinds.md#lych-gate); **chance**: 0.006; **biomes**: [meadow](biomes.md#meadow), [woods](biomes.md#woods), [heath](biomes.md#heath), [hills](biomes.md#hills)
- **settlement**
  - **chance**: 0.5
  - **names**: [place](names.md#place)
  - **word**: town
  - **square**: Main Street
  - **street**: A quiet street of clapboard houses
  - **lines**: Clapboard houses line a quiet street; every porch has a light left on., A white church stands at the end of the street, its bell rope tied off., There is a diner, a gas station and a sheriff's office, and nobody outside.
  - **buildings**: white church, diner, sheriff station
  - **trades**
    - **id**: witches; **word**: hedge witches; **kind**: herb shop
    - **id**: hunters; **word**: ghost hunters; **kind**: gun cabinet
    - **id**: cooks; **word**: cooks; **kind**: diner counter
  - **elder**: mayor
  - **residents**: hedge-witch, ghost-hunter, sheriff, short-order-cook
- **road**
  - **title**: A county road
  - **line**: A two-lane county road runs {dirs}. The mile markers count the wrong way.
- **people**: [drifter-sn](people.md#drifter-sn), [ghost-hunter](people.md#ghost-hunter), [pedlar](people.md#pedlar)

**Named by**: [blade (artifacts)](artifacts.md#blade), [codex (artifacts)](artifacts.md#codex), [idol (artifacts)](artifacts.md#idol), [play (artworks)](artworks.md#play), [song (artworks)](artworks.md#song), [strange-night (backstories)](backstories.md#strange-night), [supernatural (bounties)](bounties.md#supernatural), [potion (brewstyles)](brewstyles.md#potion), [barghest (creatures)](creatures.md#barghest), [black-dog (creatures)](creatures.md#black-dog), [hollow-walker (creatures)](creatures.md#hollow-walker), [mourning-shade (creatures)](creatures.md#mourning-shade), [restless-ghost (creatures)](creatures.md#restless-ghost), [wendigo (creatures)](creatures.md#wendigo), [hollowfolk (cultures)](cultures.md#hollowfolk), [sn-witch (dealers)](dealers.md#sn-witch), [haunt-death (deaths)](deaths.md#haunt-death), [flood (disasters)](disasters.md#flood), [wild-surge (disasters)](disasters.md#wild-surge), [night-terrors (diseases)](diseases.md#night-terrors), [crypt (dungeons)](dungeons.md#crypt), [night-watch (factions)](factions.md#night-watch), [ghost-in-the-machine (forces)](forces.md#ghost-in-the-machine), [haunted-frontier (forces)](forces.md#haunted-frontier), [county (governments)](governments.md#county), [grave-chill (hazards)](hazards.md#grave-chill), [first-haunting (history)](history.md#first-haunting), [stone (mysteries)](mysteries.md#stone), [cure-illness (needs)](needs.md#cure-illness), [escort-traveller (needs)](needs.md#escort-traveller), [guard-home (needs)](needs.md#guard-home), [investigate-depths (needs)](needs.md#investigate-depths), [investigate-lights (needs)](needs.md#investigate-lights), [lost-child (needs)](needs.md#lost-child), [recover-heirloom (needs)](needs.md#recover-heirloom), [rescue-taken (needs)](needs.md#rescue-taken), [retrieve-relic (needs)](needs.md#retrieve-relic), [seventh-child (origins)](origins.md#seventh-child), [fairy-ring (portals)](portals.md#fairy-ring), [charcoal (producers)](producers.md#charcoal), [farm (producers)](producers.md#farm), [tannery (producers)](producers.md#tannery), [woodlot (producers)](producers.md#woodlot), [changeling (races)](races.md#changeling), [elf (races)](races.md#elf), [exorcist (roles)](roles.md#exorcist), [priest (roles)](roles.md#priest), [witch (roles)](roles.md#witch), [flying carpet (transports)](transports.md#flying-carpet), [horse (transports)](transports.md#horse), [rowboat (transports)](transports.md#rowboat), [cold-spot (traps)](traps.md#cold-spot), [cracked-coffin (traps)](traps.md#cracked-coffin), [grasping-hands (traps)](traps.md#grasping-hands), [hallowed-arch (traps)](traps.md#hallowed-arch), [salt-circle (traps)](traps.md#salt-circle), [spirit-board (traps)](traps.md#spirit-board), [runner (travellers)](travellers.md#runner), [seeker (travellers)](travellers.md#seeker), [trader (travellers)](travellers.md#trader), [witching-fog (weather)](weather.md#witching-fog)

<a id="sword-sorcery"></a>

### sword-sorcery

Since v5. Pack **core** (`packs/genres/sword-sorcery.json`).

- **name**: sword and sorcery
- **base**: 1.46
- **axes**: magic 0.9, order -1.5, tech -1
- **shuns**: tech
- **costumes**
  - **currency**: gold rings
  - **healer**: bone-setter
  - **light**: pitch torch
  - **energy**: blood and dark pacts
  - **vessel**: war galley
  - **threat**: sorcerers in black towers
  - **ruler**: the chieftain
  - **faith**: the grim old gods
- **air**: Drums beat somewhere far off, slow and heavy., A vulture glides low, watching you., The wind brings the smell of wood smoke and spilled blood., Strange green lightning flickers on the horizon, though there are no clouds.
- **airChance**: 0.4
- **finds**
  - **kind**: [bronze dagger](kinds.md#bronze-dagger); **chance**: 0.008
  - **kind**: [jade idol](kinds.md#jade-idol); **chance**: 0.004
  - **kind**: [gold ring](kinds.md#gold-ring); **chance**: 0.015
  - **kind**: [toppled idol](kinds.md#toppled-idol); **chance**: 0.01; **biomes**: [scrub](biomes.md#scrub), [hills](biomes.md#hills), [crags](biomes.md#crags), [heath](biomes.md#heath), [forest](biomes.md#forest)
- **settlement**
  - **chance**: 0.4
  - **names**: [place](names.md#place)
  - **word**: steading
  - **square**: The yard before the mead hall
  - **street**: A muddy lane
  - **lines**: A great mead hall with dragon-headed gables stands above a scatter of huts., Shields hang along the palisade, each painted with a beast., Skulls of great beasts are nailed above the gate.
  - **buildings**: mead hall, palisade gate, fire pit
  - **trades**
    - **id**: sword-smiths; **word**: sword smiths; **kind**: anvil
    - **id**: sellswords; **word**: sellswords; **kind**: weapon rack
    - **id**: brewers; **word**: mead brewers; **kind**: brewing vat
  - **elder**: chieftain
  - **residents**: skald, sellsword, bone-setter, smith, farmer
- **road**
  - **title**: A war trail
  - **line**: A rutted war trail runs {dirs}, churned by hooves and marked with cairns.
- **people**: [sellsword](people.md#sellsword), [witch-woman](people.md#witch-woman), [pedlar](people.md#pedlar)

**Named by**: [blade (artifacts)](artifacts.md#blade), [codex (artifacts)](artifacts.md#codex), [crown (artifacts)](artifacts.md#crown), [mural (artworks)](artworks.md#mural), [song (artworks)](artworks.md#song), [blood-feud (backstories)](backstories.md#blood-feud), [sword-sorcery (bounties)](bounties.md#sword-sorcery), [potion (brewstyles)](brewstyles.md#potion), [giant-hyena (creatures)](creatures.md#giant-hyena), [sabre-cat (creatures)](creatures.md#sabre-cat), [serpent-man (creatures)](creatures.md#serpent-man), [toad-man (creatures)](creatures.md#toad-man), [reaver (cultures)](cultures.md#reaver), [ss-witch (dealers)](dealers.md#ss-witch), [valhalla-death (deaths)](deaths.md#valhalla-death), [eruption (disasters)](disasters.md#eruption), [wild-surge (disasters)](disasters.md#wild-surge), [red-flux (diseases)](diseases.md#red-flux), [tomb (dungeons)](dungeons.md#tomb), [black-tower (factions)](factions.md#black-tower), [reaver-fleets (forces)](forces.md#reaver-fleets), [jarldom (governments)](governments.md#jarldom), [black-tower-rose (history)](history.md#black-tower-rose), [horn of mead (kinds)](kinds.md#horn-of-mead), [stone (mysteries)](mysteries.md#stone), [cure-illness (needs)](needs.md#cure-illness), [escort-traveller (needs)](needs.md#escort-traveller), [guard-home (needs)](needs.md#guard-home), [investigate-depths (needs)](needs.md#investigate-depths), [investigate-lights (needs)](needs.md#investigate-lights), [lost-child (needs)](needs.md#lost-child), [recover-heirloom (needs)](needs.md#recover-heirloom), [rescue-taken (needs)](needs.md#rescue-taken), [retrieve-relic (needs)](needs.md#retrieve-relic), [barbarian (origins)](origins.md#barbarian), [rift-gate (portals)](portals.md#rift-gate), [charcoal (producers)](producers.md#charcoal), [farm (producers)](producers.md#farm), [tannery (producers)](producers.md#tannery), [woodlot (producers)](producers.md#woodlot), [dwarf (races)](races.md#dwarf), [elf (races)](races.md#elf), [orc (races)](races.md#orc), [witch (roles)](roles.md#witch), [camel (transports)](transports.md#camel), [flying carpet (transports)](transports.md#flying-carpet), [horse (transports)](transports.md#horse), [crushing-ceiling (traps)](traps.md#crushing-ceiling), [lotus-censer (traps)](traps.md#lotus-censer), [ruby-idol (traps)](traps.md#ruby-idol), [serpent-seal (traps)](traps.md#serpent-seal), [snake-pit (traps)](traps.md#snake-pit), [spiked-portcullis (traps)](traps.md#spiked-portcullis), [runner (travellers)](travellers.md#runner), [seeker (travellers)](travellers.md#seeker), [trader (travellers)](travellers.md#trader), [sorcerous-gale (weather)](weather.md#sorcerous-gale)

<a id="utopia"></a>

### utopia

Since v5. Pack **core** (`packs/genres/utopia.json`).

- **name**: utopia
- **base**: 1.8
- **axes**: order 1.8, tech 0.7, decay -1
- **costumes**
  - **currency**: merit points
  - **healer**: wellness clinician
  - **light**: light ribbon
  - **energy**: clean power
  - **vessel**: pod car
  - **threat**: dissent
  - **ruler**: the Council of Harmony
  - **faith**: the Common Good
- **air**: Soft music plays from somewhere, always just too quiet to name., Everything here is very clean; even the grass looks combed., A calm voice reminds everyone to be happy., Pod cars glide past in perfect lines, nobody in them looking out.
- **airChance**: 0.4
- **finds**
  - **kind**: [nutrient cube](kinds.md#nutrient-cube); **chance**: 0.02
  - **kind**: [comm band](kinds.md#comm-band); **chance**: 0.008
  - **kind**: [merit token](kinds.md#merit-token); **chance**: 0.015
  - **kind**: [public fountain](kinds.md#public-fountain); **chance**: 0.01; **biomes**: [meadow](biomes.md#meadow), [heath](biomes.md#heath), [hills](biomes.md#hills), [shore](biomes.md#shore)
- **settlement**
  - **chance**: 0.6
  - **names**: [arcology](names.md#arcology)
  - **word**: arcology
  - **square**: The Harmony Plaza
  - **street**: A spotless walkway
  - **lines**: White towers rise from gardens, linked by glass bridges., Everyone here wears the same pale clothes and the same calm smile., A great screen shows the Council speaking, kindly, to no one in particular.
  - **buildings**: harmony tower, info kiosk, meditation garden
  - **trades**
    - **id**: clinicians; **word**: wellness clinicians; **kind**: wellness clinic
    - **id**: dispensers; **word**: dispensers; **kind**: ration dispenser
    - **id**: makers; **word**: makers; **kind**: maker studio
  - **elder**: harmony-steward
  - **residents**: clinician, dispenser, maker, compliance-officer, citizen
- **road**
  - **title**: A pod-car track
  - **line**: A smooth white track runs {dirs}; pod cars hum past every few minutes.
- **people**: [dissident](people.md#dissident), [citizen](people.md#citizen), [pedlar](people.md#pedlar)

**Named by**: [codex (artifacts)](artifacts.md#codex), [core (artifacts)](artifacts.md#core), [crown (artifacts)](artifacts.md#crown), [mural (artworks)](artworks.md#mural), [play (artworks)](artworks.md#play), [statue (artworks)](artworks.md#statue), [cyber-arm (augments)](augments.md#cyber-arm), [dermal-plating (augments)](augments.md#dermal-plating), [filter-lungs (augments)](augments.md#filter-lungs), [lingo-chip (augments)](augments.md#lingo-chip), [optic-implant (augments)](augments.md#optic-implant), [sprint-legs (augments)](augments.md#sprint-legs), [dissent (backstories)](backstories.md#dissent), [utopia (bounties)](bounties.md#utopia), [gene (brewstyles)](brewstyles.md#gene), [compliance-drone (creatures)](creatures.md#compliance-drone), [wellness-orb (creatures)](creatures.md#wellness-orb), [concordant (cultures)](cultures.md#concordant), [ut-maker (dealers)](dealers.md#ut-maker), [reconditioning-death (deaths)](deaths.md#reconditioning-death), [fleet-arrival (disasters)](disasters.md#fleet-arrival), [grey-malaise (diseases)](diseases.md#grey-malaise), [undercity (dungeons)](dungeons.md#undercity), [vault (dungeons)](dungeons.md#vault), [quiet-ones (factions)](factions.md#quiet-ones), [rebellion (factions)](factions.md#rebellion), [failing-paradise (forces)](forces.md#failing-paradise), [harmony (governments)](governments.md#harmony), [harmony-founded (history)](history.md#harmony-founded), [art print (kinds)](kinds.md#art-print), [basket of greens (kinds)](kinds.md#basket-of-greens), [stone (mysteries)](mysteries.md#stone), [cure-illness (needs)](needs.md#cure-illness), [escort-traveller (needs)](needs.md#escort-traveller), [guard-home (needs)](needs.md#guard-home), [investigate-depths (needs)](needs.md#investigate-depths), [investigate-signal (needs)](needs.md#investigate-signal), [lost-apprentice (needs)](needs.md#lost-apprentice), [repair-circuit (needs)](needs.md#repair-circuit), [rescue-crew (needs)](needs.md#rescue-crew), [retrieve-data (needs)](needs.md#retrieve-data), [citizen-born (origins)](origins.md#citizen-born), [jump-pad (portals)](portals.md#jump-pad), [fab-plant (producers)](producers.md#fab-plant), [hydroponics (producers)](producers.md#hydroponics), [purifier (producers)](producers.md#purifier), [refinery (producers)](producers.md#refinery), [workshop (producers)](producers.md#workshop), [synthetic (races)](races.md#synthetic), [prefab dome (structures)](structures.md#prefab-dome), [hoverbike (transports)](transports.md#hoverbike), [shuttle (transports)](transports.md#shuttle), [calming-mist (traps)](traps.md#calming-mist), [citizen-scanner (traps)](traps.md#citizen-scanner), [courtesy-field (traps)](traps.md#courtesy-field), [hygiene-beam (traps)](traps.md#hygiene-beam), [moving-walkway (traps)](traps.md#moving-walkway), [shock-plate (traps)](traps.md#shock-plate), [runner (travellers)](travellers.md#runner), [seeker (travellers)](travellers.md#seeker), [trader (travellers)](travellers.md#trader), [calm-mist (weather)](weather.md#calm-mist)

<a id="weird-west"></a>

### weird-west

Since v5. Pack **core** (`packs/genres/weird-west.json`).

- **name**: weird west
- **base**: 3.21
- **axes**: order -1.2, strangeness 1, tech 0.4, sea -0.6
- **costumes**
  - **currency**: silver dollars
  - **healer**: sawbones
  - **light**: kerosene lantern
  - **energy**: ghost rock
  - **vessel**: stagecoach
  - **threat**: outlaws and things in the desert
  - **ruler**: the marshal
  - **faith**: the travelling preacher
- **air**: Tumbleweed rolls past, though there's no wind., A coyote howls, and another answers that doesn't sound like a coyote., The heat shimmers, and for a moment you see a town that isn't there., Somewhere a church bell rings, though there's no church for miles.
- **airChance**: 0.45
- **finds**
  - **kind**: [silver dollar](kinds.md#silver-dollar); **chance**: 0.02
  - **kind**: [ghost rock](kinds.md#ghost-rock); **chance**: 0.006
  - **kind**: [cattle skull](kinds.md#cattle-skull); **chance**: 0.015; **biomes**: [scrub](biomes.md#scrub), [heath](biomes.md#heath), [crags](biomes.md#crags), [hills](biomes.md#hills)
  - **kind**: [abandoned wagon](kinds.md#abandoned-wagon); **chance**: 0.008; **biomes**: [scrub](biomes.md#scrub), [heath](biomes.md#heath), [meadow](biomes.md#meadow), [hills](biomes.md#hills)
- **settlement**
  - **chance**: 0.4
  - **names**: [frontier](names.md#frontier)
  - **word**: town
  - **square**: Main Street, in front of the saloon
  - **street**: A dusty boardwalk
  - **lines**: False-fronted buildings line a single dusty street., A hitching rail runs the length of the boardwalk; a horse flicks its tail., A gallows stands at the end of the street, empty for now.
  - **buildings**: saloon, jailhouse, water trough
  - **trades**
    - **id**: gunsmiths; **word**: gunsmiths; **kind**: gunsmith bench
    - **id**: prospectors; **word**: prospectors; **kind**: assay office
    - **id**: liverymen; **word**: liverymen; **kind**: livery stable
  - **elder**: marshal
  - **residents**: barkeep, gunsmith, sawbones, prospector, deputy
- **road**
  - **title**: A stage trail
  - **line**: A stagecoach trail runs {dirs}, two ruts through the scrub.
- **people**: [prospector](people.md#prospector), [preacher](people.md#preacher), [pedlar](people.md#pedlar)

**Named by**: [compass (artifacts)](artifacts.md#compass), [idol (artifacts)](artifacts.md#idol), [song (artworks)](artworks.md#song), [blood-feud (backstories)](backstories.md#blood-feud), [weird-west (bounties)](bounties.md#weird-west), [drug (brewstyles)](brewstyles.md#drug), [gila-lizard (creatures)](creatures.md#gila-lizard), [hollow-walker (creatures)](creatures.md#hollow-walker), [rattler (creatures)](creatures.md#rattler), [wendigo (creatures)](creatures.md#wendigo), [frontierfolk (cultures)](cultures.md#frontierfolk), [hollowfolk (cultures)](cultures.md#hollowfolk), [ww-assay (dealers)](dealers.md#ww-assay), [boot-hill-death (deaths)](deaths.md#boot-hill-death), [flood (disasters)](disasters.md#flood), [great-storm (disasters)](disasters.md#great-storm), [red-flux (diseases)](diseases.md#red-flux), [mine (dungeons)](dungeons.md#mine), [desperadoes (factions)](factions.md#desperadoes), [night-watch (factions)](factions.md#night-watch), [silver-hills (forage)](forage.md#silver-hills), [haunted-frontier (forces)](forces.md#haunted-frontier), [territory (governments)](governments.md#territory), [gold-rush (history)](history.md#gold-rush), [bottle of whiskey (kinds)](kinds.md#bottle-of-whiskey), [cairn (mysteries)](mysteries.md#cairn), [cure-illness (needs)](needs.md#cure-illness), [escort-traveller (needs)](needs.md#escort-traveller), [guard-home (needs)](needs.md#guard-home), [investigate-depths (needs)](needs.md#investigate-depths), [investigate-lights (needs)](needs.md#investigate-lights), [lost-child (needs)](needs.md#lost-child), [recover-heirloom (needs)](needs.md#recover-heirloom), [rescue-taken (needs)](needs.md#rescue-taken), [retrieve-data (needs)](needs.md#retrieve-data), [gunslinger (origins)](origins.md#gunslinger), [wormhole (portals)](portals.md#wormhole), [charcoal (producers)](producers.md#charcoal), [farm (producers)](producers.md#farm), [refinery (producers)](producers.md#refinery), [tannery (producers)](producers.md#tannery), [woodlot (producers)](producers.md#woodlot), [workshop (producers)](producers.md#workshop), [automaton (races)](races.md#automaton), [exorcist (roles)](roles.md#exorcist), [gunslinger (roles)](roles.md#gunslinger), [priest (roles)](roles.md#priest), [dune buggy (transports)](transports.md#dune-buggy), [horse (transports)](transports.md#horse), [rowboat (transports)](transports.md#rowboat), [bad-air (traps)](traps.md#bad-air), [bear-trap (traps)](traps.md#bear-trap), [dynamite-bundle (traps)](traps.md#dynamite-bundle), [hex-doll (traps)](traps.md#hex-doll), [rotten-shoring (traps)](traps.md#rotten-shoring), [spring-gun (traps)](traps.md#spring-gun), [runner (travellers)](travellers.md#runner), [seeker (travellers)](travellers.md#seeker), [trader (travellers)](travellers.md#trader), [dust-storm (weather)](weather.md#dust-storm)

<a id="wild"></a>

### wild

Since v2. Pack **core** (`packs/genres/wild.json`).

- **name**: the wild
- **base**: 0.3
- **costumes**
  - **currency**: coin
  - **healer**: herb-woman
  - **light**: lantern
  - **energy**: firewood
  - **vessel**: boat
  - **threat**: wolves
  - **ruler**: reeve
  - **faith**: the old stones
- **air**: Somewhere a sheep bleats and is answered., A curlew calls, long and lonely., The smell of peat smoke drifts from somewhere far off., The wind moves through the grass in long waves.
- **airChance**: 0.25
- **finds**
  - **kind**: [tinderbox](kinds.md#tinderbox); **chance**: 0.01
  - **kind**: [flask](kinds.md#flask); **chance**: 0.01
- **settlement**
  - **chance**: 0.3
  - **names**: [place](names.md#place)
  - **word**: hamlet
  - **square**: The green
  - **street**: A lane
  - **lines**: A few low cottages stand around a patch of common grass., Cottages huddle together here, their chimneys smoking.
  - **buildings**: cottage, well
  - **trades**
    - **id**: sheep; **word**: sheep; **kind**: sheepfold
    - **id**: charcoal; **word**: charcoal; **kind**: charcoal clamp
    - **id**: fish; **word**: fish; **kind**: fish weir
  - **elder**: reeve
  - **residents**: shepherd-v2, farmer, innkeeper
- **road**
  - **title**: A cart track
  - **line**: A rutted cart track runs {dirs}.
- **people**: [shepherd-v2](people.md#shepherd-v2), [pedlar](people.md#pedlar), [drover](people.md#drover)

**Named by**: [blade (artifacts)](artifacts.md#blade), [idol (artifacts)](artifacts.md#idol), [mural (artworks)](artworks.md#mural), [song (artworks)](artworks.md#song), [debt (backstories)](backstories.md#debt), [exile (backstories)](backstories.md#exile), [fire (backstories)](backstories.md#fire), [oath (backstories)](backstories.md#oath), [plague (backstories)](backstories.md#plague), [wander (backstories)](backstories.md#wander), [war (backstories)](backstories.md#war), [wild (bounties)](bounties.md#wild), [herbal (brewstyles)](brewstyles.md#herbal), [barrow-king (creatures)](creatures.md#barrow-king), [barrow-wight (creatures)](creatures.md#barrow-wight), [bear (creatures)](creatures.md#bear), [giant-badger (creatures)](creatures.md#giant-badger), [great-elk (creatures)](creatures.md#great-elk), [lynx (creatures)](creatures.md#lynx), [white-stag (creatures)](creatures.md#white-stag), [wolf (creatures)](creatures.md#wolf), [dustwalker (cultures)](cultures.md#dustwalker), [fenfolk (cultures)](cultures.md#fenfolk), [greenhollow (cultures)](cultures.md#greenhollow), [orrin (cultures)](cultures.md#orrin), [velish (cultures)](cultures.md#velish), [verdant (cultures)](cultures.md#verdant), [wild-innkeeper (dealers)](dealers.md#wild-innkeeper), [wild-death (deaths)](deaths.md#wild-death), [eruption (disasters)](disasters.md#eruption), [flood (disasters)](disasters.md#flood), [great-storm (disasters)](disasters.md#great-storm), [blight-cough (diseases)](diseases.md#blight-cough), [grey-cough (diseases)](diseases.md#grey-cough), [marsh-fever (diseases)](diseases.md#marsh-fever), [crypt (dungeons)](dungeons.md#crypt), [harvest-circle (factions)](factions.md#harvest-circle), [merchant-league (factions)](factions.md#merchant-league), [night-hands (factions)](factions.md#night-hands), [road-wardens (factions)](factions.md#road-wardens), [seed-keepers (factions)](factions.md#seed-keepers), [mutated-ecology (forces)](forces.md#mutated-ecology), [free-towns (governments)](governments.md#free-towns), [kingdom (governments)](governments.md#kingdom), [moot (governments)](governments.md#moot), [great-flood (history)](history.md#great-flood), [long-winter (history)](history.md#long-winter), [bolt of cloth (kinds)](kinds.md#bolt-of-cloth), [bundle of furs (kinds)](kinds.md#bundle-of-furs), [cask of ale (kinds)](kinds.md#cask-of-ale), [sack of grain (kinds)](kinds.md#sack-of-grain), [cairn (mysteries)](mysteries.md#cairn), [cure-illness (needs)](needs.md#cure-illness), [escort-traveller (needs)](needs.md#escort-traveller), [guard-home (needs)](needs.md#guard-home), [investigate-depths (needs)](needs.md#investigate-depths), [investigate-lights (needs)](needs.md#investigate-lights), [lost-child (needs)](needs.md#lost-child), [recover-heirloom (needs)](needs.md#recover-heirloom), [rescue-taken (needs)](needs.md#rescue-taken), [retrieve-relic (needs)](needs.md#retrieve-relic), [hill-born (origins)](origins.md#hill-born), [fairy-ring (portals)](portals.md#fairy-ring), [charcoal (producers)](producers.md#charcoal), [farm (producers)](producers.md#farm), [fishery (producers)](producers.md#fishery), [tannery (producers)](producers.md#tannery), [woodlot (producers)](producers.md#woodlot), [dwarf (races)](races.md#dwarf), [orc (races)](races.md#orc), [sylvan (races)](races.md#sylvan), [horse (transports)](transports.md#horse), [rowboat (transports)](transports.md#rowboat), [hornet-nest (traps)](traps.md#hornet-nest), [loose-scree (traps)](traps.md#loose-scree), [pit (traps)](traps.md#pit), [snare (traps)](traps.md#snare), [spring-spear (traps)](traps.md#spring-spear), [sulphur-vent (traps)](traps.md#sulphur-vent), [thin-ice (traps)](traps.md#thin-ice), [courier (travellers)](travellers.md#courier), [merchant (travellers)](travellers.md#merchant), [pilgrim (travellers)](travellers.md#pilgrim)
