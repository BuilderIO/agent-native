# Viewing the USWDS Design Kit Beta on December 30, 2026

This replaces the December 27 run below, which used different zoom input and a different stopping rule.

## Setup

Signed-out [Figma Community preview](https://www.figma.com/community/file/1440921849343185329/uswds-design-kit-beta) and FigCraft Web 0.20.0 (build SHA-256 `cc35a8151ceaf5ebd8651069c8d02279d88e1f6d577175eddf48afd4b77577d8`, run from the test Mac) with the [local CC0 file](https://github.com/uswds/uswds-for-designers/blob/d607f4d1c14e19f8ed1df2283b9f9290c0853f0b/figma/uswds-design-kit-beta.fig) (SHA-256 `df1c5bfdc6df46e93a2348f529788cba66083d22725198325b2dac352e64bdc8`). Chrome 159.0.8154.113 on a Mac mini (M4, 16 GB, macOS 26.6.2), 1320 × 803, new profile and cache off for each app in each round. Figma went first in rounds 1 and 3, FigCraft in round 2. Frames are lossless PNG from Chrome's screencast.

Both apps were zoomed with one pinch event per step, five in and five out, between 4% and about 31%. In Figma's second round three steps read 13%, 20% and 30% where 14%, 21% and 31% were expected.

## Times used for the grade (ms)

The end of each action is the frame at which blind readers, who saw no times, found the picture finished, reading every sheet at full size.

| App      | Job                        | Round 1 | Round 2 | Round 3 |
| -------- | -------------------------- | ------: | ------: | ------: |
| Figma    | Open the 59-page design    |    7802 |    6764 |    7325 |
| Figma    | Switch pages 20 times      |    1990 |    1963 |    2043 |
| Figma    | Zoom in and out five times |    2438 |    2565 |    2454 |
| FigCraft | Open the 59-page design    |    2213 |    2204 |    2223 |
| FigCraft | Switch pages 20 times      |    1043 |     988 |    1016 |
| FigCraft | Zoom in and out five times |    2395 |    2405 |    2449 |

FigCraft's open time is loading the editor plus picking the file in the macOS Open panel; time spent in the panel is not counted.

## How the choice was made

The readers' ends were chosen for the grade **after the scores had been seen**. Two other ways of finding the ends were also scored: a pixel comparison against each action's final frame, and a stricter measured rule. When tiny text counts as sharp is a judgement, and it moves Figma's score but not either letter on the pinch test. Zooming with each app's own buttons and keys was also timed and is not graded.

The two readers of the button-zoom frames disagreed in strictness: the second relied on very small text sharpening, some of which may be picture compression in the sheets.

Figma’s small text can also flip to a rougher rendering and back, barely visibly, up to 0.6 seconds after the end. Counting it would give Figma a pinch-test speed score of 68.0 instead of 68.1.

## Measured rule

Written before any score came from it, then amended. SHA-256 of the first version: `0fed52843ec1817744501722974f29c0c66f438192b7d211c8992492475a3d67`. Of the version with the settled-window change: `93ec7a7dd081bf6d7278f34937b184a69eaf3da01486cbdf88f68b086b5f12d8`.

- Area: the same rectangle in both apps, x 300 to 1075 and y 90 to 689 of the saved frame.
- A frame's difference is the largest single colour-channel difference of any pixel there from the action's final frame.
- Noise per app comes from the last 300 ms of settled windows (no new frame in that time). It was 0 for both apps, from no frames.
- End: the first frame from which every later frame differs by no more than noise plus 8.

The rectangle leaves out 43.1% of Figma's changing canvas pixels and 14.1% of FigCraft's. Ten Figma windows had less than the 500 ms after the measured end that the rule asks for to show they had settled: round 1 pinch 2 in, zoom steps 2 and 4 in; round 2 zoom steps 2 and 4 in, pinch 2 and 4 in; round 3 pinch 2 in, zoom steps 2 and 4 in.

## Measured results

A second, independent calculation of the measured rule from the same frames matched these ends, medians and scores. Times are the middle of three rounds, in ms. Every action is in [viewing-2026-12-30-actions.csv](viewing-2026-12-30-actions.csv).

| Job                 | App      | Measured | First pixel comparison | Readers (graded) |
| ------------------- | -------- | -------: | ---------------------: | ---------------: |
| Open                | Figma    |     7325 |                   7325 |             7325 |
| Open                | FigCraft |     2213 |                   2213 |             2213 |
| 20 page switches    | Figma    |     4302 |                   3126 |             1990 |
| 20 page switches    | FigCraft |      717 |                   1016 |             1016 |
| Pinch zoom          | Figma    |     3654 |                   2638 |             2454 |
| Pinch zoom          | FigCraft |     2412 |                   2412 |             2405 |
| Button and key zoom | Figma    |    16548 |                  10480 |             4186 |
| Button and key zoom | FigCraft |     2049 |                   1982 |             1982 |

| Figma speed score        | Measured | First pixel comparison | Readers (graded) |
| ------------------------ | -------: | ---------------------: | ---------------: |
| With pinch zoom          |   C 57.1 |                 C 67.3 |           C 68.1 |
| With button and key zoom |   D 33.2 |                 D 44.3 |           C 60.8 |

FigCraft scored A (100) in every case. Figma pressed its zoom buttons 50 times against FigCraft’s 40 key presses. Scaling Figma’s measured total down to 40 presses gives about 35, still a D.

The second calculation differed only in side figures: it put the share of changing canvas outside the rectangle at 44.2% for Figma and 11.6% for FigCraft (ours: 43.1% and 14.1%), and found that some pictures changed after a window closed on the last action of a set. The cause is unknown.

---

# Viewing the USWDS Design Kit Beta on December 27, 2026

We compared the signed-out [Figma Community preview](https://www.figma.com/community/file/1440921849343185329/uswds-design-kit-beta) with the [local CC0 file](https://github.com/uswds/uswds-for-designers/blob/d607f4d1c14e19f8ed1df2283b9f9290c0853f0b/figma/uswds-design-kit-beta.fig) in FigCraft Web 0.20.0. Both showed the same 59-page Beta 0.3 design in Chrome 159 on an M4 Mac with 16 GB of memory and macOS 27.3. Figma went first in rounds one, three and five. FigCraft went first in rounds two and four. We ran the first three rounds in the morning and the last two that afternoon on the same Mac. We measured the connection speed only in the morning.

Opening included the network and preview in Figma, and local loading, file drop and dismissal of the import report in FigCraft. The viewport was 1320 × 803. The canvas sizes and automatic fits differed. We used four matching pages and left out component pages with missing text. We cycled through Typography, Spacing, Color and Start here five times. We zoomed to the blue, indigo and violet swatches and back five times, from 4% to 31% in Figma and about 2% to 25% in FigCraft. We added the waits from each input to the matching frame, excluding pauses between actions.

| App      | Job                        | Round 1 (ms) | Round 2 (ms) | Round 3 (ms) | Round 4 (ms) | Round 5 (ms) |
| -------- | -------------------------- | -----------: | -----------: | -----------: | -----------: | -----------: |
| Figma    | Open the 59-page design    |     4950.628 |     4680.678 |     4799.159 |     5600.653 |     6045.976 |
| Figma    | Switch pages 20 times      |     2217.786 |     2245.747 |     2185.594 |     1834.646 |     1846.374 |
| Figma    | Zoom in and out five times |     1383.678 |     1363.997 |     1329.276 |     1407.656 |     1350.963 |
| FigCraft | Open the 59-page design    |     1880.720 |     1933.258 |     1915.771 |     1924.094 |     1932.564 |
| FigCraft | Switch pages 20 times      |      905.295 |      597.639 |      927.474 |      915.606 |      889.739 |
| FigCraft | Zoom in and out five times |     1774.930 |     1704.302 |     1748.181 |     1768.455 |     1701.774 |

FigCraft’s page switching varied by 36% of its median. We kept every round. This test covers viewing only. With one opening, 20 page changes and 10 zoom actions per round, Figma earned a C and FigCraft an A.
