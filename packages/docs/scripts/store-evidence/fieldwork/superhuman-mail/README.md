# Superhuman and Agent-Native Mail

On December 27, 2026 we used the same signed-in test mailbox in Chrome 159.0.8154.113 on one Apple M4 Mac. Superhuman ran through its official extension 3.1.61218.2006. Agent-Native Mail ran on the hosted site. We alternated which app went first by job and round. We sent and changed no messages.

| Job                    | Superhuman, milliseconds in round order | Agent-Native Mail, milliseconds in round order |
| ---------------------- | --------------------------------------- | ---------------------------------------------- |
| Open inbox             | 644.7, 647.7, 647, 647.6, 647.5         | 2163.2, 2480.2, 2714.3, 2547, 2530.7           |
| Open message           | 731.1, 714, 697.6                       | 1864.5, 1863.9, 1797.6                         |
| Seven subject searches | 2093.8, 2143.2, 2192.9                  | 644.2, 648.5, 638.9                            |

We opened saved links in fresh tabs and stopped at the first Chrome frame showing ten readable subjects and previews or the chosen message’s subject and first line. For each of seven distinct searches we timed Return to the settled matching row. We summed only those waits. The scoring allowance was 100 ms for each opening job and 700 ms for the seven searches.

Mail’s inbox times varied by 22.22% across three rounds, so both apps ran two more inbox rounds. The spread across five was 21.78%. In Mail’s first inbox run the last incomplete frame was at 1896.5 ms and the first complete one at 2163.2 ms. Using the earlier bound leaves the median unchanged. No other finish had a frame gap over 50 ms.

Server and network waits count. The browser could reuse cached data. Download and upload speeds were 811 and 707 Mbps before the test and 850 and 771 Mbps afterwards.

Superhuman scored 85.60 (B) and Mail 50.53 (C). Omitting each round in turn gave 85.26 to 85.98 and 50.61 to 50.87 respectively. The Gmail comparison and Mail review use their separate Gmail test.

## Why Mail’s times differ on our Gmail and Superhuman pages

Agent-Native Mail got an A against Gmail and a C against Superhuman. Each grade compares only the two apps in that test, so the letters can’t be ranked against each other.

|                     | Gmail test                                                           | Superhuman test                    |
| ------------------- | -------------------------------------------------------------------- | ---------------------------------- |
| Search clock starts | Click on a link in a new tab                                         | Return, with the app already open  |
| Search clock stops  | The matching result is visible, after picking a suggestion if needed | The matching row has settled       |
| Searches per round  | One                                                                  | Seven, added up                    |
| Mail’s median       | 4.60 s for one, including loading the app                            | 0.64 s for all seven               |
| Inbox clock starts  | Click on a link in a new tab                                         | Click on a link in a new tab       |
| Inbox clock stops   | Ten readable rows for two frames                                     | Ten readable subjects and previews |
| Mail’s inbox median | 1.52 s                                                               | 2.53 s                             |

The two searches are different jobs. The inbox jobs are close to the same, but we ran them in separate sessions on December 27, 2026. We don’t know why Mail’s inbox took about a second longer in the Superhuman test.
