<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Allquery content wiki

Everything the game is made of: 7495 entries in 113 kinds, made from the packs (`packs/`) and their schemas. A page for each kind lists every entry with all its fields, links to the entries it names, and the entries that name it.

This wiki is written by `npm run wiki` and checked by the tests, so it always matches the code. Never edit it by hand: change a pack, then run the command.

What it leaves out on purpose: the secret layer (where caches, traps and lost artifacts lie in a world, a character's past, anything marked secret), which is drawn from the server's key and spoils play if known; and moderation word lists. Art parts and palettes are listed by id; `npm run contact` draws them.

## Characters

| Kind | Entries | First pack says |
| --- | --- | --- |
| [Origins](origins.md) | 18 | Origins: where a character comes from, as a tag bundle (stat leanings, tags, abilities, a little skill). |
| [Races](races.md) | 12 | Races (version 6): what a character is. |
| [Looks](looks.md) | 5 | How a character looks (version 6), apart from race and skin: each attribute and its values. |
| [Roles](roles.md) | 15 | Roles: what a character does, as a tag bundle. |
| [Stats](stats.md) | 5 | The stat core: five universal stats every genre maps onto. |
| [Skills](skills.md) | 12 | Skills rise with use. |
| [Abilities](abilities.md) | 8 | Abilities: actions with costs. |
| [Actor traits](traits.md) | 6 | Personality traits: how a person greets you and talks about themselves. |
| [Backstories](backstories.md) | 17 | Backstories: who a character was before they opened their eyes, revealed by clues (a dream, a birthplace, a kinsman). |
| [Vows](vows.md) | 4 | Vows: optional challenge rules a character takes on, shown in the journal and to people they meet. |
| [Milestones](milestones.md) | 7 | Milestones: first deeds that unlock something new. |
| [Death models](deaths.md) | 15 | How dying works where each genre holds. |
| [Paces](paces.md) | 4 | Paces (generator v14): however busy you are, you grow no hungrier than about three meals a day, no thirstier than five drinks, and no wearier than one night's sleep makes good. |
| [Rhythms](rhythms.md) | 3 | Rhythms (generator v17): with the world clock at about ten minutes a turn, needs follow the clock while you play: as hungry and thirsty a turn as a person typing every fifteen seconds was before (a me |
| [Titles](titles.md) | 10 | Titles people give a character when news of enough of their deeds has reached them (version 5). |
| [Virtues](virtues.md) | 8 | The values deeds are tagged with. |

## Things and making

| Kind | Entries | First pack says |
| --- | --- | --- |
| [Kinds of thing](kinds.md) | 471 | Templates for things: adjectives, examine lines, tags, containers and writing. |
| [Materials](materials.md) | 12 | Materials: a material tag implies others, which action rules read (wood burns, glass breaks). |
| [States](states.md) | 5 | States a thing can be put in by an action rule. |
| [Tags](tags.md) | 137 | Genre-neutral concepts. |
| [Action rules](actions.md) | 11 | Verbs written as rules over tags. |
| [Recipes](recipes.md) | 13 | Crafting rules: inputs by tags, a tool and a place. |
| [Reagents](reagents.md) | 15 | What things are good for in a brew (version 5): any thing with the tag carries the properties, so old things in old places are ingredients too, read when they are used and never written into them. |
| [Brews](brews.md) | 10 | Alchemy (version 5): a brew is a rule over properties, not ingredients. |
| [Brew styles](brewstyles.md) | 6 | How a brew is made and named in each world (version 5): potions where there is magic, herbal remedies in the green places, street drugs in the cities, chems in the wastes, nanite cocktails among the m |
| [Brew side effects](brewsides.md) | 6 | Side effects (version 5): a property in a brew that its rule didn't need does something of its own to whoever drinks it. |
| [Conversions](conversions.md) | 7 | Conversion rules (version 5): currencies, power sources and skills can be traded or translated at a cost. |
| [Augments](augments.md) | 16 | Changed parts of the body (version 5): cyber parts fitted at a clinic for money, mutations from radiation and mutagens, and blessings from a god who favours you. |
| [Structures](structures.md) | 12 | Building (version 5): a structure is a rule over tags and counts, built from what you carry and what lies here. |
| [Goods](goods.md) | 10 | Goods that settlements make and need (version 6). |
| [Producers](producers.md) | 27 | Producers in version 6 settlements: what each makes, what it needs (from its own settlement or one within two regions), and where it is found. |
| [Crops](crops.md) | 7 | Farming (version 5): what grows from each seed, in how many good days, and in what. |
| [Soils](soils.md) | 16 | How well things grow in each biome (version 5): fertility from 0 (nothing grows) to 1. |
| [Artworks](artworks.md) | 5 | Works of art people make in towns (version 5): what form they take in each kind of place, and what they are about. |
| [Artifacts](artifacts.md) | 6 | Named artifacts (version 5): one may come out of each event of deep history, made by someone and lost by someone else. |

## Creatures and the land

| Kind | Entries | First pack says |
| --- | --- | --- |
| [Creatures](creatures.md) | 104 | Creatures: things with needs (food, safety) and a behaviour. |
| [Natures of tamed and bred creatures (version 6)](natures.md) | 3 | Traits of tamed and bred creatures (version 6); read by systems/bonds.ts. |
| [Food web](foodweb.md) | 11 | Who eats whom (version 5): a predator and its prey, by creature id or by a creature tag (tag:animal). |
| [Biomes](biomes.md) | 26 | The terrain kinds of the first wilderness. |
| [Genres](genres.md) | 15 | Cyberpunk: neon sprawls under corporate towers. |
| [Townscapes](townscapes.md) | 15 | Townscapes (generator v19): what the streets of a town look like in each genre, keyed by genre id. |
| [Forces meeting](forces.md) | 13 | What happens where two genre forces meet. |
| [Sites](sites.md) | 11 | Places within a room: one landmark per region, and minor sites scattered by chance. |
| [Dungeons](dungeons.md) | 10 | Dungeons (generator v8): one may lie under a region, themed by the genre of the land above. |
| [Set pieces](setpieces.md) | 13 | Stage 3 set pieces: rare rooms that put the new systems in reach (a lock to pick, gear to wield, hides to work). |
| [Hazards](hazards.md) | 6 | Hazard zones: each a field of its own noise where its genre or biome allows. |
| [Traps](traps.md) | 133 | Traps and defences: hidden things that trigger by rule when you walk in. |
| [Weather](weather.md) | 24 | Weather: a function of region and world time (6-hour blocks), chosen by climate and genre. |
| [Seasons](seasons.md) | 4 | The world year: four seasons of 12 world days each (a real day each). |
| [Disasters](disasters.md) | 8 | Disasters (version 5): rare events scheduled from the seed, at most one per realm per season, each with a reach in regions and a length in days. |
| [Forage](forage.md) | 13 | Forage (generator v9): what a search outdoors may turn up once a day in each region, by biome and genre. |
| [Gather](gather.md) | 7 | Wild food (generator v18): what gathering turns up to eat out in the wild, by biome, once a day per player in each region. |
| [Diseases](diseases.md) | 15 | Diseases: conditions with transmission tags (air, touch, water, bite, data, belief) that spread along roads and trade routes as epidemics, then burn out. |
| [Damage types](damage.md) | 9 | Damage types. |
| [Counters](counters.md) | 5 | Counters (version 5): what carried things do against a force. |
| [Tactics](tactics.md) | 3 | How a party fights together (stage 12, generator v11): side by side, guarding each other, and sharing what a kill counts for. |

## People and society

| Kind | Entries | First pack says |
| --- | --- | --- |
| [People](people.md) | 96 | People of generator version 2: a role, what they do, and how far their knowledge reaches (regions around home). |
| [Actor roles](actors.md) | 5 | People who can be met. |
| [Jobs](jobs.md) | 31 | Work people will pay for: a shift for a local, paid in local money once a day, tiring you. |
| [Actor needs (quests)](needs.md) | 31 | Needs: an actor's unmet goals, the seeds of quests. |
| [Schedules](schedules.md) | 6 | Daily routines by job (generator version 3): home (in, but not working), work (in and working), field or square (out, not at home). |
| [Divine temperaments](temperaments.md) | 6 | How a deity takes what mortals do (version 5): how fast favour rises and falls, and how low it may fall before the deity curses someone. |
| [Item values by tag](values.md) | 30 | What a tag adds to a thing's worth. |
| [Cultures](cultures.md) | 20 | Cultures: peoples with their own names, greetings, customs, taboos, food, dress, music and building style. |
| [Governments](governments.md) | 19 | Group actors that rule realms: shape by genre blend, with a ruler, a currency, a seat, the values they weigh and the laws they may make. |
| [Charters](charters.md) | 19 | Money rules of each kind of government (version 6, realms drawn at 6 or later): the toll on roads into the realm, whether it keeps a bank and at what weekly interest (percent), goods it outlaws (one i |
| [Armies](armies.md) | 19 | Armies that march (version 12): one for each government, raised when its realm goes to war. |
| [Laws](laws.md) | 6 | Laws a government may make. |
| [Factions](factions.md) | 18 | Canon-level factions: groups with goals and a table of relations, each weighing deeds by its own values. |
| [Deeds](deeds.md) | 93 | Deeds: what a character does that others hear about. |
| [Rumour distortions](rumours.md) | 4 | How rumours distort as they are retold, one chance per town they pass through. |
| [Travellers](travellers.md) | 6 | Near-player travellers who live in settlements and make journeys between them. |
| [Shops](shops.md) | 44 | Shops as actors (generator version 3): which jobs keep a shop, what they sell and buy by tag, what they make (cheaper there), and their weekly float of money. |
| [Outfits](outfits.md) | 15 | Outfitting (generator v16), one entry per genre: in towns drawn at v16 or later, each of these shops always has these things for sale (a light and something warm), besides its usual stock. |
| [Provisions](provisions.md) | 16 | Provisions (generator v20), one entry per genre: in towns drawn at v20 or later, every shop the genre's townsfolk keep always has something to eat and something to drink for sale, besides its usual st |
| [Dealers](dealers.md) | 14 | Dealers (generator v9): shopkeepers who also buy what nobody else in their town would, at a poorer price, so every find and every trophy has a buyer. |
| [Bounties](bounties.md) | 15 | Bounties (generator v9): each week a settlement's elder or keeper of the peace pays for one hostile lair near it to be dealt with. |
| [Honours](honours.md) | 19 | Honours and how each government chooses its ruler (generator v10): four ranks a player rises through at court by standing, service and a fee, and whether the throne passes by heredity (so a royal marr |
| [Trades](trades.md) | 3 | Ranks in a trade (generator v10): reached by skill in the work you do for people, they raise your wage and count with councils that choose rulers by merit. |
| [Petitions heard by a realm's court (version 7)](petitions.md) | 3 | What a realm's court hears from players at a town square (version 7): a pardon, a guild charter or a hearing. |
| [Name grammars](names.md) | 12 | Name grammars: each part is a list to pick from, or an optional part with a chance. |

## Powers

| Kind | Entries | First pack says |
| --- | --- | --- |
| [Power sources](sources.md) | 5 | Power sources (version 5): mana, faith and psi are pools the character carries, refilling where the local blend lets them; charge and fuel are held in things. |
| [Spells](spells.md) | 17 | Spells (version 5): actions that cost a power source and apply a rule at range or over a room. |
| [Hacks](hacks.md) | 4 | Hacking (version 5): spells for machines, as rules over networked and locked tags. |
| [Divine domains](domains.md) | 14 | Divine domains (version 5): what a deity rules, what offerings it likes, which deeds it values, which domains it opposes, what it scatters where it holds sway, and the blessing and curse it gives. |
| [Portals](portals.md) | 5 | Portals (version 5): a structure with two addresses. |
| [Curses and blessings](curses.md) | 28 | Curses and blessings (version 5): long-lasting marks a deity (or a wish gone wrong) leaves on someone, with what they change and how a curse can be lifted: prayer to a god who likes you, an offering o |
| [Suppression zones](suppressions.md) | 5 | Suppression zones (version 5): places where a power source fails, whatever the axis says. |
| [Summons and constructs (version 6)](bindings.md) | 5 | Summoned and made creatures bound to a player (version 6), systems/bindings.ts. |

## Travel, trade and war

| Kind | Entries | First pack says |
| --- | --- | --- |
| [Transports](transports.md) | 11 | Transports (version 5): a horse, a boat, a hoverbike or a shuttle is a thing with a movement ability (land, water, air or space) and a fuel or stamina cost, sold where the genre suits it. |
| [Holds](holds.md) | 11 | Holds (generator v13): crates of freight each transport carries. |
| [Freight](freight.md) | 10 | Freight (generator v13): what a crate of each good costs where it is made. |
| [Hulls](hulls.md) | 8 | The parts of each vehicle (version 6): a hull that keeps it whole, what moves it, and any guns. |
| [Raiders](raiders.md) | 4 | Raiders that fall on vehicles out of town (version 6), by what they travel: water, land, air or the void. |
| [Regional events](regionals.md) | 5 | Regional events (version 5): big deeds change the world around them for a while. |

## Story and lore

| Kind | Entries | First pack says |
| --- | --- | --- |
| [Deep history](history.md) | 22 | Kinds of deep-history event. |
| [Legends](legends.md) | 3 | How old stories drift as they are retold (version 5): each generation, in each region the story passes through, it may change in one of these ways. |
| [Myths](myths.md) | 7 | Myths told of the gods (version 5). |
| [Mysteries](mysteries.md) | 3 | How the clues to a lost artifact read in each kind of place: a mark at the heart of the place it was lost, and turned earth where it lies. |
| [Forms of songs about players (version 6)](songforms.md) | 4 | How a region sings of a player's deed (version 6), systems/legends.ts. |
| [Forms of art players make in town squares (version 44)](artforms.md) | 13 | Forms of art a player makes in a town square (version 44, \#109; systems/lore.ts compose). |
| [How songs about players change over the years (version 6)](drifts.md) | 5 | How a song about a player changes each year in the telling (version 6), systems/legends.ts. |
| [People who prophesy (version 6)](seers.md) | 6 | People who can foretell what is coming (version 6), systems/prophecy.ts. |
| [What seers foretell, clearly or vaguely (version 6)](omens.md) | 6 | What a seer can foretell of the next event in a realm, clearly or vaguely (version 6), systems/prophecy.ts. |

## Words and play

| Kind | Entries | First pack says |
| --- | --- | --- |
| [Verbs](verbs.md) | 225 | Verbs of peaceful roads to power (generator v10): honours, choosings and royal marriage. |
| [Directions](directions.md) | 6 | Directions of movement. |
| [Filler words](filler.md) | 1 | Words the parser drops. |
| [Paraphrases](paraphrases.md) | 225 | Ways people say each command, for the intent model behind the did-you-mean advisor (engine/intent.ts). |
| [Paraphrase slot words](paraphrase-slots.md) | 3 | Words that fill the {dir}, {person} and {topic} slots of paraphrases when the intent model trains. |
| [Phrases](phrases.md) | 4300 | Version 25: something to do and fair warning. |
| [Guided first hour](guide.md) | 12 | The guided first hour: goals in order, each with a hint. |

## Art

| Kind | Entries | First pack says |
| --- | --- | --- |
| [Art parts](parts.md) | 469 | Part kits for procedural art (stage 4). |
| [Art palettes](palettes.md) | 114 | Palettes for procedural art (stage 4): a wash and accent per genre, a light-middle-dark ramp per material, a colour per biome for maps, how each weather is drawn, skin, hair and cloak tones for people |
