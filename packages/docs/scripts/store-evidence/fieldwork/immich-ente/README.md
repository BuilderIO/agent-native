# Immich and Ente Photos on one Linux computer

We compared the self-hosted web apps on December 26–27, 2026. Immich was faster on all three jobs. Google Photos uses Google’s servers, so we left it out. These measurements don’t predict how long phone backup or a transfer over the internet will take.

## Every counted run

Times are in milliseconds, rounded here to three decimal places. The [guide data](../../../../app/components/store-site/guides/google-photos-performance.ts) retains the unrounded times. The last three columns show the earlier upload bound, time spent opening the album during preview checks, and time spent typing or clicking after the first sign-in step. Opening is included. Typing and clicking are excluded.

| Round | App         |     Upload | First sign-in |  Download | Earlier bound |  Opening |  Input |
| ----: | ----------- | ---------: | ------------: | --------: | ------------: | -------: | -----: |
|     1 | Immich      |  24784.423 |       550.737 |   936.982 |     11033.919 |  295.333 |  0.000 |
|     1 | Ente Photos | 112691.676 |      5864.927 | 13676.972 |    102656.969 | 6559.539 | 51.392 |
|     2 | Immich      |  24767.583 |       562.635 |   946.456 |     11117.303 |  326.226 |  0.000 |
|     2 | Ente Photos | 113121.988 |      5728.292 | 13916.765 |    103253.318 | 6353.455 | 37.720 |
|     4 | Immich      |  24764.798 |       541.409 |   999.679 |     10997.572 |  316.959 |  0.000 |
|     4 | Ente Photos | 112926.110 |      5715.649 | 13754.502 |    102857.696 | 6568.002 | 34.346 |

Immich’s median waits were 24.77, 0.55 and 0.95 seconds. Ente’s were 112.93, 5.73 and 13.75 seconds. The largest spread within any one job and app was 6.63%.

## What we timed

We ran one app at a time on an offline Linux machine with 16 AMD EPYC 9B45 virtual CPUs and about 61 GiB of memory. Each turn started with a fresh server, a new local test account and sandboxed Chromium 156.0.8078.159 at 1600 × 1000. We used Immich 4.0.1 and pinned the Ente images by their Linux amd64 digests.

- Ente server `ghcr.io/ente/server@sha256:b407d0b66242f07497593fd4e09d612234756895bdd704945958071477af7404`
- Ente web `ghcr.io/ente/web@sha256:0e753b57a6050088be0fd4894b7a3beedbf6d1604ce9e718fe7d7c96b093489c`

We made 4,200 distinct files from 13 public-domain JPEGs by changing dates and filenames. The small set of repeated subjects may affect caching and compression. We verified 3,900 files in 13 batches, waited for background work to finish, then left the full library quiet for 30 seconds. Earlier, Ente’s default rate limit let through 400 of 520 files in one batch. We used 300 per batch without changing limits. Ente’s optional city list was blocked locally 42 times in each retained turn. Its encryption, key processing and decryption are included.

1. **Upload.** From committing 300 photos to a new album until all 300 previews were correct. We checked immediately after the app reported completion, then at ten-second intervals, skipping any marks that passed during inspection. The earlier bound is the end of the preceding failed check or the app’s completion report if the first check passed.
2. **First sign-in.** A cached reload took under a second in both apps even with 4,200 photos. We replaced it in practice with first sign-in on a new browser profile. Both servers were already warm. We started at the first submit button and counted waits between steps. We stopped at the first sustained sharp screen plus two browser animation ticks. We checked the account, all 4,200 photos and the visible positions against the original view.
3. **Download.** From committing the album download until Chromium finished saving the ZIP. Each archive contained exactly 300 originals totaling 128,281,123 bytes. We checked every size and SHA-256 after timing. Extraction was outside the clock.

## Which rounds counted

Immich went first in rounds 1 and 3. Ente went first in rounds 2 and 4. We discarded round 3 for both apps because two frames arrived out of order during Ente sign-in, and two did again on its one full retry. Under a rule fixed before round 4 began, round 4 replaced the whole pair.

Immich had no backward frames or invalid turns. We set aside two successful Immich turns with their partners, one in practice and one in round 3. Ente had three invalid turns including the first practice, where at least one frame arrived out of order and the full sequence wasn’t saved. We discarded that practice and fixed the check before reading results. The second practice and rounds 1 and 2 each had one isolated reversal in Ente. Round 4 had none. That makes at least eight backward frames in Ente including practice.

We accepted at most one isolated reversal per turn, away from the first two frames and the final transition and its neighbors. We required identical endpoints and response ticks in arrival order, timestamp order and with the late frame removed. A second reader checked unlabeled crops before seeing times. The crops show visible detail. The separate file and library checks establish completeness.

Processor readings include the apps’ own work. Uploads used 25–26% in Immich and 6.6% in Ente. Total use stayed under 40% on average for each job. We couldn’t measure background use separately to check the ten-percentage-point difference. We ran no other work on the machine, and other virtual machines took under 1% of processor time.

## Scoring checks

Each job counted once. For each app we divided its median by the fastest median plus 100 milliseconds, with a minimum ratio of one. We divided 100 by the geometric mean of the three ratios. Each job still took at least one app a second when we left out any matched round.

| Check                                                              | Immich |   Ente Photos |
| ------------------------------------------------------------------ | -----: | ------------: |
| Measured                                                           |  100 A |       12.39 D |
| Exclude album opening                                              |  100 A |       12.59 D |
| Leave out each round in turn                                       |  100 A | 12.35–12.48 D |
| Vary each upload between the earlier bound and the observed result |  100 A |  9.48–12.78 D |

An independent calculation confirmed the grades. No check changed a letter.
