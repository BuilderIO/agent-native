# Todoist and Vikunja over the internet, December 27, 2026

Vikunja imported 300 tasks in 3 seconds. Todoist took 8.5. Starting Chrome and opening the first task took 1.6 seconds in Todoist and 4.8 in Vikunja. Both completed 250 selected tasks in under two seconds.

We ran Chrome 159 on a Mac with an M5 Pro chip. Todoist ran on its own servers. We reached Vikunja 2.9.1 on a separate M4 Mac mini over a private internet connection. It used SQLite and displayed 300 tasks per page instead of 50. Connection time counts. Median time to the first byte of a small warm request, including server processing, was 196 ms for Todoist and 223 ms for Vikunja. Another connection or server could change the result.

## Five rounds per job

Vikunja went first in rounds 1, 3 and 5. Todoist went first in rounds 2 and 4.

- Import the same CSV with 300 fictional tasks and dates into fresh projects. Start when the selected file changes in Todoist or at the final Import tasks click in Vikunja. Include opening the Vikunja project. Stop with the dialog gone, the first row visible and the count at 300, or all 300 rows displayed if there is no count.
- Quit Chrome and clear its disk cache, keeping sign-in and site storage. Start at browser launch with the saved project URL. Click the first task as soon as the list loads and stop when its details appear. Todoist stores part of its app in the browser, so a first visit could take longer.
- Complete 250 selected tasks at once. Start at the final action and stop when the selection clears and 50 tasks remain, starting at 0251.

We used the first frame that stayed stable for half a second, excluding that half-second check. After each job we reloaded and checked every title, date and completion state. These five pairs replace an earlier set whose import and completion endpoints differed between apps. The December 26 local test with 3,000 tasks is separate.

Todoist’s import time includes reading the chosen CSV file. A separate check on December 30, not counted, put that read at 1.4 ms at most over 10 tries, on a blank page in headless Chrome on a Mac with an M4 Max chip, not the M5 Pro used here.

## Time in milliseconds

| App and job             |        1 |        2 |        3 |        4 |        5 |   Median |
| ----------------------- | -------: | -------: | -------: | -------: | -------: | -------: |
| Todoist import          |   6700.6 |   8983.3 |   7109.5 |  10424.4 |     8474 |     8474 |
| Vikunja import          |   2957.1 |   3480.4 |   5903.8 |   2970.9 |   3012.9 |   3012.9 |
| Todoist launch and open | 1721.766 | 2151.968 |  1553.08 | 1498.386 | 1433.643 |  1553.08 |
| Vikunja launch and open |  4868.21 | 5104.866 | 4842.302 | 4548.055 | 4814.267 | 4842.302 |
| Todoist complete        |   1697.3 |   1626.1 |   1995.5 |   1740.2 |   1764.6 |   1740.2 |
| Vikunja complete        |   1543.3 |   1574.8 |   1743.5 |     1618 |   1576.6 |   1576.6 |

All five rounds give Todoist 70.74 (C) and Vikunja 69.89 (C). Leaving out each round in turn gives Todoist 70.16 to 74.64 and Vikunja 69.57 to 71.00.

- The first three rounds gave Todoist 79.21 (B) and Vikunja 72.06 (C). We added two rounds because some times varied by more than 15%.
- The difference between the slowest and fastest times as a percentage of the median was 44%, 46% and 21% for Todoist and 98%, 11% and 13% for Vikunja, in job order.
- In Vikunja’s slowest import the project appeared after 3.9 seconds instead of about one. Vikunja checks immediately and then every three seconds. This import needed the second check and counts.
- Five attempts were excluded. Vikunja signed out twice before importing, once before the first counted round and once in round two. One attempt overlapped changes to wireless settings. In another, other programs used 31% of the processor before Vikunja and 5% to 12% before Todoist. In the last, the script could not click a partly hidden project link.
- We signed back into Vikunja before each round from round two onward and restarted its server with the same data before round five. These steps were untimed.
- In round three Todoist showed only 139 of 250 completed tasks on the first reload. The second showed all 250.
- Another automated job ran during round three. The round met the preset limits and counts. Other programs used 10% of the processor before Vikunja and 18% before Todoist. Total use including Chrome stayed at or below 34% during the timed jobs. Without that round Todoist scores 70.16 and Vikunja 70.69, both C.
