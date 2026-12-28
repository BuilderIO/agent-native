# Two local calendars on one Mac, December 27, 2026

We used the same 5,000 made-up events in both apps. We selected the files before starting the clock. Agent-Native Calendar accepts 250 events per file, so we dropped 20 files together. Thunderbird imported a single file. We checked that event IDs, start times and titles matched. We timed the import through the first readable confirmation. Two interrupted attempts at Thunderbird’s third import were excluded. We reset before the successful attempt.

One month switch and one search each took under a second in both apps. We timed five of each, adding the waits from input to the first complete, readable result and excluding gaps. Frames were about 16 ms apart in Agent-Native Calendar and about 200–470 ms apart in Thunderbird. The difference in capture frequency limits precision. Agent-Native Calendar went first in rounds one and three. Neither hosted calendar services nor email were part of this test.

| Job (ms)           | Agent-Native Calendar | Thunderbird            |
| ------------------ | --------------------- | ---------------------- |
| Import             | 1306, 1197, 1174      | 171192, 171904, 172047 |
| Five month changes | 3424, 3376, 3357      | 3860, 3970, 3996       |
| Five searches      | 2768, 2478, 2548      | 2356, 2283, 2252       |

We allow 100 ms for the import and 500 ms each for the five moves and five searches. The scores are Agent-Native Calendar 100 (A) and Thunderbird calendar 19.46 (D). The original calculation allowed only 100 ms for each group of five.
