# Opening saved reports online

Median of three rounds per job · Mac · December 27, 2026

We loaded the same 16,060 made-up events for 4,200 users in both services. In a warm, signed-in Chrome 159 browser on an M4 Mac we clicked a saved report link and timed how long it took for the expected results and chart to appear. The times include the network and server work. Our connection measured 763 Mbps down and 810 Mbps up. Times varied widely. One PostHog retention report took 15 seconds. We kept it and used the middle time of three runs. We replaced an earlier set because another app opened during it. Both sets gave the same letters. A local file transfer of about 576 KB may have overlapped the first round, but the slow report was in the third.

Either service may reuse saved results. Only Amplitude and PostHog Cloud took this test. We timed self-hosted PostHog and Umami separately on Linux.

The reports covered November 27 through December 27 UTC. The data contained 10,460 visits, 3,360 signups and 2,240 activations. The funnel required those steps in order within one day. Retention measured a return visit on the exact day after first use for each daily interval. We used fresh tabs, waited for the chart to settle and alternated the order in each round, starting with Amplitude for trend and retention and PostHog for the funnel. The range divided by the median was 91.5% for the Amplitude funnel and 15.8%, 27.4% and 769% for the PostHog trend, funnel and retention reports respectively.

Times in milliseconds, in round order. Each job uses the median of all three runs. We give each app a tenth of a second beyond the fastest median before deducting points.

| App       | Task                     | Round 1 | Round 2 | Round 3 |
| --------- | ------------------------ | ------: | ------: | ------: |
| Amplitude | Open a daily trend       |    3412 |    3164 |    3352 |
| Amplitude | Open a three-step funnel |    2810 |    1412 |    1528 |
| Amplitude | Open daily retention     |    3147 |    3294 |    3325 |
| PostHog   | Open a daily trend       |    1783 |    1682 |    1963 |
| PostHog   | Open a three-step funnel |    1838 |    1603 |    2106 |
| PostHog   | Open daily retention     |    1743 |    1594 |   14998 |
