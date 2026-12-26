# PostHog and Umami on Linux, December 26, 2026

We tested PostHog build 91bf421c and Umami 3.5.1 locally on one Linux host with 16 virtual CPU cores, 61 GiB of memory and Debian Chromium 156.0.8078.159. We used the self-hosted editions. These results do not measure the cloud services.

Each day from September 1 through November 29 UTC, 500 new visitors opened /shop, 250 continued to /signup a minute later and 125 continued to /thanks after another minute. Each visitor had one session. We checked the same 78,750 page views twice in each database after ingestion. Umami's strict funnel was still running after five minutes with 315,000 page views, including on a retry after PostgreSQL analyzed both databases.

## Opening a report again

We ran three pairs, starting with PostHog, then Umami, then PostHog. Each turn used a fresh browser profile, an untimed pass, five seconds at the starting page and a repeat pass with ordinary caches. PostHog reused cached reports. Timing started with navigation or the final Apply click and ended at the first sustained completed report followed by two animation frames. We checked all 18 end pictures before reading the times. We kept every round.

| Task                          | PostHog median | Umami median |
| ----------------------------- | -------------: | -----------: |
| Open the 90-day page table    |    1,007.94 ms |    591.43 ms |
| Narrow it to the last 30 days |      453.72 ms |    206.56 ms |
| Open the 90-day signup funnel |    1,115.58 ms | 89,722.58 ms |

Both tables showed 45,000, 22,500 and 11,250 views over 90 days and 15,000, 7,500 and 3,750 over 30 days. The strict funnel used a 60-minute window. Umami displayed 45.0k, 22.5k and 11.3k. Every report response confirmed 45,000, 22,500 and 11,250 visitors. The date change stayed below a second in both apps. Only two tasks qualified, so we gave no grade.

We considered retention as a replacement task and dropped it before timing because Umami’s retention report covers only one month at a time.

## Calculating it fresh

We ran three additional pairs outside the grade. The starting actions differ. In PostHog we clicked Refresh on an open report and waited for the new calculation. In Umami we opened the report normally, including page loading. We checked the Umami server code and saw PostgreSQL run new queries on successive openings of both reports. PostHog returned uncached results after Refresh. We verified the new responses arrived before the completed pictures and checked all 12 pictures before reading the times.

| Task                 | PostHog median | Umami median |
| -------------------- | -------------: | -----------: |
| 90-day page table    |      205.00 ms |    624.31 ms |
| 90-day signup funnel |      278.28 ms | 89,838.39 ms |

[runs.csv](runs.csv) contains every round in milliseconds.
