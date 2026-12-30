# PostHog and Umami on a Mac

December 30, 2026. This replaces the December 27 run. PostHog build 91bf421c and Umami 3.5.1 (PostgreSQL 15.20), arm64, in one Linux VM (Lima 2.3.2, 6 CPUs, 11 GiB, Ubuntu 24.04.5, Docker 29.10.2) on an M4 Mac with 16 GB and macOS 26.6.2. Chrome 159.0.8154.113 in a visible window with a 1600 × 933 page area, UTC, localhost only.

Images: `ghcr.io/umami-software/umami@sha256:3a7d6bc4a873db874c0674fd38cddb2507d416dc7beccacd19e2d196d02222a0`, `postgres@sha256:9b8a3e9df409af98166c2faa940273f65a7a09fe4d5639c12027106aaaf3f8c1`.

Data: the [Linux test's](../posthog-umami/README.md) specification, September 1 to November 29, 2026 (UTC). The smaller set has 78,750 page views (500 new visitors a day) and the larger 787,500 (5,000 a day). Stored counts were checked in both databases before timing.

## Timing

Five rounds per set. PostHog went first in rounds 1, 3 and 5. Each turn used a fresh browser profile, one untimed pass, the home screen, five seconds idle and then the timed steps. PostHog was paused during Umami's turns, and Umami was idle during PostHog's.

Times come from screen recordings. The table and funnel start when Enter goes down. Each date change starts when the Apply button is released, which is when both apps act. The eight date waits are added. A step ends when the complete result shows and stays. A second reader who did not see our times read the same recordings, and every figure below is that reader's. It differs from ours on Umami's table and date changes, where a download icon darkens about 100 ms after the data is complete.

## Cache state

Graded times: PostHog's saved query results were cleared before every timed step, and every result was calculated after that. Umami calculated every time and had no result cache configured.

Saved-result times: a separate, later run of PostHog only, on the larger set, with saved results cleared once at the start of each turn. They are not graded.

The larger set is graded, as in the previous run, with both apps calculating fresh.

## Times in milliseconds, rounds 1 to 5

Larger set, graded:

| App     | Job                               |    1 |    2 |    3 |    4 |    5 |
| ------- | --------------------------------- | ---: | ---: | ---: | ---: | ---: |
| PostHog | Open a 90-day table of page views | 1408 | 1573 | 1570 | 1365 | 1458 |
| PostHog | Change the start date eight times | 4560 | 5378 | 5063 | 4649 | 4580 |
| PostHog | Open a three-step signup funnel   | 2553 | 2930 | 2810 | 2268 | 2217 |
| Umami   | Open a 90-day table of page views | 1467 | 1383 | 1534 | 1434 | 1450 |
| Umami   | Change the start date eight times | 3520 | 3528 | 3501 | 3515 | 3500 |
| Umami   | Open a three-step signup funnel   | 1124 | 1105 | 1141 | 1093 | 1108 |

PostHog scores 76.01 (B), and 73.85 (C) to 77.80 (B) with one round left out. Umami scores 100 (A).

Larger set, PostHog reusing saved results, not graded:

| App     | Job                               |    1 |    2 |    3 |    4 |    5 |
| ------- | --------------------------------- | ---: | ---: | ---: | ---: | ---: |
| PostHog | Open a 90-day table of page views | 1183 |  980 |  972 |  999 | 1105 |
| PostHog | Change the start date eight times | 3376 | 3356 | 3650 | 3369 | 3669 |
| PostHog | Open a three-step signup funnel   | 1120 |  994 | 1214 | 1180 | 1053 |

Smaller set, both calculating fresh, not graded:

| App     | Job                               |    1 |    2 |    3 |    4 |    5 |
| ------- | --------------------------------- | ---: | ---: | ---: | ---: | ---: |
| PostHog | Open a 90-day table of page views | 1200 | 1008 | 1050 | 1286 | 1235 |
| PostHog | Change the start date eight times | 3719 | 4104 | 4035 | 3970 | 3871 |
| PostHog | Open a three-step signup funnel   | 1298 | 1279 | 1316 | 1333 | 1414 |
| Umami   | Open a 90-day table of page views |  369 |  382 |  403 |  366 |  379 |
| Umami   | Change the start date eight times | 1213 | 1123 | 1211 | 1112 | 1127 |
| Umami   | Open a three-step signup funnel   |  388 |  400 |  382 |  367 |  370 |

## Things to know

- The end rule for our own reading changed after we had read the smaller set's times and before any larger round: changes under 16 pixels were ignored, because one icon pixel had added seconds to four PostHog date changes.
- Three PostHog services these jobs don't use were restarting repeatedly and could not be paused during Umami's turns. Sampled load was low.
- The first larger-set turn stalled twice in its untimed pass. No timed step was affected, and it was restarted.
- The December 27 run used an M2 Mac, a browser with no visible window, page-text timing and reused PostHog results, so its times don't compare directly with these.
- On December 26, on a Linux server, Umami took about 91 seconds for the funnel with 78,750 page views. This run didn't repeat that, and we don't know why.
