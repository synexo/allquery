<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Art parts

Kind `parts`: 362 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/parts/core.json` | v4 | 143 | Part kits for procedural art (stage 4). Each part is a small sprite whose letters name colour slots, not colours: . clear, 1 2 3 the light, middle and dark of the material or palette it is painted with, k outline, w highlight, a accent (genre or culture tint), f flame and g glow (both flicker in light animation), s skin, h hair, c cloth. A thing or creature picks its part by kind id first, then the best-ranked part whose tags it has; roofs match a culture's roof, overlays mark states from deltas. tests/art.test.ts and the contact sheets (npm run contact) check every part. |
| `packs/parts/v12-armies.json` | v12 | 2 | Pictures for armies (version 12): a column on the march and a camp before battle. |
| `packs/parts/v13-freight.json` | v13 | 1 | Pictures for freight (version 13): a stencilled crate, shared on purpose by every crate of freight. |
| `packs/parts/v16-outfits.json` | v16 | 2 | Pictures for outfitting (version 16): a small hand lamp shared on purpose by the new lights, and a folded wrap shared on purpose by the new warm things. |
| `packs/parts/v20-provisions.json` | v20 | 1 | Pictures for provisions (version 20): a leather waterskin, round with a stopper. |
| `packs/parts/v27-creatures.json` | v27 | 4 | Version 27: small animals and deer drawn as themselves, not as one shared shape: a hare with long ears, a rat with its tail, a deer with antlers, a beetle with its legs. |
| `packs/parts/v5-alchemy.json` | v5 | 20 | Pictures for alchemy (version 5): ingredients, a bottle shape for each brew in all its styles, and the recipe card. |
| `packs/parts/v5-lore.json` | v5 | 10 | Pictures for lore (version 5): the artifacts, the marked stone and turned earth that are clues to them, works of art in towns and festival bunting. |
| `packs/parts/v5-making.json` | v5 | 29 | Pictures for building, farming, travel and disasters (version 5). |
| `packs/parts/v5-people.json` | v5 | 8 | Pictures for people (version 5): disguises, translators, the seal of office, and the smoke of a realm in uproar. |
| `packs/parts/v5-powers.json` | v5 | 15 | Pictures for the things of powers (version 5): wells, shrines, portals, books and charms. |
| `packs/parts/v5.json` | v5 | 115 | Pictures for version 5: things, buildings, creatures, beasts and roofs of the twelve new genres. |
| `packs/parts/v6-bonds.json` | v6 | 1 | Pictures for bound creatures (version 6). |
| `packs/parts/v6-looks.json` | v6 | 2 | Pictures for looks (version 6): the mirror and the polished shield. |
| `packs/parts/v6-machines.json` | v6 | 7 | Pictures for machines (version 6), and the glow of a powered network. |
| `packs/parts/v6-vessels.json` | v6 | 1 | Pictures for vehicle combat (version 6): raiders closing in. |
| `packs/parts/v6-war.json` | v6 | 1 | Pictures for war (version 6): the front. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `kit` | string |  |
| `w` | integer |  |
| `h` | integer |  |
| `rows` | list of strings |  |
| `tags` | list of strings |  |
| `kinds` | list of strings |  |
| `rank` | integer |  |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| `beast:cargobike` |  | v5 |
| `beast:cargodrone` |  | v5 |
| `beast:cart` |  | v4 |
| `beast:chest` |  | v5 |
| `beast:donkey` |  | v5 |
| `beast:handcart` |  | v4 |
| `beast:horse` |  | v5 |
| `beast:hoverbike` |  | v5 |
| `beast:leadcart` |  | v5 |
| `beast:mule` |  | v4 |
| `beast:podcar` |  | v5 |
| `beast:pony` |  | v5 |
| `beast:satchel` |  | v4 |
| `beast:slate` |  | v5 |
| `beast:sled` |  | v5 |
| `beast:staff` |  | v4 |
| `beast:steamcar` |  | v5 |
| `beast:truck` |  | v5 |
| `beast:tube` |  | v4 |
| `body:armour` |  | v4 |
| `body:coat` |  | v4 |
| `body:rags` |  | v4 |
| `body:robe` |  | v4 |
| `creature:automaton` |  | v5 |
| `creature:bats` |  | v4 |
| `creature:bear` |  | v4 |
| `creature:beetle` |  | v27 |
| `creature:behemoth` |  | v4 |
| `creature:bird` |  | v4 |
| `creature:boar` |  | v4 |
| `creature:bull` |  | v5 |
| `creature:crab` |  | v4 |
| `creature:crawler` |  | v5 |
| `creature:deer` |  | v27 |
| `creature:drone` |  | v5 |
| `creature:ghost` |  | v5 |
| `creature:giant` |  | v4 |
| `creature:hare` |  | v27 |
| `creature:hound` |  | v5 |
| `creature:humanoid` |  | v4 |
| `creature:quadruped` |  | v4 |
| `creature:rat` |  | v27 |
| `creature:serpent` |  | v5 |
| `creature:small` |  | v4 |
| `creature:spider` |  | v4 |
| `creature:wendigo` |  | v5 |
| `creature:wisp` |  | v4 |
| `creature:wolf` |  | v4 |
| `creature:wyvern` |  | v4 |
| `fixture:anvil` |  | v4 |
| `fixture:arch` |  | v5 |
| `fixture:armoury` |  | v5 |
| `fixture:bell` |  | v4 |
| `fixture:bench` |  | v5 |
| `fixture:board` |  | v4 |
| `fixture:booth` |  | v5 |
| `fixture:boulder` |  | v4 |
| `fixture:bowl` |  | v4 |
| `fixture:box` |  | v4 |
| `fixture:building` |  | v4 |
| `fixture:campfire` |  | v4 |
| `fixture:car` |  | v4 |
| `fixture:church` |  | v5 |
| `fixture:clinic` |  | v5 |
| `fixture:clocktower` |  | v5 |
| `fixture:column` |  | v5 |
| `fixture:containers` |  | v5 |
| `fixture:dome` |  | v5 |
| `fixture:engine` |  | v5 |
| `fixture:fairy-ring` |  | v5 |
| `fixture:falsefront` |  | v5 |
| `fixture:firepit` |  | v5 |
| `fixture:fold` |  | v4 |
| `fixture:fountain` |  | v5 |
| `fixture:frame` |  | v4 |
| `fixture:garden` |  | v5 |
| `fixture:gate` |  | v5 |
| `fixture:god-shrine` |  | v5 |
| `fixture:grave` |  | v4 |
| `fixture:hangar` |  | v5 |
| `fixture:hatch` |  | v5 |
| `fixture:heap` |  | v4 |
| `fixture:hearth` |  | v4 |
| `fixture:idol` |  | v5 |
| `fixture:jump-pad` |  | v5 |
| `fixture:kiosk` |  | v5 |
| `fixture:leadshack` |  | v5 |
| `fixture:longhall` |  | v5 |
| `fixture:lychgate` |  | v5 |
| `fixture:market-stall` |  | v5 |
| `fixture:mast` |  | v5 |
| `fixture:megablock` |  | v5 |
| `fixture:mine` |  | v5 |
| `fixture:pad` |  | v5 |
| `fixture:pipes` |  | v5 |
| `fixture:pod` |  | v5 |
| `fixture:press` |  | v5 |
| `fixture:pylon` |  | v4 |
| `fixture:rack` |  | v5 |
| `fixture:reality-engine` |  | v5 |
| `fixture:rift-gate` |  | v5 |
| `fixture:robotheap` |  | v5 |
| `fixture:runestone` |  | v5 |
| `fixture:screen` |  | v5 |
| `fixture:seawall` |  | v5 |
| `fixture:sentinel` |  | v5 |
| `fixture:slip` |  | v5 |
| `fixture:spire` |  | v5 |
| `fixture:stable` |  | v5 |
| `fixture:stair` |  | v4 |
| `fixture:stall` |  | v4 |
| `fixture:standing-stone` |  | v4 |
| `fixture:storm-drain` |  | v5 |
| `fixture:stump` |  | v4 |
| `fixture:temple` |  | v5 |
| `fixture:terminal` |  | v4 |
| `fixture:trough` |  | v5 |
| `fixture:turbine` |  | v5 |
| `fixture:vat` |  | v4 |
| `fixture:vendor` |  | v5 |
| `fixture:wagon` |  | v5 |
| `fixture:well` |  | v4 |
| `fixture:wheel` |  | v5 |
| `fixture:wishing-well` |  | v5 |
| `fixture:workshop` |  | v5 |
| `fixture:wormhole` |  | v5 |
| `fixture:wreck` |  | v5 |
| `overlay:army:camp` |  | v12 |
| `overlay:army:march` |  | v12 |
| `overlay:art:work` |  | v5 |
| `overlay:boss:crown` |  | v4 |
| `overlay:bound` |  | v6 |
| `overlay:carved` |  | v4 |
| `overlay:disaster:ash` |  | v5 |
| `overlay:disaster:crater` |  | v5 |
| `overlay:disaster:fleet` |  | v5 |
| `overlay:disaster:flood` |  | v5 |
| `overlay:disaster:quake` |  | v5 |
| `overlay:disaster:storm` |  | v5 |
| `overlay:disaster:surge` |  | v5 |
| `overlay:disaster:swarm` |  | v5 |
| `overlay:festival` |  | v5 |
| `overlay:home:closed` |  | v5 |
| `overlay:home:ruined` |  | v5 |
| `overlay:house:owned` |  | v4 |
| `overlay:lore:earth` |  | v5 |
| `overlay:lore:stone` |  | v5 |
| `overlay:machine:powered` |  | v6 |
| `overlay:plague:mark` |  | v4 |
| `overlay:raiders` |  | v6 |
| `overlay:riding` |  | v5 |
| `overlay:sick` |  | v4 |
| `overlay:snare:set` |  | v4 |
| `overlay:state:cut` |  | v4 |
| `overlay:state:empty` |  | v4 |
| `overlay:state:full` |  | v4 |
| `overlay:state:lit` |  | v4 |
| `overlay:state:out` |  | v4 |
| `overlay:trap:disarmed` |  | v4 |
| `overlay:trap:hidden` |  | v4 |
| `overlay:trap:sprung` |  | v4 |
| `overlay:unrest` |  | v5 |
| `overlay:war:front` |  | v6 |
| `portrait:collar` |  | v4 |
| `portrait:eyes:dot` |  | v4 |
| `portrait:eyes:narrow` |  | v4 |
| `portrait:eyes:wide` |  | v4 |
| `portrait:face:long` |  | v4 |
| `portrait:face:oval` |  | v4 |
| `portrait:face:round` |  | v4 |
| `portrait:hair:bald` |  | v4 |
| `portrait:hair:braid` |  | v4 |
| `portrait:hair:long` |  | v4 |
| `portrait:hair:short` |  | v4 |
| `portrait:hat:cap` |  | v4 |
| `portrait:hat:helm` |  | v4 |
| `portrait:hat:hood` |  | v4 |
| `portrait:hat:mask` |  | v4 |
| `portrait:hat:none` |  | v4 |
| `portrait:hat:scarf` |  | v4 |
| `portrait:mouth:flat` |  | v4 |
| `portrait:mouth:frown` |  | v4 |
| `portrait:mouth:smile` |  | v4 |
| `roof:dome` |  | v4 |
| `roof:flat` |  | v4 |
| `roof:peaked` |  | v4 |
| `roof:round` |  | v4 |
| `roof:sawtooth` |  | v5 |
| `roof:spire` |  | v5 |
| `roof:tent` |  | v4 |
| `roof:thatch` |  | v4 |
| `thing:acid-thistle` |  | v5 |
| `thing:algae cake` |  | v5 |
| `thing:amphora` |  | v5 |
| `thing:ash` |  | v4 |
| `thing:axe` |  | v5 |
| `thing:band` |  | v5 |
| `thing:barrel` |  | v4 |
| `thing:baton` |  | v5 |
| `thing:blade` |  | v4 |
| `thing:blaster` |  | v5 |
| `thing:boat` |  | v5 |
| `thing:bone` |  | v4 |
| `thing:book` |  | v4 |
| `thing:bottle` |  | v5 |
| `thing:bow` |  | v4 |
| `thing:bowl` |  | v5 |
| `thing:branch` |  | v5 |
| `thing:bread` |  | v4 |
| `thing:brew-acid` |  | v5 |
| `thing:brew-fire` |  | v5 |
| `thing:brew-flash` |  | v5 |
| `thing:brew-glow` |  | v5 |
| `thing:brew-mutagen` |  | v5 |
| `thing:brew-purge` |  | v5 |
| `thing:brew-remedy` |  | v5 |
| `thing:brew-salve` |  | v5 |
| `thing:brew-sleep` |  | v5 |
| `thing:brew-tonic` |  | v5 |
| `thing:can` |  | v4 |
| `thing:candle` |  | v4 |
| `thing:card` |  | v4 |
| `thing:cart` |  | v5 |
| `thing:cask` |  | v5 |
| `thing:cell` |  | v5 |
| `thing:charm` |  | v4 |
| `thing:chart` |  | v5 |
| `thing:cheese` |  | v4 |
| `thing:chip` |  | v4 |
| `thing:chit` |  | v5 |
| `thing:cloth` |  | v4 |
| `thing:club` |  | v4 |
| `thing:cog` |  | v5 |
| `thing:coin` |  | v4 |
| `thing:cord` |  | v4 |
| `thing:cowl` |  | v5 |
| `thing:crate` |  | v4 |
| `thing:crate-chips` |  | v5 |
| `thing:crystal` |  | v4 |
| `thing:cube` |  | v5 |
| `thing:cup` |  | v4 |
| `thing:cutlass` |  | v5 |
| `thing:data-chip` |  | v5 |
| `thing:domino` |  | v5 |
| `thing:dreamleaf` |  | v5 |
| `thing:ecto` |  | v5 |
| `thing:emberroot` |  | v5 |
| `thing:false-beard` |  | v5 |
| `thing:feather` |  | v4 |
| `thing:figurine` |  | v5 |
| `thing:fish` |  | v5 |
| `thing:flask` |  | v4 |
| `thing:flower` |  | v4 |
| `thing:flyer` |  | v5 |
| `thing:folded-wrap` |  | v16 |
| `thing:freight-crate` |  | v13 |
| `thing:fruit` |  | v4 |
| `thing:fuel` |  | v5 |
| `thing:fuel-can` |  | v5 |
| `thing:fungus` |  | v4 |
| `thing:geiger` |  | v5 |
| `thing:glass-lantern` |  | v5 |
| `thing:glowcap` |  | v5 |
| `thing:glue-moss` |  | v5 |
| `thing:goggles` |  | v5 |
| `thing:greens` |  | v5 |
| `thing:griffin` |  | v5 |
| `thing:gun` |  | v4 |
| `thing:hand-lamp` |  | v16 |
| `thing:hand-mirror` |  | v6 |
| `thing:hard-scale` |  | v5 |
| `thing:holo-mask` |  | v5 |
| `thing:holy-water` |  | v5 |
| `thing:horn` |  | v5 |
| `thing:horse` |  | v5 |
| `thing:hoverbike` |  | v5 |
| `thing:hut` |  | v5 |
| `thing:idol` |  | v5 |
| `thing:injector` |  | v5 |
| `thing:iron-charm` |  | v5 |
| `thing:jar` |  | v5 |
| `thing:key` |  | v4 |
| `thing:lamp-post` |  | v6 |
| `thing:lantern` |  | v4 |
| `thing:lean-to` |  | v5 |
| `thing:letter` |  | v4 |
| `thing:ley-stone` |  | v6 |
| `thing:lockpick` |  | v4 |
| `thing:log` |  | v4 |
| `thing:mana-crystal` |  | v5 |
| `thing:mask` |  | v4 |
| `thing:mask-lead` |  | v5 |
| `thing:meat` |  | v4 |
| `thing:mesh-cloak` |  | v5 |
| `thing:nano-gel` |  | v5 |
| `thing:obol` |  | v5 |
| `thing:oil-lamp` |  | v5 |
| `thing:old-blade` |  | v5 |
| `thing:old-codex` |  | v5 |
| `thing:old-crown` |  | v5 |
| `thing:packet` |  | v5 |
| `thing:paper` |  | v4 |
| `thing:patch` |  | v5 |
| `thing:pelt` |  | v4 |
| `thing:photo-print` |  | v5 |
| `thing:phrasebook` |  | v5 |
| `thing:picture-card` |  | v5 |
| `thing:pie` |  | v5 |
| `thing:pills` |  | v5 |
| `thing:pinecone` |  | v4 |
| `thing:plant` |  | v4 |
| `thing:plot` |  | v5 |
| `thing:pod` |  | v5 |
| `thing:polished-shield` |  | v6 |
| `thing:pot` |  | v4 |
| `thing:power-book` |  | v5 |
| `thing:proto-core` |  | v5 |
| `thing:puffball` |  | v5 |
| `thing:pump` |  | v6 |
| `thing:rad-salt` |  | v5 |
| `thing:recipe-card` |  | v5 |
| `thing:reed` |  | v4 |
| `thing:repair-kit` |  | v5 |
| `thing:revolver` |  | v5 |
| `thing:rifle` |  | v5 |
| `thing:ring` |  | v5 |
| `thing:rope` |  | v5 |
| `thing:sack` |  | v4 |
| `thing:scale` |  | v4 |
| `thing:scrap` |  | v4 |
| `thing:scroll-map` |  | v4 |
| `thing:seal` |  | v5 |
| `thing:seed` |  | v5 |
| `thing:shard` |  | v5 |
| `thing:shards` |  | v4 |
| `thing:sheaf` |  | v5 |
| `thing:shell` |  | v4 |
| `thing:shuttle` |  | v5 |
| `thing:skull` |  | v5 |
| `thing:snare` |  | v4 |
| `thing:sparkle` |  | v4 |
| `thing:spear` |  | v4 |
| `thing:star-compass` |  | v5 |
| `thing:stick` |  | v4 |
| `thing:stick-card` |  | v5 |
| `thing:stim-powder` |  | v5 |
| `thing:stone` |  | v4 |
| `thing:sun-panel` |  | v6 |
| `thing:toolbox` |  | v4 |
| `thing:torc` |  | v4 |
| `thing:torch` |  | v4 |
| `thing:translator-bud` |  | v5 |
| `thing:tuber` |  | v5 |
| `thing:venom` |  | v4 |
| `thing:vest` |  | v4 |
| `thing:vial` |  | v4 |
| `thing:watch` |  | v5 |
| `thing:water-wheel` |  | v6 |
| `thing:waterskin` |  | v20 |
| `thing:windmill` |  | v6 |
| `thing:wreckage` |  | v5 |
| `wall:house` |  | v4 |
