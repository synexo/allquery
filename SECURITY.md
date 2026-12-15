# Security

## What is public and what is secret

**Public: computed from the seed.** Anyone with the seed can compute terrain, regions, rooms, things, people,
landmarks and anything else drawn from `engine/streams.ts`. Treat all of it as known to players. Sharing a seed
is how worlds are shared.

**Secret: computed from the server key.** Facts that would spoil play if computed in advance: hidden caches
today; later treasure, traps, true names, hidden allegiances, the answers to mysteries. They come from
`engine/secrets.ts` (HMAC-SHA-256 of the seed, system, entity and purpose, keyed by the server's secret key).
Without the key they cannot be computed. Two servers hosting one seed have different secrets.

Every new system must say which of its facts are secret (CLAUDE.md, rule two). Tags marked `secret: true`
must never be drawn from a public stream. `tests/secrets.test.ts` shows the pattern for proving it.

What each system keeps secret:

| System | Secret | Public, and why |
|---|---|---|
| Search (stage 1) | hidden caches | everything else in a room |
| Survival, weather, seasons, hazards (stage 3) | nothing | players see the sky and feel the cold; knowing tomorrow's weather is a forecast, not a spoiler |
| Creatures and danger (stage 3) | nothing | lairs and danger are meant to be scouted and talked about |
| Combat, locks, flight (stage 3) | nothing yet | rolls come from the seed and the turn so a fight replays the same. Someone with the seed could foresee a roll; in a shared world the server referees every roll, and rolls should then also take the key (GAPS.md) |
| Shops, prices, trade, crafting (stage 3) | nothing | prices are posted; recipes are found by trying |
| Needs and quests (stage 3) | nothing | a need is meant to be heard about; where a lost animal strayed could become secret if guides spoil it |
| Strongboxes and lockers (stage 3) | nothing | their contents are ordinary finds; a lock is the obstacle, not the surprise |
| Actor tiers and gossip (stage 3, rebuilt after stage 5) | nothing | tiers follow public world events; gossip is the region's public news |
| Traps (stage 4) | where traps lie (`trap:<id>` drawn from the key) | sprung and disarmed traps are deltas; without the key (offline) there are no traps |
| A character's forgotten past (stage 4) | who they were before they woke (`past`) | learned facts are kept on the player as they are revealed by dreams, clues and `remember` |
| Realms, laws, cultures, history (stage 4) | nothing | the shape of the world is public knowledge, told by people, boards and `history` |
| News, rumours and standing (stage 4) | nothing | built from the player's own deeds, which other players will see happen |
| Travellers and merchants (stage 4) | nothing | journeys are a closed form of the seed and the clock, so anyone can arrive first and see the same; what a caravan carries is posted when you meet it |
| Disease and epidemics (stage 4) | nothing | outbreaks are news; who is ill is visible |
| Art and the intent model (stage 4) | nothing | they draw and read only what is already public in the scene |
| Powers, gods, portals, wishes (stage 5) | nothing | a portal's far end is a hash of its id so every player lands in the same place; the pantheon and wish costs are rules to be learned, not surprises |
| Named artifacts and their mysteries (stage 5) | where each artifact was lost, which is the mystery's answer (`artifact`, drawn from the key) | the three clues are told in towns and books; without the key (offline) the artifact can't be found by searching |
| Legends, art, feast days, titles, first finders (stage 5) | nothing | they are meant to be told and shared |
| Identity, tongues, companions, thrones (stage 5) | nothing | a disguise hides you from people in the world, not from the server; succession is public history |
| Alchemy, building, farming, transports, ecology (stage 5) | nothing | brews are found by trying; crops, rides and hunted-out prey follow posted rules |
| Looks, production, machines (stage 6) | nothing | a look is the player's own; what a town makes and a machine's power are plain to see |
| Banks, tolls, black markets (stage 6) | nothing yet | charters are posted law; a border search is drawn from the public seed, so someone with the seed could foresee one. Take the key once worlds are shared (GAPS.md) |
| Wars, battles, treaties (stage 6) | nothing | wars are public history; a battle's outcome turns on public fortune and players' help |
| Vessels and raiders (stage 6) | nothing yet | like combat rolls, a raid is drawn from the seed and the player's turn (GAPS.md) |
| Breeding, summons, constructs (stage 6) | nothing | natures are found by keeping the animal; bindings follow posted rules |
| Aging, generations, songs, prophecy (stage 6) | nothing | lives are public history; songs come from public deeds; a prophecy only tells what the public chronicle already holds, and keeps crowns vague because players can change them |
| Disasters (stage 5) | nothing yet | a disaster is drawn from the public seed, so someone with the seed could foresee next season's flood. That is a forecast rather than a spoiler today; in a shared world, draw the season's disaster from the key (GAPS.md) |
| Honours, trades, choosings, royal marriage (stage 11) | nothing yet | ranks and their needs are posted at court; a choosing is counted in public from the names that went forward. The sitting ruler's weight in a choosing and the heir's answer to a suit are drawn from the public seed, so someone with the seed could foresee them; take them from the key (GAPS.md) |
| Group fights (stage 12) | nothing | who struck a creature and who guards whom are plain to everyone in the fight |
| Armies (stage 13) | nothing | armies march in the open; where one is and how big is as public as the war it serves |
| Shared homes and freight (stage 14) | nothing | who holds a key is plain to anyone who visits; what a town makes, lacks and pays is posted for all |
| Wild food (stage 18) | nothing | what grows in a place is plain to anyone who looks; a day's gathering is drawn from the public seed, the player and the day, and gives only food worth little |
| Provisions (stage 20) | nothing | what a shop sells is plain to anyone who asks; the food and drink every shop keeps are named in a public pack |
| Adventurers and watch mode | nothing | a watcher sees exactly what an adventurer saw, as a player sharing their screen would: their own caches and any trap they met, nothing a player there couldn't see. The brain reads only its own turns |

## Who holds the key

- The server makes a 256-bit key once, in `<data>/secret.key` (mode 0600 on POSIX), or takes
  `ALLQUERY_SECRET_KEY` (64+ hex digits). Back it up with the saves: losing it changes every unrevealed secret.
- The key never goes to clients, never appears in saves, logs or deltas, and is never served over HTTP.
- Region shards (stage 8) run in worker threads inside the server process; the key and every character's key are
  passed to them in memory when they start and never written anywhere.
- In offline play (the web client running the engine itself) the browser makes its own local key. Offline
  secrets protect nothing from the person at the keyboard; that is accepted for single-player.

## How secrets are revealed

A secret becomes public only when play reveals it: SEARCH finds a cache, and the server records what was found
as an ordinary `spawn` delta with source `secret:cache`. From then on it is history like anything else.
The key itself is never revealed; rotating it changes only secrets nobody has found yet.

## Players and their data

- History stores player ids, never names; names are looked up when shown (`ident` deltas).
- **Erasure (stage 7)**: each character in a shared world has its own key (in its account file). Their name,
  carvings, place names and letters are sealed under it (`engine/seal.ts`, HMAC-SHA-256 as a stream), so
  deleting the character deletes the key and their words read as "[erased]" everywhere, history included,
  without rewriting the log. The operator can still hide or replace any player text (`moderate`).
- A session id or account token is a private bearer token; account files are named by a hash of the token and
  never hold it. The character id in history is a different, public id.
- **Recovery codes** bring an account back without the token: 25 characters of Crockford base 32 (125 random bits),
  shown to the player once. The account file keeps only a hash of the code. Using a code gives the account a new token
  and a new code, and both old ones stop working, so a code found later opens nothing; asking for a new code retires
  the old one. `/api/recover` is rate limited by address like other calls without a token; guessing 125 bits is
  hopeless at any rate.
- `GET /api/sync` publishes only public deltas: reports, aliases, letters and secret spawns stay on the server.
- **Per-player secret facts (stage 7)**: in a shared world a hidden cache is found once per player (its id ends in
  the finder's id), so one player finding it spoils nothing for another. Stage 7 systems add no other secret
  facts: parties, guilds, trades, petitions, duels and litter are public by nature.

## Phone apps and other origins

- The API answers other origins only for the phone app shells (`capacitor://localhost`, `ionic://localhost`,
  `https://localhost`, `http://localhost`) and those listed in `ALLQUERY_ORIGINS`. No cookies are used: an account
  token travels in the request body, so another site can't act for a player through their browser.
- New packs dropped into the packs folder load only if they add (engine/reload.ts); anyone who can write that
  folder can add content to the world, so keep it as private as the data folder.

## Abuse and safety

- Player text is checked (`engine/moderation.ts`): length limits, no links, no control characters, a word list
  in `packs/moderation/`. Players can REPORT anything; operators review reports.
- Rate limit: 10 commands burst, 4 a second per session (per account token in shared worlds). Busy regions also
  ask clients to wait (`wait`), and a batch of commands counts each one against the limit. Request bodies over 64 KB are refused.
- Kill switch: `ALLQUERY_DISABLE=verb,effect` switches a verb or event effect off without a deploy.
- Operator actions (`npm run operator`, and the live console at `/operator.html`) append to `<data>/audit.log` and
  never delete history: a revert or a moderation is itself a delta. Console operators are named in
  `<data>/operators.json` with only a hash of their token; the token is printed once (`add-operator`), goes only in
  an `Authorization` header (never a URL or a cookie), stays in the browser tab's session storage, and stops working
  the moment `remove-operator` runs. Console calls share the per-address rate limit; a change needs a reason.
- World folders: players type seeds, so a seed never names a path. A plain name is its own folder under
  `<data>/worlds`; anything with a separator, a leading or trailing dot, a reserved Windows name or a character a
  file name can't hold is kept under a hash of the seed (`worldDir`, server/worldstore.ts).

## Reporting a vulnerability

Open a private security advisory on the GitHub repository, or contact the owner directly. Please don't open a
public issue for anything that exposes secrets, saves or the key.

## The content wiki

The wiki (`wiki/`, `/wiki/` on the server and GitHub Pages) is public and made only from the packs, which are
public anyway. It never shows a fact drawn from the server's key: where caches, traps and artifacts lie, or a
character's past. Entries and tags marked `secret: true` are left out (`tests/wiki.test.ts` proves it), and so are
moderation word lists.
