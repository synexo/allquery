Closes #222.

- **Costly last choices for lineage, skill and wealth** (`COSTLY_V` in systems/destiny.ts), each a world action anyone may
  take, offered (kept) only when its destiny's last step is the one left: `apprentice <child>` at home sends a child away
  to learn a trade for `FOSTER_COIN`, and they come home grown (`early` on the child, read by the household tick);
  `study under the master` with a teacher of the trade, once per skill, for `MASTERCLASS_COIN`, gives a level; `venture`
  with a trader at work puts `VENTURE_COIN` into a caravan that comes back `VENTURE_DAYS` later as `VENTURE_BACK` or is
  lost (a draw on the `venture` stream; `faucet:venture` is paid once by key). With power's pledge, artistry's material
  and renown's alms, every destiny now has one. In the playtest, lineage reached its heir on turn 1267 this way.
