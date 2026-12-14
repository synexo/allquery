# Sim scenarios

Scripted play that every change must keep passing. One JSON file per scenario:

```json
{ "name": "...", "seed": "...", "steps": [ { "send": "take note", "expect": ["You take"], "expectNot": ["undefined"] } ] }
```

Each step sends one line and checks the text that comes back contains every
`expect` string and none of the `expectNot` strings. Every turn also passes the
general checks in `tools/sim.ts` (no empty or broken text, coordinates in
bounds), and the world's log must pass the conservation check at the end.

Run them with `npm run sim` or `npm test`. Add a scenario whenever you add a
verb, a system or fix a bug, so it never comes back.
