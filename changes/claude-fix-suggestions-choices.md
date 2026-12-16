Closes #64, #67, #84.

- **One line in a danger** (`ONE_LINE_V`, `oneLine` in engine/next.ts): when something could kill the player, its offer
  is the only walk a turn offers (in a fight, the only tap); the other lines keep their words. In the round 18 playtests
  turns with two walks pulling different ways went from 146 to 2.
- **Every step says why** (`WHY_V`): a step offered names where it leads or why it is taken (a road, the way not walked
  longest, the stairs, the way up); bare "You could try: go east." lines went from 2,022 to 87.
- **Real choices** (`CHOICE_V`, `choices`): in a town the offer comes with up to two other kinds of next step ("Or you
  could: ..."): someone to talk to, work, a job, a lesson. Offers with a real choice went from 426 to 1,705. A journey
  given up as lost isn't offered again to break a round.
