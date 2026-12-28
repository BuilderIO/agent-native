# Google Calendar and Thunderbird on December 27, 2026

We compared Google Calendar in Chrome 159 online with Thunderbird 162 using a local calendar on one M5 Mac. The times include network waits for Google. These are calendar tasks only.

## Counted rounds in milliseconds

| App             | Job                |     R1 |     R2 |     R3 |     R4 |     R5 | Median |
| --------------- | ------------------ | -----: | -----: | -----: | -----: | -----: | -----: |
| Google Calendar | Launch to December | 1184.3 | 1519.6 | 1705.7 | 1169.7 | 1354.4 | 1354.4 |
| Thunderbird     | Launch to December | 1369.6 | 1358.8 |   1352 | 1338.1 | 1293.5 |   1352 |
| Google Calendar | Five month changes |   1566 |   1569 |   1662 |        |        |   1569 |
| Thunderbird     | Five month changes |  621.2 |  653.8 |  632.5 |        |        |  632.5 |
| Google Calendar | Five searches      |   1638 |   1505 |   1281 |   1711 |   1522 |   1522 |
| Thunderbird     | Five searches      |  552.3 |  596.2 |  606.8 |  607.6 |  670.9 |  606.8 |

The site scorer counts one action for launch, five for changing months and five for searching. Google Calendar scored 80.67 (B) and Thunderbird scored 100 (A).

## What we timed

We started with 5,000 made-up events in 2027. We added the waits for five moves from June through October and, separately, five searches for distinct events. Each wait ended at the first frame showing the complete result. We excluded pauses between actions. Google Calendar showed results on the first try for 22 of 25 searches. We repeated one search in round two and two in round three after Return left the month grid on screen. The table includes the successful retries only. Thunderbird completed all 25 on the first try. Search times varied by more than 15%, so we added two rounds of searches.

We discarded an earlier opening test because loading a web page and switching views in a running app are different jobs. For the replacement we added the same 420 events across December 2026 to both calendars. We verified the imports before timing. We left out practice, including Thunderbird’s first launch after the import (4.45 seconds).

We alternated which app started first, beginning with Google. We quit both apps fully before each round. Each clock ran from launch until the first frame showing the complete December grid and its events. We checked that moving to January worked after each of the ten launches, outside the clock. The 2.4 ms difference between the medians is smaller than the 32.8 to 37.6 ms between the last incomplete and first complete frames. The launches were effectively tied. Google’s launch times varied by 39.6% of the median, compared with 5.6% for Thunderbird.
