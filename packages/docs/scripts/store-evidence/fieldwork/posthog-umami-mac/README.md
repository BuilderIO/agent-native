# PostHog and Umami on a Mac

December 27, 2026. PostHog build 91bf421c and Umami 3.5.1 (PostgreSQL 15.20), arm64, in one Linux VM (6 CPUs, 11 GiB, Docker 29.10.2) on an M2 16 GB Mac, macOS 26.6.2. Headless Chrome 159 on the Mac, 1600 × 1000, UTC, localhost only.

Images: `ghcr.io/umami-software/umami@sha256:3a7d6bc4a873db874c0674fd38cddb2507d416dc7beccacd19e2d196d02222a0`, `postgres@sha256:9b8a3e9df409af98166c2faa940273f65a7a09fe4d5639c12027106aaaf3f8c1`. PostgreSQL defaults (shared_buffers 16384 pages, work_mem 4096 kB); no added indexes; ANALYZE (78,750) and VACUUM ANALYZE (787,500) after loading by COPY.

Data: the [Linux test's](../posthog-umami/README.md) specification built by a new generator (500 new visitors a day, September 1 to November 29 UTC, all /shop, half /signup +60 s, a quarter /thanks +60 s), data SHA-256 bd0059f1308e1de12d4e8d2b2332e6451df6a1d1f6fef07aef66ef3ebf714530. The 787,500 set has ten times the visitors. Funnel: same dates, steps and 60-minute window as the Linux test; counts matched in both databases.

Timer: click or navigation to exact counts in the page text plus two animation frames. Fresh profile each turn, one untimed pass, home, 5 s, then timed; order alternated. PostHog was paused during Umami turns; Umami was idle, not paused, during PostHog turns. No video and no blind reader. PostHog reused saved results; no server cache was configured for Umami. Apple's mediaanalysisd used about 90 to 250% CPU in most turns.

Unexplained: the Linux test's Umami funnel took 89.7 to 91.6 s at 78,750 views; here it took 0.32 to 0.35 s. On the first browser check just after loading the larger set, we waited 400 s without seeing the funnel; later opens took about 1 s.

Rule set before timing: if a job took under 1 s in both apps, use ten times the data. Ten-times set, ms, rounds 1 to 5:

| App     | Job                               |    1 |    2 |    3 |    4 |    5 |
| ------- | --------------------------------- | ---: | ---: | ---: | ---: | ---: |
| PostHog | Open a 90-day table of page views |  885 |  938 |  787 |  817 |  876 |
| PostHog | Change the start date eight times | 3663 | 3487 | 3387 | 3613 | 3557 |
| PostHog | Open a three-step signup funnel   |  806 | 1119 |  879 |  887 |  889 |
| Umami   | Open a 90-day table of page views | 1437 | 1443 | 1477 | 1460 | 1462 |
| Umami   | Change the start date eight times | 4408 | 4388 | 4340 | 4425 | 4422 |
| Umami   | Open a three-step signup funnel   | 1122 | 1134 | 1121 | 1123 | 1117 |

Scores: PostHog 100 (A), Umami 83.46 (B); Umami 82.4 to 83.9 without any one round.

The 78,750 set, medians in ms (PostHog / Umami): table 818 / 319, eight changes 3463 / 1280, funnel 903 / 338. Not graded: only the date changes reached 1 s.
