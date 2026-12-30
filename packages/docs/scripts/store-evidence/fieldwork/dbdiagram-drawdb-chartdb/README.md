# dbdiagram.io, drawDB and ChartDB: speed with 1,600 tables

December 27, 2026 · We gave all three the same made-up PostgreSQL file with 1,600 tables and 1,599 links and timed four jobs on one Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.7.4) in Chrome 159 without a visible window. We used the dbdiagram.io website without signing in. drawDB 1.9.0 and ChartDB 1.21.0 were built from their public source code and ran on the Mac itself. Get installs a slightly different version of drawDB.

## Middle times, in seconds

| Job                                               | dbdiagram.io | drawDB | ChartDB |
| ------------------------------------------------- | -----------: | -----: | ------: |
| Turn an SQL file with 1,600 tables into a diagram |          5.0 |   18.5 |     7.1 |
| Rename a column                                   |          4.3 |   12.5 |     3.2 |
| Delete a table                                    |          8.8 |   12.6 |     3.2 |
| Arrange all tables automatically                  |          0.9 |   14.6 |    33.0 |

[All 52 times](runs.csv)

## Scores

For each job we divide an app's middle time by the fastest middle time plus a tenth of a second, and use 1 if the result is lower. The score is 100 divided by the geometric mean of the four results.

dbdiagram.io C (73.0), ChartDB D (38.3), drawDB D (18.9).

dbdiagram.io is just under the 75 points needed for a B. It stays a C without any one of the rounds (72.8 to 73.4).

## How we timed it

- Each time runs from just before the first click or key press until the page is ready to use again: the diagram shows the finished picture, the app's own status agrees, the page reacts, and no freeze of more than one second starts within the next two seconds. If one starts, its end counts.
- Loading the apps isn't timed. Every round used a new browser profile, and a different app went first in rounds 1 to 3.
- One practice round, then three rounds. One job in dbdiagram.io varied by 30%, so we added rounds 4 and 5. In round 5 our recording didn't start in drawDB and ChartDB, twice each, before any clock ran. So dbdiagram.io has five times per job, the other two have four.
- A few seconds after each job we scrolled the diagram to check that the page works. We looked at the finished picture of all 52 runs.
- Other programs used at most 5% of the Mac's processor.

## Correction, Dec 30, 2026

We now use one end rule for every speed test: the clock stops when the result is complete and readable on screen, and a highlight fading on content that’s already there doesn’t count. ChartDB’s rename clock had waited for such a fade. Its four rename times were 3423.1, 3447.4, 3433 and 3398.9 ms and are now 3170, 3188, 3170 and 3132 ms. A second reader recomputed them without seeing our results and got these times when the dashed relationship lines turning solid are treated as part of the fade. Scores before: dbdiagram.io 74.4, drawDB 19.3, ChartDB 38.3. No letter changed. In runs.csv the column ms_before_picture_rule_change holds the old ChartDB rename times.

## Rule changed after round 3

ChartDB first got about 62 seconds for arranging in rounds 1 to 3. Its diagram was finished and usable after about 33 seconds, but 18 pixels kept changing by an amount nobody can see. Now two pictures count as the same if no color value differs by more than 6 out of 255. We applied this to the saved pictures of all apps, jobs and rounds. It changed only those three times by more than a millisecond. ChartDB gets a D either way (32.7 before, 38.3 now).

## Limits

- drawDB shows the finished diagram sooner, after about 4.9 seconds for the import, 0.1 for renaming, 0.3 for deleting and 2.3 for arranging. Then its page freezes. Our times include that wait.
- When we scrolled ChartDB's diagram after arranging, it froze once more for about 1.7 seconds. That isn't in its time.
- In dbdiagram.io you rename and delete in the text. We deleted the table and its two links with one Replace All. The other two have a delete button and remove the links themselves. Without the delete job, dbdiagram.io would get an A.
- Each app arranged the tables from its own starting layout. In dbdiagram.io we chose Left-right, which the app recommends for long chains of links like ours.
- We didn't time saving and reopening a diagram, because dbdiagram.io needs an account for that. For drawDB and ChartDB, see our [test of December 26](../drawdb-chartdb/README.md), where drawDB was ready sooner after reopening.
- Smaller diagrams may behave differently.
