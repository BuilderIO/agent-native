# Opening the same Gmail inbox in two browser apps

## December 27 retest after the inbox fix

After we fixed Agent-Native Mail and retested it on December 27, the first ten inbox rows appeared in 1.52 seconds, down from 17.92 seconds. Gmail took 1.04 seconds. Mail opened the 44-message conversation in 2.00 seconds and Gmail in 2.15.

On December 27, 2026, we used the same signed-in test mailbox in both hosted apps on an M4 Mac in Chrome 159. We clicked a link in a fresh tab and waited for ten readable inbox rows, an unobscured subject search result or the latest message in a 44-message conversation. Each result had to stay visible for two frames. We counted selecting a matching suggestion in Mail and expanding trimmed content in Gmail when needed. We alternated which app went first. At least one app varied by more than 15% on each job, so we added two rounds and used the middle of all five.

Times include the network and servers. The browser may have reused cached data. Gmail search ranged from 2.33 to 5.97 seconds and Mail’s inbox from 1.46 to 2.30 seconds. Twice, a shortcut in Mail failed to show the message within 24 seconds. For all five timed runs we used the link Mail created when we opened the conversation. Mail scored 90.84 (A). Leaving out one round at a time gave 86.99 to 90.77, with a B in four of the five cases.

Download and upload speeds were 841 and 691 Mbps before the test and 822 and 742 Mbps afterwards. The failed shortcut attempts preceded the five timed conversation runs. All values below are milliseconds. Only this retest counts toward the grades.

| App               | Job               | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 |
| ----------------- | ----------------- | ------: | ------: | ------: | ------: | ------: |
| Gmail             | Inbox             |    1254 |    1041 |    1025 |    1060 |    1027 |
| Gmail             | Subject search    |    3782 |    5968 |    4851 |    4529 |    2333 |
| Gmail             | 44-message thread |    2316 |    2150 |    2072 |    2074 |    2924 |
| Agent-Native Mail | Inbox             |    2299 |    1455 |    1511 |    1663 |    1522 |
| Agent-Native Mail | Subject search    |    4712 |    4410 |    4686 |    4470 |    4599 |
| Agent-Native Mail | 44-message thread |    1972 |    2002 |    2306 |    1922 |    2235 |

## Earlier test before the fix (excluded from grades)

Median of three rounds per job · Mac · December 27, 2026

On December 27, 2026, we opened the same signed-in test mailbox with about 200 conversations on an M4 Mac in Chrome 159. Each job began with a click in a fresh tab. We waited for ten readable inbox rows, a matching thread visible after a subject search, or the latest message in a 44-message thread. Agent-Native Mail search times include selecting a matching suggestion to close the overlay when it appeared and waiting for an unobscured result. Gmail times include expanding the message when needed. Each result had to stay visible for two frames. We alternated which app went first and took the middle time of three rounds.

Both apps used the network. Times include the servers and may reflect cached results. The connection measured 782 Mbps down and 798 Mbps up. Search times varied by 32.4% in Gmail and 19.5% in Mail. In an earlier set a search menu hid the result in Mail. One attempt took 36.746 seconds and another timed out. We repeated the entire search test, selecting the matching suggestion to see the thread.

Times in milliseconds, in round order. Each job uses the median of all three runs. We give each app a tenth of a second beyond the fastest median before deducting points.

| App               | Task                     | Round 1 | Round 2 | Round 3 |
| ----------------- | ------------------------ | ------: | ------: | ------: |
| Gmail             | Open the inbox           |    1143 |    1083 |    1064 |
| Gmail             | Search by subject        |    3319 |    2718 |    2438 |
| Gmail             | Open a 44-message thread |    2428 |    2355 |    2422 |
| Agent-Native Mail | Open the inbox           |   18399 |   17913 |   17922 |
| Agent-Native Mail | Search by subject        |    1985 |    2206 |    1818 |
| Agent-Native Mail | Open a 44-message thread |    2034 |    1978 |    2096 |

## Why Mail’s times differ on our Gmail and Superhuman pages

Agent-Native Mail got an A against Gmail and a C against Superhuman. Each grade compares only the two apps in that test, so the letters can’t be ranked against each other.

|                     | Gmail test                                                           | Superhuman test                                  |
| ------------------- | -------------------------------------------------------------------- | ------------------------------------------------ |
| Date and Mac        | December 27, 2026, M4                                                | December 30, 2026, M2 Pro                        |
| Search clock starts | Click on a link in a new tab                                         | Return, with the app already open                |
| Search clock stops  | The matching result is visible, after picking a suggestion if needed | The result is finished, preview changes included |
| Searches per round  | One                                                                  | Seven, added up                                  |
| Mail’s median       | 4.60 s for one, including loading the app                            | 0.81 s for all seven                             |
| Inbox clock starts  | Click on a link in a new tab                                         | Click on a link in a new tab                     |
| Inbox clock stops   | Ten readable rows for two frames                                     | Every visible mail row is complete               |
| Mail’s inbox median | 1.52 s                                                               | 1.87 s                                           |

The two searches are different jobs. The inbox jobs are close, but we ran them on different days and Macs, and waited for different things to appear.
