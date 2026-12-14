<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Bounties

Kind `bounties`: 15 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/bounties/v9.json` | v9 | 15 | Bounties (generator v9): each week a settlement's elder or keeper of the peace pays for one hostile lair near it to be dealt with. |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `genres` | list of strings | Genres of the settlements whose people post this kind of bounty. |
| `people` | list of strings | Who posts it and pays it out: the settlement's elder and its keepers of the peace. |
| `word` | string | What it is called there (a bounty, a contract, a removal notice). |
| `notice` | string | How the poster tells of it; {name} is the poster, {quarry} the creature with its article (a wolf), {where} the way there and {reward} the pay. |
| `none` | string | Said when nothing near the settlement needs killing this week; {name} is the poster. |
| `paid` | string | Said when the bounty is paid; {name}, {creature} and {reward}. |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [cyberpunk](bounties.md#cyberpunk) | contract | v9 |
| [high-fantasy](bounties.md#high-fantasy) | bounty | v9 |
| [mythology](bounties.md#mythology) | bounty | v9 |
| [nuclear-wastes](bounties.md#nuclear-wastes) | bounty | v9 |
| [pirates](bounties.md#pirates) | price | v9 |
| [post-apocalypse](bounties.md#post-apocalypse) | bounty | v9 |
| [robots](bounties.md#robots) | removal order | v9 |
| [solarpunk](bounties.md#solarpunk) | call for help | v9 |
| [space-opera](bounties.md#space-opera) | bounty | v9 |
| [steampunk](bounties.md#steampunk) | reward | v9 |
| [supernatural](bounties.md#supernatural) | reward | v9 |
| [sword-sorcery](bounties.md#sword-sorcery) | blood price | v9 |
| [utopia](bounties.md#utopia) | removal notice | v9 |
| [weird-west](bounties.md#weird-west) | wanted poster | v9 |
| [wild](bounties.md#wild) | bounty | v9 |

<a id="cyberpunk"></a>

### cyberpunk

Since v9. Pack **earn** (`packs/bounties/v9.json`).

- **genres**: [cyberpunk](genres.md#cyberpunk)
- **people**: [corp-liaison](people.md#corp-liaison), [enforcer](people.md#enforcer)
- **word**: contract
- **notice**: {name} flicks a contract to your feed: {reward} to remove {quarry}, last seen {where}.
- **none**: {name} says, "No open contracts. Check back next cycle."
- **paid**: {name} transfers {reward}. "Contract closed: one {creature}."

<a id="high-fantasy"></a>

### high-fantasy

Since v9. Pack **earn** (`packs/bounties/v9.json`).

- **genres**: [high-fantasy](genres.md#high-fantasy)
- **people**: [alderman](people.md#alderman), [knight-errant](people.md#knight-errant)
- **word**: bounty
- **notice**: {name} points to a notice nailed to the market cross: a bounty of {reward} on {quarry} that lairs {where}.
- **none**: {name} shakes their head. "No bounties this week. The roads are quiet, thank the gods."
- **paid**: {name} counts {reward} into your hand. "For the {creature}. The village is grateful."

<a id="mythology"></a>

### mythology

Since v9. Pack **earn** (`packs/bounties/v9.json`).

- **genres**: [mythology](genres.md#mythology)
- **people**: [archon](people.md#archon), [hoplite](people.md#hoplite)
- **word**: bounty
- **notice**: {name} says, "The council offers {reward} to whoever slays {quarry}. It dens {where}."
- **none**: {name} says, "The council has posted no bounty this week. The gods are kind."
- **paid**: {name} weighs out {reward}. "For the {creature}. The polis honours you."

<a id="nuclear-wastes"></a>

### nuclear-wastes

Since v9. Pack **earn** (`packs/bounties/v9.json`).

- **genres**: [nuclear-wastes](genres.md#nuclear-wastes)
- **people**: [shelter-warden](people.md#shelter-warden), [guard](people.md#guard)
- **word**: bounty
- **notice**: {name} taps a list on the hatch: {reward} in rations for {quarry}, {where}.
- **none**: {name} says, "Nothing on the list this week. Stay below if you can."
- **paid**: {name} counts out {reward}. "One less {creature} at the hatch."

<a id="pirates"></a>

### pirates

Since v9. Pack **earn** (`packs/bounties/v9.json`).

- **genres**: [pirates](genres.md#pirates)
- **people**: [harbourmaster](people.md#harbourmaster), [quartermaster](people.md#quartermaster)
- **word**: price
- **notice**: {name} says, "There's a price of {reward} on {quarry}. You'll find it {where}."
- **none**: {name} says, "No prices posted this week. Try the taverns."
- **paid**: {name} pays you {reward}. "A fair price for the {creature}."

<a id="post-apocalypse"></a>

### post-apocalypse

Since v9. Pack **earn** (`packs/bounties/v9.json`).

- **genres**: [post-apocalypse](genres.md#post-apocalypse)
- **people**: [boss](people.md#boss), [guard](people.md#guard)
- **word**: bounty
- **notice**: {name} jerks a thumb at a board of scrap. "{reward} for {quarry}. It nests {where}. Bring proof."
- **none**: {name} says, "Nothing worth paying for out there this week."
- **paid**: {name} tosses you {reward}. "Good. One less {creature} on the road."

<a id="robots"></a>

### robots

Since v9. Pack **earn** (`packs/bounties/v9.json`).

- **genres**: [robots](genres.md#robots)
- **people**: [overseer-unit](people.md#overseer-unit), [sentry-unit](people.md#sentry-unit)
- **word**: removal order
- **notice**: {name} displays a removal order: {quarry}, located {where}. Payment on completion: {reward}.
- **none**: {name} reports: "No removal orders are open this cycle."
- **paid**: {name} transfers {reward}. "Removal order complete: {creature}."

<a id="solarpunk"></a>

### solarpunk

Since v9. Pack **earn** (`packs/bounties/v9.json`).

- **genres**: [solarpunk](genres.md#solarpunk)
- **people**: [assembly-speaker](people.md#assembly-speaker)
- **word**: call for help
- **notice**: {name} says, "The assembly asked for help with {quarry}. It keeps {where}. There's {reward} from the common fund for whoever moves it on for good."
- **none**: {name} says, "No calls for help this week. Everyone's well."
- **paid**: {name} pays you {reward} from the common fund. "Thank you for dealing with the {creature}."

<a id="space-opera"></a>

### space-opera

Since v9. Pack **earn** (`packs/bounties/v9.json`).

- **genres**: [space-opera](genres.md#space-opera)
- **people**: [port-master](people.md#port-master), [port-guard](people.md#port-guard), [bounty-hunter](people.md#bounty-hunter)
- **word**: bounty
- **notice**: {name} brings up the bounty board: {quarry}, {where}. {reward} on confirmation.
- **none**: {name} says, "Board's clear this week. Quiet sector."
- **paid**: {name} transfers {reward}. "Bounty confirmed: one {creature}."

<a id="steampunk"></a>

### steampunk

Since v9. Pack **earn** (`packs/bounties/v9.json`).

- **genres**: [steampunk](genres.md#steampunk)
- **people**: [alderman](people.md#alderman), [constable](people.md#constable)
- **word**: reward
- **notice**: {name} shows you a printed handbill: a reward of {reward} for {quarry}, reported {where}.
- **none**: {name} says, "No handbills this week. The streets are orderly."
- **paid**: {name} pays you {reward}. "The ward thanks you for the {creature}."

<a id="supernatural"></a>

### supernatural

Since v9. Pack **earn** (`packs/bounties/v9.json`).

- **genres**: [supernatural](genres.md#supernatural)
- **people**: [mayor](people.md#mayor), [sheriff](people.md#sheriff), [ghost-hunter](people.md#ghost-hunter)
- **word**: reward
- **notice**: {name} lowers their voice. "There's {reward} for anyone who'll deal with {quarry}. It keeps {where}."
- **none**: {name} says, "Nothing's been seen this week. Let's keep it that way."
- **paid**: {name} slides {reward} across. "Nobody needs to know about the {creature}."

<a id="sword-sorcery"></a>

### sword-sorcery

Since v9. Pack **earn** (`packs/bounties/v9.json`).

- **genres**: [sword-sorcery](genres.md#sword-sorcery)
- **people**: [chieftain](people.md#chieftain)
- **word**: blood price
- **notice**: {name} bangs a fist on the table. "{reward} to whoever brings me the head of {quarry}! It lairs {where}."
- **none**: {name} says, "No blood price this week. Drink, and wait."
- **paid**: {name} throws you {reward}. "Ha! The {creature} is dead!"

<a id="utopia"></a>

### utopia

Since v9. Pack **earn** (`packs/bounties/v9.json`).

- **genres**: [utopia](genres.md#utopia)
- **people**: [harmony-steward](people.md#harmony-steward), [compliance-officer](people.md#compliance-officer)
- **word**: removal notice
- **notice**: {name} smiles. "A removal notice is open for {quarry}, {where}. The Council credits {reward} on completion."
- **none**: {name} smiles. "There are no removal notices. Everything is in harmony."
- **paid**: {name} credits you {reward}. "Thank you, citizen. The {creature} is no longer a concern."

<a id="weird-west"></a>

### weird-west

Since v9. Pack **earn** (`packs/bounties/v9.json`).

- **genres**: [weird-west](genres.md#weird-west)
- **people**: [marshal](people.md#marshal), [deputy](people.md#deputy)
- **word**: wanted poster
- **notice**: {name} nods at a poster on the jailhouse wall: {quarry}, wanted, {reward}. Seen {where}.
- **none**: {name} says, "No posters this week. Quiet as a grave."
- **paid**: {name} counts out {reward}. "That {creature} won't be missed."

<a id="wild"></a>

### wild

Since v9. Pack **earn** (`packs/bounties/v9.json`).

- **genres**: [wild](genres.md#wild)
- **people**: [reeve](people.md#reeve)
- **word**: bounty
- **notice**: {name} scratches their chin. "There's {reward} from the common purse for whoever deals with {quarry}. It lairs {where}."
- **none**: {name} says, "Nothing's been taking the sheep this week. No bounty."
- **paid**: {name} pays you {reward} from the common purse. "That {creature} won't trouble us again."
