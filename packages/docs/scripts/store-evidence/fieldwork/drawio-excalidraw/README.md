# draw.io and Excalidraw on eight seating charts

December 30, 2026. draw.io scored 89.90, a B, just under the cutoff of 90 for an A. Excalidraw was faster at all three jobs. Only Undo exceeded our allowance for small differences.

This five-round run replaces our three-round run of December 26, in which draw.io scored 90.01. The December 30 run stops each clock at the finished picture.

| Job across eight charts | draw.io median (range), ms | Excalidraw median (range), ms |
| ----------------------- | -------------------------: | ----------------------------: |
| Open                    |    2407.948 (2377 to 2437) |       1820.462 (1798 to 1843) |
| Move all seats          |    2421.793 (2412 to 2439) |       1995.216 (1962 to 2028) |
| Undo                    |    2754.940 (2721 to 2763) |       1201.987 (1172 to 1244) |

| Job, round total (ms) |    1 |    2 |    3 |    4 |    5 |
| --------------------- | ---: | ---: | ---: | ---: | ---: |
| draw.io open          | 2377 | 2408 | 2424 | 2437 | 2400 |
| draw.io move          | 2412 | 2433 | 2418 | 2422 | 2439 |
| draw.io undo          | 2761 | 2721 | 2763 | 2736 | 2755 |
| Excalidraw open       | 1843 | 1820 | 1798 | 1799 | 1824 |
| Excalidraw move       | 1995 | 2010 | 1967 | 1962 | 2028 |
| Excalidraw undo       | 1220 | 1244 | 1191 | 1172 | 1202 |

[Every round and all 240 waits](runs.csv) are in milliseconds. Each row gives the total for one job in one round and its eight individual waits. The CSV and page data retain the full precision of the timer and the sums in chart order.

## Editors and setup

