# Set pieces

Rare rooms that feel hand-made: a ring of mossy cairns, a drowned shrine, a
traveller's grave. Each entry names the biomes it fits, a small per-room chance
(at most 0.05), the line that describes it, fixed things (`fixtures`) and slots
filled from tags and context. The generator places them on their own stream
(`setpiece:<id>`), only in regions generated at or after the entry's `since`,
so adding one never changes a place anyone has seen.

Core has none yet; `tests/fixtures/trial-pack` shows one landing at version 2.
See recipes/add-setpiece.md.
