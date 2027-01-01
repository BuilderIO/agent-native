# Google Calendar and hosted Agent-Native Calendar, December 31, 2026

We make Agent-Native Calendar. Both apps ran in Chrome 159.0.8154.113 on one MacBook (Apple M2 Pro, 16 GB, macOS 26.5.2) in the same 1280 x 900 window and test account, from 15:25 to 16:30 PT. Agent-Native Calendar (app content `content-cab228cd3005dcf5e0a8a9b9932cfb8c`, unchanged before and after every job) read the connected Google calendar: 5,000 synthetic events in the timed months and 420 more in December 2026. The connection measured 317 Mbps up and 438 Mbps down after the run; it was not measured during it. Five rounds; Google went first in rounds 1, 3 and 5. Open: Return on a pasted address in a new tab until May 2027 showed. Month moves, June through October, ran from each click release. Five searches used the same words every round (checkpoint 300, checkpoint 800, Product demo 1017, Sprint planning 1233, Budget review 1196), so caching is possible. Google's search clock started at Return, typed at 250 ms a key with a 1.5 s pause; Agent-Native's started at the last key because it shows results while typing.

**An exception was added after results were seen.** The frozen rule did not exclude highlight animations on content already shown. We applied that exclusion after seeing both apps' results, to match the Thunderbird test. It changes only Google's search waits (25 of them). Without it, Google's median search total is 4284.3 ms instead of 1567.5 ms, and both apps score 100.

Times in milliseconds; each search or month total is the sum of five waits.

| Job                            | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 |
| ------------------------------ | ------: | ------: | ------: | ------: | ------: |
| Google: open                   |  1074.8 |  1096.7 |   136.9 |  1190.6 |  1089.4 |
| Agent-Native: open             |  1626.8 |   949.2 |  1139.1 |    1057 |  1093.1 |
| Google: five month moves       |  1749.4 |    1878 |  1752.1 |  1843.4 |  1843.2 |
| Agent-Native: five month moves |    3219 |  1914.3 |  2462.4 |  1984.7 |  2314.9 |
| Google: five searches          |  1691.2 |    1395 |  1957.9 |  1567.5 |  1093.3 |
| Google: five searches, strict  |  4419.5 |  4118.1 |  4623.8 |  4284.3 |  3799.4 |
| Agent-Native: five searches    |  4679.9 |  4656.2 |  4685.6 |  4651.8 |  4628.4 |

With the exception: Google 100 (A), Agent-Native 76.29 (B; 75.23 to 76.99 with any one round left out). Strict: Google 100 (A), Agent-Native 100 (A; 98.71 to 100). The score allows 100 ms per action beyond the faster median and takes the geometric mean of the three jobs.

All 30 jobs worked on the first try. A wait ends at the first frame from which the timed area stays equal to its last frame (a pixel differs when a channel differs by more than 22; frames are equal if the differing pixels are at most the larger of 2 and area/5000). A pixel-comparison script written by the AI agent that ran the test scored the recordings. A second AI reader (gpt-6.3-astra), blind to scores and labels, worked from masked recordings with start times given. Its strict reading matched on 110 of 110 waits. Its first reading matched on 85, and all 25 differences were the Google search highlight. The apps are recognisable by look. The 136.9 ms Google opening was a Chrome preload; it does not change the median.

## Earlier test: Google Calendar and local Agent-Native Calendar, December 27, 2026

Replaced by the hosted test above and kept for the record.

Both apps ran on one Mac with the network on. Google Calendar was hosted and Agent-Native Calendar ran locally. We alternated which went first. Each calendar already held the same 5,000 synthetic events. Two single-file Google imports added no events. A file with 1,000 worked. We populated Google Calendar with 20 files of 250 events. Imports were outside the clock.

| Job in milliseconds                    | Google Calendar  | Agent-Native Calendar |
| -------------------------------------- | ---------------- | --------------------- |
| Fresh page to full month drawn         | 1562, 1444, 1488 | 1021, 987, 1017       |
| Five month moves, June through October | 2676, 2694, 2742 | 1093, 1114, 1092      |
| Five single-event searches             | 8282, 7744, 7739 | 2465, 2478, 2420      |

Each series adds the waits and excludes the gaps. We allowed 100 ms for opening and 500 ms for each five-action total. Google Calendar scored 55.39 (C) and Agent-Native Calendar scored 100 (A).
