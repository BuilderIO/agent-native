# FigCraft and OpenPencil speed test

We timed OpenPencil 0.18.0 (its Mac app) and FigCraft 0.20.0 (in Chrome 159) on Dec 25, 2026, on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2), without an internet connection. Both opened the same public design with 9,704 layers and 36 pictures. Each app did every job three times. OpenPencil’s times for opening were far apart, so both apps opened the design twice more. The middle time counts. Each app gets a tenth of a second per job without a deduction.

Figma and Agent-Native Design weren’t in this test.

- **Open a design with 9,704 layers:** from handing over the file (19.6 MB, 36 pictures) until the page is completely drawn.
- **Duplicate the whole page, 9,704 layers:** from Cmd+D until both copies are drawn and nothing in the window changes any more.
- **Export one frame as a PNG, 2,592 x 3,486 pixels:** two waits added up, from Export until the app’s export window is there, and from the save click until the file is written.

[All 22 counted times in milliseconds](runs.csv)

| Job                                             | FigCraft     | OpenPencil    |
| ----------------------------------------------- | ------------ | ------------- |
| Open a design with 9,704 layers                 | 1.47 seconds | 12.56 seconds |
| Duplicate the whole page, 9,704 layers          | 0.58 seconds | 4.47 seconds  |
| Export one frame as a PNG, 2,592 x 3,486 pixels | 1.20 seconds | 2.05 seconds  |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

Scores: FigCraft A (100.0) and OpenPencil D (22.9).

## Details

- FigCraft ran in the browser from a copy on a rented Mac, so its times don’t include loading the web app.
- OpenPencil’s first opening took 15.8 seconds, the four after it 12.4 to 12.7.
- OpenPencil replaced five fonts that weren’t on the Mac. FigCraft approximated some vector line styles and image filters.
- Five of the design’s 75 objects are hidden. OpenPencil duplicates them too, FigCraft leaves them out. FigCraft would also have skipped 23 locked objects, so we unlocked them first, outside the timed part.
- A separate reader compared pictures of the whole page and of five frames from both apps, without knowing any times. Nothing was missing, as far as the pictures show.
- We time from pictures of the window. FigCraft’s pictures came up to 0.9 seconds apart while it opened the file, so it may have been finished a little earlier than its time says. Counted at the earliest possible moment, both letters stay the same.
- Whichever single round we leave out, FigCraft is faster in all three jobs and both letters stay the same.
- We checked that the app was in front before our actions, but didn’t record the screen throughout, so a brief interruption could have gone unnoticed.
