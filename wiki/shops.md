<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Shops

Kind `shops`: 44 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/shops/core.json` | v3 | 6 | Shops as actors (generator version 3): which jobs keep a shop, what they sell and buy by tag, what they make (cheaper there), and their weekly float of money. |
| `packs/shops/v5.json` | v5 | 38 | Shops of the stage 5 genres. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `jobs` | list of strings |  |
| `word` | string |  |
| `sells` | list of strings |  |
| `buys` | list of strings |  |
| `made` | list of strings |  |
| `float` | integer |  |
| `lines` | object |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [archive](shops.md#archive) | archive | v5 |
| [assay](shops.md#assay) | assay office | v5 |
| [bone-house](shops.md#bone-house) | bone-setter's hut | v5 |
| [bronze-forge](shops.md#bronze-forge) | bronze forge | v5 |
| [cantina](shops.md#cantina) | cantina | v5 |
| [chandlery](shops.md#chandlery) | chandlery | v5 |
| [chop-shop](shops.md#chop-shop) | chop shop | v5 |
| [clockworks](shops.md#clockworks) | clockmaker's | v5 |
| [decon](shops.md#decon) | decon booth | v5 |
| [diner](shops.md#diner) | diner | v5 |
| [dispensary](shops.md#dispensary) | dispensary | v5 |
| [engine-works](shops.md#engine-works) | engine works | v5 |
| [fabricator](shops.md#fabricator) | fabricator | v5 |
| [fence](shops.md#fence) | fence | v5 |
| [fish-stall](shops.md#fish-stall) | fish stall | v5 |
| [fixer](shops.md#fixer) | fixer's | v5 |
| [forge](shops.md#forge) | smithy | v3 |
| [gun-shop](shops.md#gun-shop) | gun shop | v5 |
| [gunsmith](shops.md#gunsmith) | gunsmith's | v5 |
| [hangar](shops.md#hangar) | hangar | v5 |
| [herb-shop](shops.md#herb-shop) | herb shop | v5 |
| [hives](shops.md#hives) | hives | v5 |
| [infirmary](shops.md#infirmary) | infirmary | v3 |
| [inn](shops.md#inn) | inn | v3 |
| [loom](shops.md#loom) | weaver's | v3 |
| [maker-studio](shops.md#maker-studio) | maker studio | v5 |
| [mead-hall](shops.md#mead-hall) | mead hall | v5 |
| [medbay](shops.md#medbay) | medbay | v5 |
| [noodle-bar](shops.md#noodle-bar) | noodle bar | v5 |
| [oracle-shrine](shops.md#oracle-shrine) | oracle's shrine | v5 |
| [pottery](shops.md#pottery) | pottery | v5 |
| [repair-bay](shops.md#repair-bay) | repair bay | v5 |
| [repair-cafe](shops.md#repair-cafe) | repair cafe | v5 |
| [saloon](shops.md#saloon) | saloon | v5 |
| [salvage](shops.md#salvage) | salvage pile | v5 |
| [sawbones](shops.md#sawbones) | sawbones's | v5 |
| [sickbay](shops.md#sickbay) | sickbay | v5 |
| [spice-market](shops.md#spice-market) | spice market | v5 |
| [stall](shops.md#stall) | stall | v3 |
| [surgery](shops.md#surgery) | surgery | v5 |
| [tinkery](shops.md#tinkery) | workbench | v3 |
| [war-hall](shops.md#war-hall) | war hall | v5 |
| [water-seller](shops.md#water-seller) | water seller's | v5 |
| [wellness](shops.md#wellness) | wellness clinic | v5 |

<a id="archive"></a>

### archive

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: archive
- **jobs**: archivist-unit, wanderer-unit
- **sells**: readable, tech, goods
- **buys**: readable, tech, paper
- **made**: compute core
- **float**: 50
- **lines**
  - **open**: {name} clicks. "KNOWLEDGE IS AVAILABLE FOR EXCHANGE."
  - **closed**: {name} is defragmenting.

**Named by**: [robots (provisions)](provisions.md#robots)

<a id="assay"></a>

### assay

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: assay office
- **jobs**: prospector
- **sells**: mineral, tool, light-source, reagent, fuel
- **buys**: mineral, metal, hoard
- **made**: kerosene lamp, rope
- **float**: 50
- **lines**
  - **open**: {name} puts a find on the scales. "Let's see what the ground gave you."
  - **closed**: {name} is out at the claim.

**Named by**: [weird-west (outfits)](outfits.md#weird-west), [weird-west (provisions)](provisions.md#weird-west)

<a id="bone-house"></a>

### bone-house

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: bone-setter's hut
- **jobs**: bone-setter, witch-woman
- **sells**: medicine, herb, magic, reagent
- **buys**: herb, venom, remains
- **made**: bandage, healing salve
- **float**: 40
- **lines**
  - **open**: {name} grunts. "Broken? Bleeding? Cursed? I can fix two of those."
  - **closed**: {name} has barred the door against the night.

**Named by**: [sword-sorcery (provisions)](provisions.md#sword-sorcery)

<a id="bronze-forge"></a>

### bronze-forge

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: bronze forge
- **jobs**: bronze-smith
- **sells**: weapon, armour, metal
- **buys**: metal, weapon
- **made**: bronze spear, short sword
- **float**: 60
- **lines**
  - **open**: {name} sets down the tongs. "Bronze, freshly cast. What will you have?"
  - **closed**: {name} has let the furnace cool for the night.

**Named by**: [mythology (outfits)](outfits.md#mythology), [mythology (provisions)](provisions.md#mythology)

<a id="cantina"></a>

### cantina

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: cantina
- **jobs**: cantina-keeper, bounty-hunter
- **sells**: drink, food
- **buys**: drink, food
- **made**: ration pack, water bottle
- **float**: 40
- **lines**
  - **open**: {name} polishes a glass with three hands. "We don't serve trouble. Much."
  - **closed**: The cantina is closed. {name} is counting the night's takings.

**Named by**: [space-opera (provisions)](provisions.md#space-opera)

<a id="chandlery"></a>

### chandlery

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: chandlery
- **jobs**: quartermaster, bosun
- **sells**: weapon, cord, tool, light-source, fuel
- **buys**: weapon, hoard, goods, metal
- **made**: cutlass, flintlock, rope
- **float**: 70
- **lines**
  - **open**: {name} counts on their fingers. "Powder, shot, rope, blades. Coin first."
  - **closed**: {name} has locked the stores. "Tide's out, shop's shut."

**Named by**: [pirates (outfits)](outfits.md#pirates), [pirates (provisions)](provisions.md#pirates)

<a id="chop-shop"></a>

### chop-shop

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: chop shop
- **jobs**: street-doc
- **sells**: medicine, tech, reagent
- **buys**: tech, medicine, remains
- **made**: stim injector, stimpak
- **float**: 60
- **lines**
  - **open**: {name} snaps a glove. "New eyes? New arm? Patching up? Cash up front."
  - **closed**: {name} has pulled the shutter. A sign flickers: BACK SOON.
- **fits**: true

**Named by**: [cyberpunk (provisions)](provisions.md#cyberpunk)

<a id="clockworks"></a>

### clockworks

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: clockmaker's
- **jobs**: clockmaker
- **sells**: tech, tool, metal, fuel
- **buys**: tech, metal, glass
- **made**: pocket watch, brass cog
- **float**: 50
- **lines**
  - **open**: {name} looks up through a loupe. "Precision, my friend, costs a little more."
  - **closed**: {name} has stopped every clock in the shop for the night.
- **fits**: true

**Named by**: [steampunk (outfits)](outfits.md#steampunk), [steampunk (provisions)](provisions.md#steampunk)

<a id="decon"></a>

### decon

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: decon booth
- **jobs**: rad-doctor, glow-priest
- **sells**: medicine, rad-proof, armour
- **buys**: medicine, tech
- **made**: rad pills, lead apron, stimpak
- **float**: 50
- **lines**
  - **open**: {name} waves a counter over you. "You're hot. Pills, apron, or both?"
  - **closed**: {name} has sealed the booth for the night.

**Named by**: [nuclear-wastes (provisions)](provisions.md#nuclear-wastes)

<a id="diner"></a>

### diner

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: diner
- **jobs**: short-order-cook
- **sells**: food, drink
- **buys**: food, meat
- **made**: pie slice, cooked meat
- **float**: 40
- **lines**
  - **open**: {name} slides a coffee across the counter. "Pie's fresh. Don't ask what's in the meatloaf."
  - **closed**: The diner's sign says OPEN but {name} has locked the door.

**Named by**: [supernatural (outfits)](outfits.md#supernatural), [supernatural (provisions)](provisions.md#supernatural)

<a id="dispensary"></a>

### dispensary

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: dispensary
- **jobs**: dispenser, citizen
- **sells**: food, drink, seed
- **buys**: food
- **made**: nutrient cube, water bottle
- **float**: 40
- **lines**
  - **open**: {name} beams. "Your ration, citizen. Have a harmonious day."
  - **closed**: The dispensary is closed for cleaning.

**Named by**: [utopia (outfits)](outfits.md#utopia), [utopia (provisions)](provisions.md#utopia)

<a id="engine-works"></a>

### engine-works

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: engine works
- **jobs**: engineer
- **sells**: tool, tech, metal, weapon, fuel
- **buys**: metal, tech, tool
- **made**: steam pistol, brass goggles, brass cog
- **float**: 60
- **lines**
  - **open**: {name} wipes oil from their brow. "Valves, pistols, spares. Mind the boiler."
  - **closed**: {name} has damped the engines for the night.

**Named by**: [steampunk (provisions)](provisions.md#steampunk)

<a id="fabricator"></a>

### fabricator

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: fabricator
- **jobs**: fabricator-unit, human-tinker
- **sells**: tool, weapon, tech, metal, fuel
- **buys**: metal, tech, goods
- **made**: arc welder, servo, power cell
- **float**: 60
- **lines**
  - **open**: {name} hums. "STATE YOUR SPECIFICATION."
  - **closed**: {name} is printing its own spare parts and does not answer.

**Named by**: [robots (outfits)](outfits.md#robots), [robots (provisions)](provisions.md#robots)

<a id="fence"></a>

### fence

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: fence
- **jobs**: smuggler
- **sells**: goods, hoard, currency
- **buys**: hoard, goods, magic, tech
- **made**: cask of rum
- **float**: 80
- **lines**
  - **open**: {name} glances at the door. "Whatever you've got, I never saw it."
  - **closed**: {name} isn't here. Nobody knows where.

<a id="fish-stall"></a>

### fish-stall

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: fish stall
- **jobs**: fishwife
- **sells**: food, drink, seed
- **buys**: food, meat
- **made**: salted fish, cask of rum
- **float**: 30
- **lines**
  - **open**: {name} slaps a fish on the board. "Caught this morning. Mostly."
  - **closed**: {name} has packed the fish in salt for the night.

**Named by**: [pirates (provisions)](provisions.md#pirates)

<a id="fixer"></a>

### fixer

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: fixer's
- **jobs**: fixer, netrunner, courier-cy
- **sells**: weapon, tech, goods
- **buys**: tech, weapon, goods, hoard
- **made**: smart pistol, mono-knife, data chip
- **float**: 80
- **lines**
  - **open**: {name} doesn't look up from the screens. "I've got what you need. You've got the creds?"
  - **closed**: {name} is gone. The booth is dark.

**Named by**: [cyberpunk (outfits)](outfits.md#cyberpunk), [cyberpunk (provisions)](provisions.md#cyberpunk)

<a id="forge"></a>

### forge

Since v3. Pack **core** (`packs/shops/core.json`).

- **word**: smithy
- **jobs**: smith
- **sells**: weapon, armour, key, lockpick, tool, metal
- **buys**: weapon, armour, metal, key
- **made**: short sword, spear, chain shirt, iron key, lockpick
- **float**: 60
- **lines**
  - **open**: {name} wipes their hands. "Iron and edge. What do you need?"
  - **closed**: {name} has banked the forge for the night. "Come back in the morning."

**Named by**: [high-fantasy (outfits)](outfits.md#high-fantasy), [sword-sorcery (outfits)](outfits.md#sword-sorcery), [high-fantasy (provisions)](provisions.md#high-fantasy), [sword-sorcery (provisions)](provisions.md#sword-sorcery)

<a id="gun-shop"></a>

### gun-shop

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: gun shop
- **jobs**: sheriff
- **sells**: weapon, warded, tool
- **buys**: weapon, metal
- **made**: shotgun, salt pouch
- **float**: 60
- **lines**
  - **open**: {name} racks a shotgun. "Rock salt for ghosts, silver for the rest."
  - **closed**: {name} sits on the porch, watching the dark. "Come back by day."

**Named by**: [supernatural (provisions)](provisions.md#supernatural)

<a id="gunsmith"></a>

### gunsmith

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: gunsmith's
- **jobs**: gunsmith, deputy
- **sells**: weapon, tool, metal
- **buys**: weapon, metal
- **made**: six-shooter, rope
- **float**: 60
- **lines**
  - **open**: {name} spins a cylinder. "Six shots. Make 'em count."
  - **closed**: {name} has locked up. "Guns sleep at night, stranger."

**Named by**: [weird-west (provisions)](provisions.md#weird-west)

<a id="hangar"></a>

### hangar

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: hangar
- **jobs**: ship-mechanic
- **sells**: tool, tech, metal, weapon, fuel
- **buys**: tech, metal
- **made**: blaster, vibro-blade, star chart
- **float**: 70
- **lines**
  - **open**: {name} slides out from under a ship. "Need a part? Need a ship? Need a blaster?"
  - **closed**: {name} has sealed the hangar doors.

**Named by**: [space-opera (outfits)](outfits.md#space-opera), [space-opera (provisions)](provisions.md#space-opera)

<a id="herb-shop"></a>

### herb-shop

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: herb shop
- **jobs**: hedge-witch
- **sells**: herb, warded, magic, medicine, reagent, seed
- **buys**: herb, remains, magic
- **made**: salt pouch, warding charm, healing salve
- **float**: 40
- **lines**
  - **open**: {name} peers at you over half-moon glasses. "Something following you, honey?"
  - **closed**: {name} has hung a CLOSED sign and a sprig of rowan on the door.

**Named by**: [supernatural (outfits)](outfits.md#supernatural), [supernatural (provisions)](provisions.md#supernatural)

<a id="hives"></a>

### hives

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: hives
- **jobs**: bee-keeper
- **sells**: food, plant, seed
- **buys**: plant, food, herb
- **made**: jar of honey, basket of greens, seed packet
- **float**: 30
- **lines**
  - **open**: {name} lifts their veil. "Honey, greens, seeds. The bees did most of the work."
  - **closed**: {name} is smoking the hives for the night.

**Named by**: [solarpunk (provisions)](provisions.md#solarpunk)

<a id="infirmary"></a>

### infirmary

Since v3. Pack **core** (`packs/shops/core.json`).

- **word**: infirmary
- **jobs**: medic, cleric, herbalist
- **sells**: medicine, herb, holy, warded
- **buys**: medicine, herb, venom
- **made**: bandage, healing salve, stimpak, warding charm
- **float**: 50
- **lines**
  - **open**: {name} looks you over. "Hurt, or buying?"
  - **closed**: {name} is asleep. Only an emergency would wake them.

**Named by**: [high-fantasy (provisions)](provisions.md#high-fantasy), [post-apocalypse (provisions)](provisions.md#post-apocalypse), [solarpunk (provisions)](provisions.md#solarpunk)

<a id="inn"></a>

### inn

Since v3. Pack **core** (`packs/shops/core.json`).

- **word**: inn
- **jobs**: innkeeper
- **sells**: food, drink
- **buys**: food, drink, meat
- **made**: bread, cheese, bottle of grog, cooked meat
- **float**: 40
- **lines**
  - **open**: {name} nods at the board. "Food and drink, fair prices."
  - **closed**: {name} is wiping down tables. "Kitchen's shut. Morning."

**Named by**: [wild (outfits)](outfits.md#wild), [high-fantasy (provisions)](provisions.md#high-fantasy), [wild (provisions)](provisions.md#wild)

<a id="loom"></a>

### loom

Since v3. Pack **core** (`packs/shops/core.json`).

- **word**: weaver's
- **jobs**: weaver
- **sells**: cloth, warm, waterproof, leather, cord
- **buys**: cloth, hide, pelt, leather, cord
- **made**: fur cloak, oilskin, leather jerkin, cord
- **float**: 40
- **lines**
  - **open**: {name} looks up from the loom. "Cloth, hides, cloaks. Have a look."
  - **closed**: {name} has covered the loom for the night.

**Named by**: [high-fantasy (outfits)](outfits.md#high-fantasy), [high-fantasy (provisions)](provisions.md#high-fantasy)

<a id="maker-studio"></a>

### maker-studio

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: maker studio
- **jobs**: maker, dissident
- **sells**: tool, goods, cloth, tech, seed
- **buys**: cloth, tech, paper, goods
- **made**: art print, comm band, stun baton
- **float**: 50
- **lines**
  - **open**: {name} holds up something lovely. "Made with care. Do you like it?"
  - **closed**: {name} has gone home to rest.

**Named by**: [utopia (outfits)](outfits.md#utopia), [utopia (provisions)](provisions.md#utopia)

<a id="mead-hall"></a>

### mead-hall

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: mead hall
- **jobs**: skald
- **sells**: drink, food
- **buys**: food, drink, meat
- **made**: horn of mead, cooked meat
- **float**: 40
- **lines**
  - **open**: {name} slams a horn on the board. "Drink, eat, and tell me a story worth singing."
  - **closed**: The mead hall is dark; {name} snores by the embers.

**Named by**: [sword-sorcery (provisions)](provisions.md#sword-sorcery)

<a id="medbay"></a>

### medbay

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: medbay
- **jobs**: medic-droid
- **sells**: medicine, tech
- **buys**: medicine, tech
- **made**: bacta patch, stimpak
- **float**: 50
- **lines**
  - **open**: {name} whirs. "PLEASE DESCRIBE YOUR INJURY ON A SCALE OF ONE TO TEN."
  - **closed**: {name} is recharging.
- **fits**: true

**Named by**: [space-opera (provisions)](provisions.md#space-opera)

<a id="noodle-bar"></a>

### noodle-bar

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: noodle bar
- **jobs**: noodle-cook
- **sells**: food, drink
- **buys**: food, drink
- **made**: bowl of noodles, water bottle
- **float**: 30
- **lines**
  - **open**: {name} ladles broth. "Noodles, extra spicy. You look like you need it."
  - **closed**: {name} is stacking stools. "Kitchen's closed."

**Named by**: [cyberpunk (outfits)](outfits.md#cyberpunk), [cyberpunk (provisions)](provisions.md#cyberpunk)

<a id="oracle-shrine"></a>

### oracle-shrine

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: oracle's shrine
- **jobs**: oracle
- **sells**: holy, medicine, herb, reagent, seed
- **buys**: holy, herb
- **made**: votive figurine, healing salve
- **float**: 40
- **lines**
  - **open**: {name} looks at you through the smoke. "The gods know why you came. Do you?"
  - **closed**: {name} sleeps, dreaming the gods' dreams.

**Named by**: [mythology (provisions)](provisions.md#mythology)

<a id="pottery"></a>

### pottery

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: pottery
- **jobs**: potter
- **sells**: vessel, goods, stone
- **buys**: vessel, stone, food
- **made**: amphora of oil, votive figurine
- **float**: 40
- **lines**
  - **open**: {name} wipes clay from their hands. "Jars, cups, offerings. Take your pick."
  - **closed**: {name} has banked the kiln for the night.

**Named by**: [mythology (outfits)](outfits.md#mythology), [mythology (provisions)](provisions.md#mythology)

<a id="repair-bay"></a>

### repair-bay

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: repair bay
- **jobs**: repair-unit
- **sells**: medicine, tool, tech, fuel
- **buys**: tech, metal, medicine
- **made**: repair kit, stimpak
- **float**: 50
- **lines**
  - **open**: {name} turns its lens on you. "DIAGNOSTIC: DAMAGED. REPAIR AVAILABLE."
  - **closed**: {name} is in low-power mode.
- **fits**: true

**Named by**: [robots (outfits)](outfits.md#robots), [robots (provisions)](provisions.md#robots)

<a id="repair-cafe"></a>

### repair-cafe

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: repair cafe
- **jobs**: mender
- **sells**: tool, tech, light-source, weapon, fuel
- **buys**: metal, tech, tool, goods
- **made**: solar lantern, pruning hook
- **float**: 40
- **lines**
  - **open**: {name} looks up from a soldering iron. "Broken? Bring it here. Buying? Even better."
  - **closed**: {name} has gone to the assembly.

**Named by**: [solarpunk (outfits)](outfits.md#solarpunk), [solarpunk (provisions)](provisions.md#solarpunk)

<a id="saloon"></a>

### saloon

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: saloon
- **jobs**: barkeep
- **sells**: drink, food
- **buys**: drink, food, meat
- **made**: bottle of whiskey, strip of jerky
- **float**: 40
- **lines**
  - **open**: {name} slides a glass down the bar. "What'll it be?"
  - **closed**: The saloon's chairs are up on the tables; {name} is sweeping.

**Named by**: [weird-west (outfits)](outfits.md#weird-west), [weird-west (provisions)](provisions.md#weird-west)

<a id="salvage"></a>

### salvage

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: salvage pile
- **jobs**: salvager
- **sells**: tool, weapon, metal, tech, fuel
- **buys**: metal, tech, remains
- **made**: geiger counter, rebar club
- **float**: 40
- **lines**
  - **open**: {name} spreads out a tarp of finds. "Dug it all up myself. Mostly safe."
  - **closed**: {name} is out in the wastes.

**Named by**: [nuclear-wastes (outfits)](outfits.md#nuclear-wastes), [nuclear-wastes (provisions)](provisions.md#nuclear-wastes)

<a id="sawbones"></a>

### sawbones

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: sawbones's
- **jobs**: sawbones, preacher
- **sells**: medicine, drink
- **buys**: medicine, herb, drink
- **made**: bandage, bottle of whiskey
- **float**: 40
- **lines**
  - **open**: {name} uncorks a bottle. "Half for the wound, half for you."
  - **closed**: {name} is asleep in the chair, a bottle in hand.

**Named by**: [weird-west (provisions)](provisions.md#weird-west)

<a id="sickbay"></a>

### sickbay

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: sickbay
- **jobs**: ships-surgeon
- **sells**: medicine, drink
- **buys**: medicine, herb, drink
- **made**: bandage, cask of rum
- **float**: 40
- **lines**
  - **open**: {name} waves a saw. "Rum first, then we'll see what's broken."
  - **closed**: {name} is drunk in a hammock.

**Named by**: [pirates (provisions)](provisions.md#pirates)

<a id="spice-market"></a>

### spice-market

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: spice market
- **jobs**: spice-trader, star-pilot
- **sells**: goods, food, drink, seed
- **buys**: goods, hoard, plant, food
- **made**: crate of spice, ration pack
- **float**: 70
- **lines**
  - **open**: {name} spreads their many hands. "From a hundred worlds, my friend."
  - **closed**: {name} has packed the stall and gone off-world.

**Named by**: [space-opera (outfits)](outfits.md#space-opera), [space-opera (provisions)](provisions.md#space-opera)

<a id="stall"></a>

### stall

Since v3. Pack **core** (`packs/shops/core.json`).

- **word**: stall
- **jobs**: grower, pedlar
- **sells**: food, plant, cord, torch, small
- **buys**: food, plant, herb, animal
- **made**: apple, berries, bread, torch, cord
- **float**: 30
- **lines**
  - **open**: {name} waves at the baskets. "Fresh today."
  - **closed**: {name} has covered the baskets for the night.

**Named by**: [post-apocalypse (outfits)](outfits.md#post-apocalypse), [solarpunk (outfits)](outfits.md#solarpunk), [steampunk (outfits)](outfits.md#steampunk), [post-apocalypse (provisions)](provisions.md#post-apocalypse), [solarpunk (provisions)](provisions.md#solarpunk), [steampunk (provisions)](provisions.md#steampunk)

<a id="surgery"></a>

### surgery

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: surgery
- **jobs**: surgeon
- **sells**: medicine, drink
- **buys**: medicine, herb
- **made**: bandage, tin of tea
- **float**: 50
- **lines**
  - **open**: {name} snaps on a glove. "Sit down. This will sting."
  - **closed**: {name} has gone home. A sign reads: EMERGENCIES, RING TWICE.
- **fits**: true

**Named by**: [steampunk (provisions)](provisions.md#steampunk)

<a id="tinkery"></a>

### tinkery

Since v3. Pack **core** (`packs/shops/core.json`).

- **word**: workbench
- **jobs**: tinker, scavenger
- **sells**: tech, tool, lockpick, keycard, light-source
- **buys**: tech, metal, tool, rubber, glass
- **made**: keycard, lockpick, water bottle, torch
- **float**: 50
- **lines**
  - **open**: {name} doesn't look up from the wires. "Buying or selling?"
  - **closed**: {name} has packed the tools away for the night.

**Named by**: [post-apocalypse (outfits)](outfits.md#post-apocalypse), [post-apocalypse (provisions)](provisions.md#post-apocalypse)

<a id="war-hall"></a>

### war-hall

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: war hall
- **jobs**: sellsword
- **sells**: weapon, armour, leather
- **buys**: weapon, armour, hoard
- **made**: great axe, bronze dagger, leather jerkin
- **float**: 60
- **lines**
  - **open**: {name} looks you up and down. "Steel or service? Either costs gold."
  - **closed**: {name} is sleeping off the mead.

**Named by**: [sword-sorcery (outfits)](outfits.md#sword-sorcery), [sword-sorcery (provisions)](provisions.md#sword-sorcery)

<a id="water-seller"></a>

### water-seller

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: water seller's
- **jobs**: water-seller
- **sells**: drink, food
- **buys**: food, drink, tech
- **made**: purified water, canned beans
- **float**: 40
- **lines**
  - **open**: {name} pats the purifier. "Clean water. Costs more than dirty water."
  - **closed**: {name} sleeps beside the purifier, gun in lap.

**Named by**: [nuclear-wastes (outfits)](outfits.md#nuclear-wastes), [nuclear-wastes (provisions)](provisions.md#nuclear-wastes)

<a id="wellness"></a>

### wellness

Since v5. Pack **core** (`packs/shops/v5.json`).

- **word**: wellness clinic
- **jobs**: clinician
- **sells**: medicine, tech
- **buys**: medicine, herb
- **made**: calm patch, bandage
- **float**: 50
- **lines**
  - **open**: {name} smiles warmly. "How are we feeling today? Let's make it better."
  - **closed**: {name} is resting. Rest is important.
- **fits**: true

**Named by**: [utopia (provisions)](provisions.md#utopia)
