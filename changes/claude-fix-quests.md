No issues closed (a first step toward #221).

- A captive held at a lair is a situation, drawn on the job's own stream: a scene, and more than one way in. Cut them loose quietly (`free <who>`; you may be seen, and then the captors in the room turn on you), fight the captors, or, with captors who bargain, buy them back (`ransom <who>`, paid to `sink:ransom`). Each way is told differently in the news (deed forms `rescue-quiet`, `rescue-ransom`, and a `pay-ransom` deed of its own), and the one who asked says and feels it differently.
- People are taken only by those who take people: from version 47 a rescue's captors are never wild beasts or insects.

No issues closed (a first step toward #223).

- A recurring cast: in each region a few people (drawn from its own people) want things far more often than the rest, are pointed to first when someone asks about work, and are tied to each other in pairs (one owes another, two want the same post, one has what another wants). Talking with one of them says one of their ties a day.

Closes #214.

- A job the walk has just given up on is left (said once, by the walk), not stepped toward a room at a time until it runs out, even when it is about to run out; a journey that just stopped short offers the step on, not the same journey again.

Closes #210.

- A trouble below set aside for going round stays set aside from the surface too, though something else is set aside after it (a creature left be, another job): each place set aside is kept on its own a while.

Closes #218.

- Below ground, turned back by something ahead that would likely kill you, the way up says so, not that there is nothing new down here.

Closes #215.

- A bounty earned and not yet collected is gone for before another job's way is offered (a job about to run out, or only left to be told, still comes first).

Closes #183.

- At the house of a watch not yet kept, the watch (`wait`) is offered, not the way to another job.

No issues closed (more of #221).

- A side prize at a captors' camp: captors who keep records have a ledger naming who buys from them, which `rifle camp` takes first (they may see you). Brought home with the captive, it pays a little more and the news says the captors' trade was exposed.

Closes #245.

- The stage 7 gate walks its two players together and sends again a step one of them was answered without taking, so a race between their steps no longer leaves them a room apart (a test fix only).

No issues closed (Joseph asked for the Linux tests to be split).

- CI runs the Linux tests in six parts side by side, with the server and load test in a seventh job, and one check, "Test on ubuntu-latest", that passes only when all of them do. Each test file runs in one part, and the snapshot and simulated-play checks are dealt across all six; a run with no part set still runs everything. Windows still runs everything in one job after a merge to main.
