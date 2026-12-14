<!-- Written by npm run wiki from the packs. Do not edit by hand. -->

# Honours

Kind `honours`: 19 entries. [All kinds](README.md).

## Packs

| File | Since | Entries | What it adds |
| --- | --- | --- | --- |
| `packs/honours/v10.json` | v10 | 19 | Honours and how each government chooses its ruler (generator v10): four ranks a player rises through at court by standing, service and a fee, and whether the throne passes by heredity (so a royal marriage leads to it) or is chosen (an election, a council's choice or acclamation, which a player of rank may stand for). |

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `succession` | string | How the throne passes: by heredity (a royal marriage leads to it), or chosen by election, a council or acclamation (a player of rank may stand). |
| `word` | string | What the choosing (or the court, for heredity) is called, as in "the conclave". |
| `term` | number | Years between choosings, for a chosen ruler. |
| `consort` | string | What the spouse of a hereditary ruler is called. |
| `vote` | object | How a candidate is weighed: points per standing with the realm, per rank of honour and per rank in a trade. |
| `serves` | object | Deeds done in the realm that count as service toward a rank, by deed id, and what each is worth. |
| `grant` | string | Said when a rank is granted; {ruler}, {title} and {realm} are filled in. |
| `ranks` | list of objects | The ranks, lowest first. |

## Entries

| Id | Name | Since |
| --- | --- | --- |
| [ai-council](honours.md#ai-council) | the council's selection | v10 |
| [assembly](honours.md#assembly) | the assembly's vote | v10 |
| [brethren](honours.md#brethren) | the vote of the crews | v10 |
| [corporate-zone](honours.md#corporate-zone) | the board | v10 |
| [county](honours.md#county) | the county election | v10 |
| [free-towns](honours.md#free-towns) | the town vote | v10 |
| [governorate](honours.md#governorate) | the Governor's house | v10 |
| [harmony](honours.md#harmony) | the consensus | v10 |
| [jarldom](honours.md#jarldom) | the jarl's hall | v10 |
| [kingdom](honours.md#kingdom) | the king's peers | v10 |
| [moot](honours.md#moot) | the moot | v10 |
| [polis-league](honours.md#polis-league) | the assembly's vote | v10 |
| [process](honours.md#process) | the optimisation | v10 |
| [scrap-council](honours.md#scrap-council) | the council's count | v10 |
| [shelter-command](honours.md#shelter-command) | the command review | v10 |
| [territory](honours.md#territory) | the territorial election | v10 |
| [theocracy](honours.md#theocracy) | the conclave | v10 |
| [viceroyalty](honours.md#viceroyalty) | the orbital palace | v10 |
| [warlord](honours.md#warlord) | the gathering of the gangs | v10 |

<a id="ai-council"></a>

### ai-council

Since v10. Pack **power** (`packs/honours/v10.json`).

- **succession**: council
- **word**: the council's selection
- **vote**: standing 1, rank 2, trade 1
- **serves**: finish-need 1, bounty 1, cure-sick 1, fight-war 1, beat-raiders 0.5, mend 1, clear-debt 0.5, build 0.3, work 0.1, connect 0.5
- **grant**: A light on the wall turns green. {ruler} speaks: "Status updated: {title} of {realm}."
- **ranks**
  - **title**: registered citizen; **standing**: 1; **service**: 1; **fee**: 0
  - **title**: trusted node; **standing**: 3; **service**: 3; **fee**: 10
  - **title**: administrator; **standing**: 5; **service**: 6; **fee**: 25
  - **title**: council delegate; **standing**: 7; **service**: 10; **fee**: 50
- **term**: 3

<a id="assembly"></a>

### assembly

Since v10. Pack **power** (`packs/honours/v10.json`).

- **succession**: election
- **word**: the assembly's vote
- **vote**: standing 2, rank 1
- **serves**: finish-need 1, bounty 1, cure-sick 1, fight-war 1, beat-raiders 0.5, mend 0.5, clear-debt 0.5, build 0.5, work 0.1, plant 0.2
- **grant**: {ruler} reads your name to the hall, and the hall claps. "{title}."
- **ranks**
  - **title**: member of the assembly; **standing**: 1; **service**: 1; **fee**: 0
  - **title**: working-group lead; **standing**: 3; **service**: 3; **fee**: 10
  - **title**: delegate; **standing**: 5; **service**: 6; **fee**: 25
  - **title**: steward of the commons; **standing**: 7; **service**: 10; **fee**: 50
- **term**: 1

<a id="brethren"></a>

### brethren

Since v10. Pack **power** (`packs/honours/v10.json`).

- **succession**: election
- **word**: the vote of the crews
- **vote**: standing 1, rank 2
- **serves**: finish-need 1, bounty 1, cure-sick 1, fight-war 1, beat-raiders 1, mend 0.5, clear-debt 0.5, build 0.3, work 0.1, smuggle 0.5
- **grant**: {ruler} has you sign the articles in your own blood. "Welcome aboard, {title}."
- **ranks**
  - **title**: able hand; **standing**: 1; **service**: 1; **fee**: 0
  - **title**: bosun; **standing**: 3; **service**: 3; **fee**: 10
  - **title**: captain; **standing**: 5; **service**: 6; **fee**: 25
  - **title**: commodore; **standing**: 7; **service**: 10; **fee**: 50
- **term**: 1

<a id="corporate-zone"></a>

### corporate-zone

Since v10. Pack **power** (`packs/honours/v10.json`).

- **succession**: council
- **word**: the board
- **vote**: standing 1, rank 2, trade 1
- **serves**: finish-need 1, bounty 1, cure-sick 1, fight-war 1, beat-raiders 0.5, mend 0.5, clear-debt 0.5, build 0.3, work 0.2
- **grant**: {ruler} doesn't look up from a screen. "Your access is upgraded, {title}."
- **ranks**
  - **title**: associate; **standing**: 1; **service**: 1; **fee**: 0
  - **title**: manager; **standing**: 3; **service**: 3; **fee**: 10
  - **title**: director; **standing**: 5; **service**: 6; **fee**: 25
  - **title**: vice president; **standing**: 7; **service**: 10; **fee**: 50
- **term**: 2

<a id="county"></a>

### county

Since v10. Pack **power** (`packs/honours/v10.json`).

- **succession**: election
- **word**: the county election
- **vote**: standing 2, rank 1
- **serves**: finish-need 1, bounty 1, cure-sick 1, fight-war 1, beat-raiders 0.5, mend 0.5, clear-debt 0.5, build 0.3, work 0.1
- **grant**: {ruler} shakes your hand for the newspaper. "{title}, congratulations."
- **ranks**
  - **title**: deputy; **standing**: 1; **service**: 1; **fee**: 0
  - **title**: selectman; **standing**: 3; **service**: 3; **fee**: 10
  - **title**: alderman; **standing**: 5; **service**: 6; **fee**: 25
  - **title**: council member; **standing**: 7; **service**: 10; **fee**: 50
- **term**: 2

<a id="free-towns"></a>

### free-towns

Since v10. Pack **power** (`packs/honours/v10.json`).

- **succession**: election
- **word**: the town vote
- **vote**: standing 2, rank 1, trade 1
- **serves**: finish-need 1, bounty 1, cure-sick 1, fight-war 1, beat-raiders 0.5, mend 0.5, clear-debt 0.5, build 0.3, work 0.1
- **grant**: {ruler} writes your name in the league's great book. "{title}, from this day."
- **ranks**
  - **title**: freeman of the league; **standing**: 1; **service**: 1; **fee**: 0
  - **title**: guild warden; **standing**: 3; **service**: 3; **fee**: 10
  - **title**: alderman; **standing**: 5; **service**: 6; **fee**: 25
  - **title**: magistrate; **standing**: 7; **service**: 10; **fee**: 50
- **term**: 2

<a id="governorate"></a>

### governorate

Since v10. Pack **power** (`packs/honours/v10.json`).

- **succession**: heredity
- **word**: the Governor's house
- **vote**: standing 1, rank 2
- **serves**: finish-need 1, bounty 1, cure-sick 1, fight-war 1, beat-raiders 0.5, mend 1, clear-debt 0.5, build 0.3, work 0.1
- **grant**: {ruler} signs a stiff card with a brass pen. "Welcome, {title}."
- **ranks**
  - **title**: esquire; **standing**: 1; **service**: 1; **fee**: 0
  - **title**: member of the board; **standing**: 3; **service**: 3; **fee**: 10
  - **title**: commissioner; **standing**: 5; **service**: 6; **fee**: 25
  - **title**: lieutenant governor; **standing**: 7; **service**: 10; **fee**: 50
- **consort**: Governor's consort

<a id="harmony"></a>

### harmony

Since v10. Pack **power** (`packs/honours/v10.json`).

- **succession**: council
- **word**: the consensus
- **vote**: standing 2, rank 1
- **serves**: finish-need 1, bounty 1, cure-sick 1.5, fight-war 1, beat-raiders 0.5, mend 0.5, clear-debt 0.5, build 0.3, work 0.1
- **grant**: {ruler} smiles a careful smile. "Everyone agrees: you are {title} now."
- **ranks**
  - **title**: contributor; **standing**: 1; **service**: 1; **fee**: 0
  - **title**: facilitator; **standing**: 3; **service**: 3; **fee**: 10
  - **title**: harmonist; **standing**: 5; **service**: 6; **fee**: 25
  - **title**: senior harmonist; **standing**: 7; **service**: 10; **fee**: 50
- **term**: 2

<a id="jarldom"></a>

### jarldom

Since v10. Pack **power** (`packs/honours/v10.json`).

- **succession**: heredity
- **word**: the jarl's hall
- **vote**: standing 1, rank 2
- **serves**: finish-need 1, bounty 1.5, cure-sick 1, fight-war 2, beat-raiders 0.5, mend 0.5, clear-debt 0.5, build 0.3, work 0.1
- **grant**: {ruler} gives you an arm-ring of silver. "Wear it, {title}."
- **ranks**
  - **title**: huscarl; **standing**: 1; **service**: 1; **fee**: 0
  - **title**: thegn; **standing**: 3; **service**: 3; **fee**: 10
  - **title**: hersir; **standing**: 5; **service**: 6; **fee**: 25
  - **title**: jarl's sworn; **standing**: 7; **service**: 10; **fee**: 50
- **consort**: jarl's consort

<a id="kingdom"></a>

### kingdom

Since v10. Pack **power** (`packs/honours/v10.json`).

- **succession**: heredity
- **word**: the king's peers
- **vote**: standing 1, rank 2
- **serves**: finish-need 1, bounty 1, cure-sick 1, fight-war 1, beat-raiders 0.5, mend 0.5, clear-debt 0.5, build 0.3, work 0.1
- **grant**: {ruler} lays a blade on each of your shoulders. "Rise, {title} of {realm}."
- **ranks**
  - **title**: knight; **standing**: 1; **service**: 1; **fee**: 0
  - **title**: banneret; **standing**: 3; **service**: 3; **fee**: 10
  - **title**: marcher lord; **standing**: 5; **service**: 6; **fee**: 25
  - **title**: royal councillor; **standing**: 7; **service**: 10; **fee**: 50
- **consort**: consort

<a id="moot"></a>

### moot

Since v10. Pack **power** (`packs/honours/v10.json`).

- **succession**: acclaim
- **word**: the moot
- **vote**: standing 2, rank 1
- **serves**: finish-need 1, bounty 2, cure-sick 1, fight-war 1, beat-raiders 0.5, mend 0.5, clear-debt 0.5, build 0.3, work 0.1
- **grant**: {ruler} paints the tribe's mark on your arm. "You are {title} now, of {realm}."
- **ranks**
  - **title**: spear of the tribe; **standing**: 1; **service**: 1; **fee**: 0
  - **title**: hunt leader; **standing**: 3; **service**: 3; **fee**: 10
  - **title**: elder's voice; **standing**: 5; **service**: 6; **fee**: 25
  - **title**: elder; **standing**: 7; **service**: 10; **fee**: 50
- **term**: 2

<a id="polis-league"></a>

### polis-league

Since v10. Pack **power** (`packs/honours/v10.json`).

- **succession**: election
- **word**: the assembly's vote
- **vote**: standing 2, rank 1
- **serves**: finish-need 1, bounty 1, cure-sick 1, fight-war 1, beat-raiders 0.5, mend 0.5, clear-debt 0.5, build 0.3, work 0.1
- **grant**: {ruler} crowns you with a wreath of olive. "{title} of {realm}."
- **ranks**
  - **title**: citizen; **standing**: 1; **service**: 1; **fee**: 0
  - **title**: councillor of the boule; **standing**: 3; **service**: 3; **fee**: 10
  - **title**: strategos; **standing**: 5; **service**: 6; **fee**: 25
  - **title**: ephor; **standing**: 7; **service**: 10; **fee**: 50
- **term**: 1

<a id="process"></a>

### process

Since v10. Pack **power** (`packs/honours/v10.json`).

- **succession**: council
- **word**: the optimisation
- **vote**: rank 2, trade 2
- **serves**: finish-need 1, bounty 1, cure-sick 1, fight-war 1, beat-raiders 0.5, mend 1, clear-debt 0.5, build 0.3, work 0.1, connect 0.5
- **grant**: {ruler} writes a new line into the core. "Role assigned: {title}."
- **ranks**
  - **title**: registered unit; **standing**: 1; **service**: 1; **fee**: 0
  - **title**: subroutine; **standing**: 3; **service**: 3; **fee**: 10
  - **title**: co-process; **standing**: 5; **service**: 6; **fee**: 25
  - **title**: process kernel; **standing**: 7; **service**: 10; **fee**: 50
- **term**: 1

<a id="scrap-council"></a>

### scrap-council

Since v10. Pack **power** (`packs/honours/v10.json`).

- **succession**: council
- **word**: the council's count
- **vote**: rank 2, trade 2
- **serves**: finish-need 1, bounty 1, cure-sick 1, fight-war 1, beat-raiders 0.5, mend 1, clear-debt 0.5, build 0.5, work 0.1
- **grant**: {ruler} stamps a tin token with your mark. "{title}. Don't waste it."
- **ranks**
  - **title**: sorter; **standing**: 1; **service**: 1; **fee**: 0
  - **title**: foreman; **standing**: 3; **service**: 3; **fee**: 10
  - **title**: councillor's hand; **standing**: 5; **service**: 6; **fee**: 25
  - **title**: councillor; **standing**: 7; **service**: 10; **fee**: 50
- **term**: 2

<a id="shelter-command"></a>

### shelter-command

Since v10. Pack **power** (`packs/honours/v10.json`).

- **succession**: council
- **word**: the command review
- **vote**: standing 1, rank 2, trade 1
- **serves**: finish-need 1, bounty 1, cure-sick 1.5, fight-war 1, beat-raiders 0.5, mend 1, clear-debt 0.5, build 0.3, work 0.1
- **grant**: {ruler} keys your new clearance into the door. "{title}. Keep us alive."
- **ranks**
  - **title**: registered dweller; **standing**: 1; **service**: 1; **fee**: 0
  - **title**: section chief; **standing**: 3; **service**: 3; **fee**: 10
  - **title**: overseer; **standing**: 5; **service**: 6; **fee**: 25
  - **title**: deputy warden; **standing**: 7; **service**: 10; **fee**: 50
- **term**: 2

<a id="territory"></a>

### territory

Since v10. Pack **power** (`packs/honours/v10.json`).

- **succession**: election
- **word**: the territorial election
- **vote**: standing 2, rank 1
- **serves**: finish-need 1, bounty 2, cure-sick 1, fight-war 1, beat-raiders 0.5, mend 0.5, clear-debt 0.5, build 0.3, work 0.1
- **grant**: {ruler} pins a tin star on your coat. "You're {title} now. Act like it."
- **ranks**
  - **title**: deputy; **standing**: 1; **service**: 1; **fee**: 0
  - **title**: posse captain; **standing**: 3; **service**: 3; **fee**: 10
  - **title**: judge; **standing**: 5; **service**: 6; **fee**: 25
  - **title**: territorial delegate; **standing**: 7; **service**: 10; **fee**: 50
- **term**: 2

<a id="theocracy"></a>

### theocracy

Since v10. Pack **power** (`packs/honours/v10.json`).

- **succession**: election
- **word**: the conclave
- **vote**: standing 1, rank 3
- **serves**: finish-need 1, bounty 1, cure-sick 2, fight-war 1, beat-raiders 0.5, mend 0.5, clear-debt 0.5, build 0.3, work 0.1, pray 0.2
- **grant**: {ruler} anoints your brow with oil. "Serve well, {title} of {realm}."
- **ranks**
  - **title**: acolyte; **standing**: 1; **service**: 1; **fee**: 0
  - **title**: deacon; **standing**: 3; **service**: 3; **fee**: 10
  - **title**: canon; **standing**: 5; **service**: 6; **fee**: 25
  - **title**: cardinal; **standing**: 7; **service**: 10; **fee**: 50
- **term**: 4

<a id="viceroyalty"></a>

### viceroyalty

Since v10. Pack **power** (`packs/honours/v10.json`).

- **succession**: heredity
- **word**: the orbital palace
- **vote**: standing 1, rank 2
- **serves**: finish-need 1, bounty 1, cure-sick 1, fight-war 1, beat-raiders 0.5, mend 0.5, clear-debt 0.5, build 0.3, work 0.1
- **grant**: {ruler} touches a holo-seal to your wrist. "By the Throne, {title}."
- **ranks**
  - **title**: attaché; **standing**: 1; **service**: 1; **fee**: 0
  - **title**: baronet of the Rim; **standing**: 3; **service**: 3; **fee**: 10
  - **title**: count palatine; **standing**: 5; **service**: 6; **fee**: 25
  - **title**: imperial legate; **standing**: 7; **service**: 10; **fee**: 50
- **consort**: viceregal consort

<a id="warlord"></a>

### warlord

Since v10. Pack **power** (`packs/honours/v10.json`).

- **succession**: acclaim
- **word**: the gathering of the gangs
- **vote**: standing 1, rank 2
- **serves**: finish-need 1, bounty 1, cure-sick 1, fight-war 2, beat-raiders 1, mend 0.5, clear-debt 0.5, build 0.3, work 0.1
- **grant**: {ruler} slaps a painted badge on your chest. "You ride as {title} now."
- **ranks**
  - **title**: road rider; **standing**: 1; **service**: 1; **fee**: 0
  - **title**: gang boss; **standing**: 3; **service**: 3; **fee**: 10
  - **title**: war captain; **standing**: 5; **service**: 6; **fee**: 25
  - **title**: warlord's lieutenant; **standing**: 7; **service**: 10; **fee**: 50
- **term**: 3
