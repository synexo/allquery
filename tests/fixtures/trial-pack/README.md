# Trial pack: starfall

A small stand-in for "add psionics", used by `tests/trial-pack.test.ts` to
prove stage 1's gate: a pack lands in a running world without changing a
single snapshot. Every file says `since: 2` and `requires: ["core"]`.

- `tags/` two new concepts
- `kinds/` a new thing that appears on its own in regions generated at v2
- `latent/` a dormant property on actors, woken by the event
- `events/` the starfall, which drops shards into visited places
- `setpieces/` a rare crater room
- `grammar/` a new verb, GAZE, handled by `system.ts`