We ran the full [draw.io 33.0.9 web editor](https://github.com/jgraph/drawio/releases/tag/v33.0.9) from the maker’s public release (commit `cdf72adce764bcc945fab900b1213df3013418ec`). We served its `src/main/webapp` directory unchanged and loaded a normal uncompressed `.drawio` file through its embedded editor. We used [Excalidraw 0.18.1](https://www.npmjs.com/package/@excalidraw/excalidraw/v/0.18.1) in a production build with React 19.2.7, passing the equivalent native elements to the editor as initial data.

Each editor ran inside a local test page in headless Google Chrome 159.0.8154.113 on the same Mac mini with an Apple M4, 10 CPU cores, 16 GB of memory and macOS 26.6.2. The December 30 run used the same Mac, built pages, data files and run scripts. We used a 1,600 by 1,000 pixel viewport, light mode, device scale 1 and 100% zoom. The pages and assets came from a local server. Chrome blocked outside connections. We used no accounts, cloud storage or collaboration.

## The charts

We fixed the size before practice using the layout from our [earlier seating chart test](../tldraw-excalidraw/README.md). We measured both editors again. Each chart had 72 columns and 45 rows of separate rectangles. Starting at (320, 200), we spaced them evenly over 960 by 600 pixels. A seat filled 65% of the width and height of its cell. The fill and one-pixel border were both blue (`#1971c2`) or red (`#e03131`). For chart number s from 1 to 8, counting columns x and rows y from zero, we used red where `y = 2s` or `x + 2y + 3s` was divisible by 17. The other seats were blue.

The first setup picture clipped some seats behind the right panel in draw.io. Before practice we used the editor’s scroll option to account for its left and top panels (232 and 68 pixels). The entire grid then appeared in the same place in both editors. draw.io aligned its one-pixel SVG strokes to half-pixel coordinates. We checked the geometry, colors and seat IDs in each editor as well as the pictures.

## Rounds and timing

Our first practice on December 26 stopped when the runner closed Chrome on a request to confirm leaving a draw.io chart, even after Undo. We kept that attempt, changed the runner to confirm leaving the disposable chart automatically and repeated the whole practice in both editors. Neither practice counts. On December 30 we practiced again (48 of 48 actions). Excalidraw went first in counted rounds 1, 3 and 5, and draw.io first in rounds 2 and 4. Rounds 4 and 5 were added after the first three, with the rule that all five would count whatever letter they gave. No counted action failed. Two earlier attempts at round 4 are kept and not used:

- The first overlapped a file read from 07:20:19 to 07:20:24 PT.
- The second overlapped a disk read from 07:33:20 to 07:34:10 PT.

Each editor’s turn began in a fresh signed-out browser profile with an untimed warmup on a separate chart of 60 seats. We opened, moved and undid on section 1, then repeated the same steps on sections 2 through 8.

- **Open** began just before navigating to the next chart in the same tab. This included loading the local page, editor and chart. We checked the entire new grid, including the new red row and diagonals.
- **Move** began on mouse down after selecting all the seats outside the timed interval. We dragged the selection 48 pixels right and 32 down and released. All 3,240 seats had to move together.
- **Undo** began when we sent Command-Z. Every seat had to return to its original position.

We recorded Chrome’s frames. Each clock stops at the timestamp of the first frame that matches the finished drawing within 8 of 255 in every color channel, inside the same area for both editors (x 300 to 1340, y 180 to 852 of the 1,600 by 1,000 frame, which holds the whole chart). If a freeze longer than a second began during the following two seconds, we would have counted through recovery. None did.

We checked the end pictures of all 240 actions. In rounds 4 and 5, 80 were identical to the checked pictures of round 1, and 16 draw.io pictures differed by at most 25 of 255 in a color channel. We looked at those and they showed the full, correct charts. A second checker reproduced all five rounds.

The embedded draw.io editor still flags an edited chart as modified after Undo. Our Excalidraw page has no such warning. The draw.io opening times include 35 automatic confirmations, on charts 2 through 8 in each round. The logs count these prompts without recording their duration. In three separate passes on December 26 on the same machine we measured from Chrome reporting the prompt to Chrome reporting the next page request. This includes the automatic response, with no human reaction time.

| Separate pass | Chart 2 |     3 |     4 |     5 |     6 |     7 |     8 | Total (ms) |
| ------------- | ------: | ----: | ----: | ----: | ----: | ----: | ----: | ---------: |
| 1             |   14.99 |  9.64 |  9.78 | 12.12 | 11.64 | 11.45 | 10.21 |      79.82 |
| 2             |   15.42 | 11.52 | 11.29 | 11.11 | 11.56 | 11.34 | 11.24 |      83.48 |
| 3             |   11.44 | 10.56 | 13.31 | 11.44 | 11.20 | 11.16 | 11.40 |      80.51 |

The median was 11.4 ms per prompt. The published times include the prompts. draw.io’s Open time is within the allowance, so they don’t affect the score.

## Grades and limits

We added the eight waits for each job in each round, then used the median of the five totals. Each median total is over one second for both editors. We allowed 100 milliseconds per action, or 800 milliseconds per job, before deducting points. For each job we divided the editor’s median by the sum of the faster median and 800 milliseconds. We used 1 for any ratio below 1. The score is 100 divided by the geometric mean of the three ratios.

Leaving out round 1, 2, 3, 4 or 5 in turn gave draw.io 89.93 (B), 89.79 (B), 90.15 (A), 90.00 (A) and 90.03 (A). The range crosses the A line of 90, so this B is right on the edge.

The recorded start of Move and Undo is just before the button or key goes down, while the editors act on the first movement or on the Z key. In a separate uncounted probe that gap was longer for Excalidraw. Taking it off every round would give draw.io 87.87, still a B.

Only draw.io receives a new grade. Excalidraw’s published A comes from the test with tldraw. Lucidchart was outside this comparison. The results cover large grids of rectangles in local web editors. They don’t establish how fast the hosted sites load, how the draw.io desktop app performs, or what to expect from complex diagrams with text and connectors.
