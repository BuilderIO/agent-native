# Todoist and Vikunja over the internet, December 27, 2026

We used Chrome 159 on a Mac. Todoist ran on its own servers. We connected to Vikunja 2.9.1 on a dedicated M4 Mac mini over a private SSH tunnel. Vikunja used SQLite and showed 300 tasks per page instead of 50. Both times include the connection. Across 25 warm requests per service, the median time to the first byte was 190 ms for Todoist and 211 ms for Vikunja, including server processing. A different connection or server location could change the result.

We imported identical CSV files in each pair into fresh projects, opened a saved project link and scrolled to task 300, then marked 250 tasks complete together. We timed the first frame showing the finished result and excluded the half-second check that it stayed visible. After reloading we verified all 300 titles and dates, 250 completed tasks and 50 open ones.

## Time in milliseconds

Todoist went first in odd rounds. We added rounds four and five because the range exceeded 15% of the median. We left at least 15 minutes between Todoist rounds after an earlier rate limit. We excluded a partial attempt under competing processor load (Todoist 9818.3, 1619.4 and 1466 ms, Vikunja unmeasured). In round five we hid an unrelated animated window. The test windows, viewport and cache policy stayed the same.

| App and task            |      1 |      2 |      3 |      4 |      5 | Median |
| ----------------------- | -----: | -----: | -----: | -----: | -----: | -----: |
| Todoist import          | 8226.3 | 8143.9 | 8280.4 |   9215 |  11896 | 8280.4 |
| Vikunja import          | 1061.1 |  895.5 |  923.2 |    970 |  987.8 |    970 |
| Todoist open and scroll | 1349.9 |   1474 |   1446 | 1429.4 | 1352.3 | 1429.4 |
| Vikunja open and scroll | 3142.3 | 3087.8 | 3051.1 | 3016.7 |   3283 | 3087.8 |
| Todoist complete        | 1410.4 | 1303.3 | 1590.9 | 1346.6 | 1370.8 | 1370.8 |
| Vikunja complete        | 1776.5 | 1785.3 | 1759.9 | 1525.2 | 1768.3 | 1768.3 |

All five rounds give Todoist 50.56 (C) and Vikunja 74.41 (C). The first three alone gave 49.92 (D) and 75.23 (B). Leaving out rounds 1 through 5 in turn gives Todoist 49.28, 49.78, 49.83, 50.38 and 50.24. Vikunja scores 74.54, 74.10, 73.30, 73.97 and 74.82.

## Separate local check, ungraded

With Vikunja on the browser’s Mac, three imports took 3047.1, 3047.9 and 3054.8 ms. Opening and scrolling took 665, 635 and 634.7 ms. Completing 250 tasks took 1169.8, 1208.1 and 1179.6 ms. Vikunja checks immediately whether an import is done and then every three seconds. The first local check appears to have come too early, leaving the browser waiting for the next check. The first remote check already found the import complete.
