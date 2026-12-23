Closes #137, closes #248.

- The stage 7 gate compares two players' looks only when both were taken at the same hour and part of the day; a pair
  that straddles dusk is taken again (the server's clock is real, so the phase could change between two looks).
- The load test waits up to three minutes for a call the server keeps slowing down, instead of a hundred tries: new
  accounts share one anonymous rate limit, and one player could lose a hundred tries in a row.
