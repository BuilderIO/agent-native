# Google Calendar and Thunderbird on December 31, 2026

We compared Google Calendar in Chrome 159 online with Thunderbird 162 using a local calendar, on one M2 Pro Mac with 16 GB and macOS 26.5.2. Google’s times include network waits. These are calendar tasks only. This test replaces the one of December 27.

## Counted rounds in milliseconds

| App             | Job                |      R1 |      R2 |      R3 |      R4 |      R5 |  Median |
| --------------- | ------------------ | ------: | ------: | ------: | ------: | ------: | ------: |
| Google Calendar | Launch to December | 1705.77 | 7326.62 | 1888.08 | 2629.59 | 1879.28 | 1888.08 |
| Thunderbird     | Launch to December | 2333.93 | 2379.15 | 2956.81 | 2368.93 | 2713.01 | 2379.15 |
| Google Calendar | Five month moves   | 1863.84 | 2229.08 | 2583.01 | 2165.01 | 2493.47 | 2229.08 |
| Thunderbird     | Five month moves   |  718.91 |  770.04 |  759.37 |  774.22 |  807.63 |  770.04 |
| Google Calendar | Five searches      | 1351.85 | 1389.17 | 1374.47 | 1270.43 | 1314.68 | 1351.85 |
| Thunderbird     | Five searches      |  159.49 |  144.91 |  141.82 |  166.45 |  158.93 |  158.93 |

The site scorer counts one action for launch, five for moving through months and five for searching. Google Calendar scored 65.24 (C) and Thunderbird scored 94.19 (A).

## What we timed

Both calendars held the same 5,420 made-up events, 420 of them in December 2026. We ran five rounds of each job. In each round we added the waits for five month moves and, separately, five searches for known events. We left out the gaps between actions. Each wait ended at the first frame showing the complete result. A second reader, who hadn’t seen the figures, matched all 110 waits.

Each launch was timed until the complete December month and its events showed. Moving to January worked after all ten launches, checked outside the clock. One Google launch took 7.33 seconds, and it is included. Recordings that cut off during a launch were not counted, and replacements were recorded.

A month move was timed from the recorded release of the click. Google’s search clock started at Enter. Thunderbird filters as you type, so its clock started at the key that brought up the complete result. Four of its five searches showed it before the last character, with one, two, one, zero and one characters left.

## Which recordings counted

Launch times come from recordings 51–55. Month and search times come from recordings 5, 23, 24, 32 and 35, listed in that order in the table.

- Month and search recordings 1–4, 11–14, 21, 22 and 25 were set aside because of other traffic on the Mac’s shared internet connection. The totals of recording 21 had been seen before the traffic report arrived.
- Recordings 32 and 35 counted despite other traffic because they were already the replacements for 22 and 25. That was a decision made during testing, not a rule set beforehand.
- Counted recordings 32, 35 and 51–53, and Thunderbird’s launch in 54, also had other traffic. Recordings 23 and 24 have no traffic reading. We didn’t find that the traffic changed the results.
- Launch recordings 1–5 and 41–45 were cut off. The January check was made only in recordings 51–55.
- Attempts made while the Mac was too busy were repeated.

Leaving out any one round, Google Calendar scored from 63.91 to 65.59 and Thunderbird from 92.02 to 99.79. The letters stayed C and A.

With the first five month and search recordings, 1–5, in place of the counted ones, and the same launches, Google Calendar scored 66.00 and Thunderbird 94.19. The letters are the same.
