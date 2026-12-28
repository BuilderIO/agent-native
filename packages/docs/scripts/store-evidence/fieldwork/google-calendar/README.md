# Google Calendar and local Agent-Native Calendar, December 27, 2026

Both apps ran on one Mac with the network on. Google Calendar was hosted and Agent-Native Calendar ran locally. We alternated which went first. Each calendar already held the same 5,000 synthetic events. Two single-file Google imports added no events. A file with 1,000 worked. We populated Google Calendar with 20 files of 250 events. Imports were outside the clock.

| Job in milliseconds                    | Google Calendar  | Agent-Native Calendar |
| -------------------------------------- | ---------------- | --------------------- |
| Fresh page to full month drawn         | 1562, 1444, 1488 | 1021, 987, 1017       |
| Five month moves, June through October | 2676, 2694, 2742 | 1093, 1114, 1092      |
| Five single-event searches             | 8282, 7744, 7739 | 2465, 2478, 2420      |

Each series adds the waits and excludes the gaps. We allowed 100 ms for opening and 500 ms for each five-action total. Google Calendar scored 55.39 (C) and Agent-Native Calendar scored 100 (A).
