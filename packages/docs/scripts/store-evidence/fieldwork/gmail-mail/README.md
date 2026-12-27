# Opening the same Gmail inbox in two browser apps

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
