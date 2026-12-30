# Two local calendars on one Mac, December 27, 2026

We used the same 5,000 made-up events in both apps. We selected the files before starting the clock. Agent-Native Calendar accepts 250 events per file, so we dropped 20 files together. Thunderbird imported a single file. We checked that event IDs, start times and titles matched. We timed the import through the first readable confirmation. Two interrupted attempts at Thunderbird’s third import were excluded. We reset before the successful attempt.

One month switch and one search each took under a second in both apps. We timed five of each, adding the waits from input to the first complete, readable result and excluding gaps. Frames were about 16 ms apart in Agent-Native Calendar and about 200–470 ms apart in Thunderbird. The difference in capture frequency limits precision. Agent-Native Calendar went first in rounds one and three. Neither hosted calendar services nor email were part of this test.

| Job (ms)           | Agent-Native Calendar | Thunderbird            |
| ------------------ | --------------------- | ---------------------- |
| Import             | 1306, 1197, 1174      | 171192, 171904, 172047 |
| Five searches      | 2768, 2478, 2548      | 2356, 2283, 2252       |

We allow 100 ms for the import and 500 ms each for the five moves and five searches. The scores are Agent-Native Calendar 100 (A) and Thunderbird calendar 19.46 (D). The original calculation allowed only 100 ms for each group of five.

## Correction, December 30, 2026

Thunderbird was quicker at switching to month view. We rechecked the frames without counting the scrollbars that were still fading after the new month was on screen, and Thunderbird was quicker in all three rounds, even with our script’s wait left out of Agent-Native Calendar’s times. Thunderbird takes one click to switch and Agent-Native Calendar takes two. We removed the recorded month times from the table: Thunderbird’s counted the scrollbar fade and Agent-Native Calendar’s included our script’s wait.

We removed the statement that Thunderbird was slightly quicker at finding events. Our captures can’t separate the two apps on search. Import and search times are unchanged, and no grade used this test’s month times.
