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

## Who holds the key

- The server makes a 256-bit key once, in `<data>/secret.key` (mode 0600 on POSIX), or takes
  `ALLQUERY_SECRET_KEY` (64+ hex digits). Back it up with the saves: losing it changes every unrevealed secret.
- The key never goes to clients, never appears in saves, logs or deltas, and is never served over HTTP.
- In offline play (the web client running the engine itself) the browser makes its own local key. Offline
  secrets protect nothing from the person at the keyboard; that is accepted for single-player.

## How secrets are revealed

A secret becomes public only when play reveals it: SEARCH finds a cache, and the server records what was found
as an ordinary `spawn` delta with source `secret:cache`. From then on it is history like anything else.
The key itself is never revealed; rotating it changes only secrets nobody has found yet.

## Players and their data

- History stores player ids, never names; names are looked up when shown (`ident` deltas).
- **Erasure (designed, stage 7)**: each person gets their own key; their personal data (name, player text) is
  stored encrypted under it, so deleting the key erases them everywhere, history included, without rewriting
  the log. Until accounts exist, the operator can hide or replace any player text (`moderate`).
- A session id is a private token; the character id in history is a different, public id.

## Abuse and safety

- Player text is checked (`engine/moderation.ts`): length limits, no links, no control characters, a word list
  in `packs/moderation/`. Players can REPORT anything; operators review reports.
- Rate limit: 10 commands burst, 4 a second per session. Request bodies over 64 KB are refused.
- Kill switch: `ALLQUERY_DISABLE=verb,effect` switches a verb or event effect off without a deploy.
- Operator actions (`npm run operator`) append to `<data>/audit.log` and never delete history: a revert or a
  moderation is itself a delta.

## Reporting a vulnerability

Open a private security advisory on the GitHub repository, or contact the owner directly. Please don't open a
public issue for anything that exposes secrets, saves or the key.
