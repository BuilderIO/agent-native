# Superhuman and Agent-Native Mail

On December 30, 2026 we opened the same mailbox in Chrome on one M2 Pro Mac. Superhuman ran through its official extension. Agent-Native Mail ran on the hosted site. We ran five rounds and alternated which app went first. Times were read from frame-by-frame screen recordings.

| Job                    | Superhuman, milliseconds in round order | Agent-Native Mail, milliseconds in round order |
| ---------------------- | --------------------------------------- | ---------------------------------------------- |
| Open inbox             | 617, 608, 613, void, 624                | 2015, 1712, 2763, 1871, 1668                   |
| Open message           | 741, 730, 734, 729, 743                 | 1944, 2632, 2900, 2221, 2032                   |
| Seven subject searches | 2215, 1945, 1889, 1703, 1798            | 823, 809, 821, 780, 758                        |

We opened links in new signed-in tabs and waited until every visible mail row, or the subject and conversation, was complete. For seven subject searches we added up the waits from pressing Return to the finished result, including Superhuman’s loading spinner and any late change to Mail’s preview. Typing and pauses are left out. The scoring allowance was 100 ms for each opening job and 700 ms for the seven searches.

Superhuman’s inbox time in round four is void because a new draft arrived during it. The other rounds, and Mail’s round four, count.

Server and network waits count. The browser could reuse cached data.

Median times were 615 and 1871 ms for the inbox, 734 and 2221 ms for a message and 1889 and 809 ms for the searches, Superhuman first. Superhuman scored 92.79 (A) and Mail 52.35 (C). Omitting each round in turn gave 92.45 to 93.37 and 50.11 to 53.98 respectively. The Gmail comparison and Mail review use their separate Gmail test.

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
