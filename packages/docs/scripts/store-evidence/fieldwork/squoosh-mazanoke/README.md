# Squoosh and MAZANOKE speed test

We timed Squoosh (squoosh.app) and MAZANOKE 1.1.7 on Dec 25, 2026, on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2) in Chrome 159. Both got the same photo, a 51-megapixel JPEG of 10 MB, and worked without a network connection once loaded. Each app did every job three times, and the middle time counts. No job varied by more than 3% between rounds. Each app gets a tenth of a second per job without a deduction.

TinyPNG wasn’t in this test, because it does the work on its own servers.

- **Save as PNG, 51 megapixels:** from handing over the photo until the finished file is on disk, at 8,256 x 6,192 pixels.
- **Save as WebP, 51 megapixels:** the same, as WebP at quality 80.
- **Shrink to 6,000 pixels and save as WebP:** the same, as WebP at quality 80 and 6,000 x 4,500 pixels.

[All 18 counted times in milliseconds](runs.csv)

| Job                                     | Squoosh      | MAZANOKE       |
| --------------------------------------- | ------------ | -------------- |
| Save as PNG, 51 megapixels              | 2.13 seconds | 105.46 seconds |
| Save as WebP, 51 megapixels             | 4.36 seconds | 2.73 seconds   |
| Shrink to 6,000 pixels and save as WebP | 2.55 seconds | 1.59 seconds   |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

Scores: Squoosh B (75.5) and MAZANOKE D (27.6). The PNG job decides both grades. Without it, Squoosh would get a C and MAZANOKE an A. So we don’t call either app the faster one. MAZANOKE was faster in both WebP jobs and Squoosh in the PNG job, whichever single round we leave out.

## Details

- The two PNG files aren’t the same work: Squoosh keeps every pixel (75.1 MB), and MAZANOKE reduces the colors (25.1 MB). If you convert to WebP, the PNG times don’t matter to you.
- Squoosh forgets its settings with every new photo, so choosing them is part of its time. Our script did that as soon as the photo was shown. MAZANOKE keeps its settings and starts at once, so we set them beforehand.
- Our script’s own checks took about 0.2 seconds of each Squoosh time. Without them, both letters stay the same.
- For PNG we used Squoosh’s “Browser PNG”. Its own first choice, OxiPNG, gave no file within three minutes in two of two tries.
- Quality 80 doesn’t mean the same in the two apps. The WebP files came out almost equally big: 2.9 MB at full size and 1.6 MB at 6,000 pixels. We also checked that the finished pictures looked alike.
- The pictures we took didn’t show MAZANOKE’s settings, so our script read them before each job instead.
- We chose these larger jobs after most jobs in an earlier version finished in under a second. We knew from untimed looks that MAZANOKE’s PNG takes long.
- An earlier test had made Squoosh wait longer than a person has to. We threw those times out and tested again.
- We checked that the app was in front before our actions, but didn’t record the screen throughout, so a brief interruption could have gone unnoticed.
