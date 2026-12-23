Closes #283

- A player who only taps no longer goes round three rooms for hundreds of turns. A route's next step into a room where
  something would surely kill you goes round it when it can (`DETOUR_V`, engine/route.ts). Twelve steps among three
  rooms or fewer, or a long back-and-forth with no new room, is a round: for a while no step between its rooms is
  offered, whoever offers it, and the stroll leaves it (`TIGHT_V`, engine/next.ts). middle44 now checks every seed on
  its own (version 48).
