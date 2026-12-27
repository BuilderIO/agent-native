# Reopening analytics reports in PostHog and Umami

We tested self-hosted PostHog build 91bf421c and Umami 3.5.1 with PostgreSQL 15.20 on December 26, 2026. We ran both apps on one offline Linux server with 16 virtual CPU cores and 61 GiB of memory. We used Chromium 156 without a visible window, with its sandbox on, at 1600 × 1000 and scale 1. These results don’t measure the hosted services. We couldn’t test Amplitude because we didn’t have access to an account.

## Why we ran a second series

In the first three rounds, shortening a 90-day report to 30 days took 0.45 seconds in PostHog and 0.21 seconds in Umami. Both fell below the one-second cutoff. The other two jobs, a page table and a signup funnel, qualified. We also considered comparing 90 days of daily retention, but Umami showed one month at a time.

After seeing those results we chose to change the start date eight times. That measures the accumulated wait when checking traffic since successive dates in a campaign. We fixed all eight dates before timing. We ran all three jobs again for both apps. Only this second series counts.

## What we checked

We generated 78,750 page views in UTC from September 1 through November 29, 2026. On each of the 90 days, 500 new visitors viewed /shop. Half also viewed /signup one minute later. Half of those reached /thanks another minute later. Each visitor had one session. We checked both databases twice against the same file, comparing every event, visitor, session, timestamp and path.

1. Open the table of page views by path for all 90 days. The three counts were 45,000, 22,500 and 11,250.
2. Keep November 29 as the end date. Change the start to October 4, 11, 18 and 25, then November 1, 8, 15 and 22. Check each table against the daily counts multiplied by 57, 50, 43, 36, 29, 22, 15 and 8 days. Add the eight waits after Apply. Exclude time choosing dates, confirming the picture and pausing half a second between actions.
3. Open the 90-day funnel for those three pages in strict order within one hour. The counts matched the table. Umami rounded its labels to 45.0k, 22.5k and 11.3k. We checked its exact response each time.

We ran one app at a time, pausing the other. We restored background services as needed after resuming PostHog and checked that ingestion had caught up before timing. In each new browser session we opened the reports once, returned to the home screen, waited five seconds and repeated the steps. PostHog could reuse a saved result. Umami calculated the report again. PostHog went first in rounds 1 and 3, Umami in round 2.

## Times that count

All numbers are milliseconds, rounded to three decimal places. The date column adds eight waits before rounding.

| App     | Round | Open table | Change start eight times | Open funnel |
| ------- | ----: | ---------: | -----------------------: | ----------: |
| PostHog |     1 |   1045.147 |                 3814.831 |    1121.098 |
| PostHog |     2 |   1054.505 |                 3700.788 |    1228.295 |
| PostHog |     3 |   1047.163 |                 3748.322 |    1375.929 |
| Umami   |     1 |    442.585 |                 1408.726 |   91639.413 |
| Umami   |     2 |    444.052 |                 1439.004 |   90388.992 |
| Umami   |     3 |    443.983 |                 1390.552 |   91123.816 |

We used the first frame where the complete report stayed correct, followed by two responsive animation frames. We checked it against two later stills at least two seconds apart. We excluded the changing age of a saved result on repeat visits. An offline notice below PostHog’s report and a missing site icon in Umami didn’t obscure the results.

Before we looked at totals, an independent AI reviewer checked 20 shuffled sequences without times. A download icon was still changing after Umami’s table was ready. We recorded its bounds, pixels 1453–1466 across and 305–318 down from the top left, before rechecking all 60 actions from the lossless frames. We excluded only that control where present. All 20 checks then matched the reviewer’s frame exactly.

Including the icon gave Umami table times of 592.585, 610.552 and 610.583 ms and eight-change totals of 2374.726, 2388.204 and 2356.352 ms. Excluding it shortened each wait by about 100–150 ms in the first round and up to 167 ms across all three. PostHog’s waits didn’t change, but its score is relative to the faster app. Its score went from 83.14 (B) to **67.39 (C)**. Umami scored **24.43 (D)** either way.

We allowed 100 ms beyond the fastest median for each opening and 800 ms for all eight edits. Each job’s ratio is its median divided by the sum of the fastest median and the allowance, with a minimum of one. The score is 100 divided by the geometric mean of the three ratios. All jobs qualified and both letters held when we left each round out in turn. Only PostHog’s funnel varied by more than 15%. The observed extremes couldn’t change either letter, so we stopped at three rounds.

## Fresh calculations

We also checked each range and funnel with a fresh calculation. We clicked Refresh on an open PostHog report after its cooldown. In Umami we opened the report again and verified a fresh response. Only Umami’s times include loading the page. The eight-range column adds eight separate calculations. The table took less than a second in both apps, so these checks have no separate grade and don’t change the repeat-visit scores.

| App     | Round | Table (ms) | Eight ranges (ms) | Funnel (ms) |
| ------- | ----: | ---------: | ----------------: | ----------: |
| PostHog |     1 |    171.967 |          1649.576 |     316.531 |
| PostHog |     2 |    221.655 |          2463.136 |     295.899 |
| PostHog |     3 |    218.381 |          2314.344 |     262.073 |
| Umami   |     1 |    424.487 |          2779.013 |   88806.324 |
| Umami   |     2 |    443.384 |          2756.858 |   90871.032 |
| Umami   |     3 |    425.655 |          2745.943 |   90555.668 |

The median fresh table, eight ranges and funnel took 218.381, 2314.344 and 295.899 ms in PostHog and 425.655, 2756.858 and 90555.668 ms in Umami. In the earlier, larger test with 315,000 page views, Umami’s funnel was still running after five minutes.
