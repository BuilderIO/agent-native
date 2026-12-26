# draw.io and Excalidraw on eight seating charts

December 26, 2026. draw.io scored 90.01, just above the cutoff of 90 for an A. Excalidraw was faster at all three jobs. Only Undo exceeded our allowance for small differences.

| Job across eight charts | draw.io median (ms) | Excalidraw median (ms) |
| ----------------------- | ------------------: | ---------------------: |
| Open                    |            2529.209 |               2280.305 |
| Move all seats          |            2573.632 |               2185.267 |
| Undo                    |            2969.562 |               1365.732 |

[Every round and all 144 waits](runs.csv) are in milliseconds. Each row gives the total for one job in one round and its eight individual waits. The CSV and page data retain the full precision of the timer and the sums in chart order. The table above rounds the medians to three decimal places.

## Editors and setup

We ran the full [draw.io 33.0.9 web editor](https://github.com/jgraph/drawio/releases/tag/v33.0.9) from the maker’s public release (commit `cdf72adce764bcc945fab900b1213df3013418ec`). We served its `src/main/webapp` directory unchanged and loaded a normal uncompressed `.drawio` file through its embedded editor. We used [Excalidraw 0.18.1](https://www.npmjs.com/package/@excalidraw/excalidraw/v/0.18.1) in a production build with React 19.2.7, passing the equivalent native elements to the editor as initial data.

Each editor ran inside a local test page in headless Google Chrome 159.0.8154.113 on the same Mac mini with an Apple M4, 10 CPU cores, 16 GB of memory and macOS 26.6.2. We used a 1,600 by 1,000 pixel viewport, light mode, device scale 1 and 100% zoom. The pages and assets came from a local server. Chrome blocked outside connections. We used no accounts, cloud storage or collaboration.

## The charts

We fixed the size before practice using the layout from our [earlier seating chart test](../tldraw-excalidraw/README.md). We measured both editors again. Each chart had 72 columns and 45 rows of separate rectangles. Starting at (320, 200), we spaced them evenly over 960 by 600 pixels. A seat filled 65% of the width and height of its cell. The fill and one-pixel border were both blue (`#1971c2`) or red (`#e03131`). For chart number s from 1 to 8, counting columns x and rows y from zero, we used red where `y = 2s` or `x + 2y + 3s` was divisible by 17. The other seats were blue.

The first setup picture clipped some seats behind the right panel in draw.io. Before practice we used the editor’s scroll option to account for its left and top panels (232 and 68 pixels). The entire grid then appeared in the same place in both editors. draw.io aligned its one-pixel SVG strokes to half-pixel coordinates. We checked the geometry, colors and seat IDs in each editor as well as the pictures.

## Rounds and timing

Our first practice stopped when the runner closed Chrome on a request to confirm leaving a draw.io chart, even after Undo. We kept that attempt, changed the runner to confirm leaving the disposable chart automatically and repeated the whole practice in both editors. Neither practice counts. The three counted rounds started with Excalidraw, draw.io and Excalidraw in that order. Each editor’s turn began in a fresh signed-out browser profile with an untimed warmup on a separate chart of 60 seats. We opened, moved and undid on section 1, then repeated the same steps on sections 2 through 8.

- **Open** began just before navigating to the next chart in the same tab. This included loading the local page, editor and chart. We checked the entire new grid, including the new red row and diagonals.
- **Move** began on mouse down after selecting all the seats outside the timed interval. We dragged the selection 48 pixels right and 32 down and released. All 3,240 seats had to move together.
- **Undo** began when we sent Command-Z. Every seat had to return to its original position.

We recorded Chrome’s frames and the editor page’s animation callbacks. We took the first frame in the final uninterrupted sequence showing the finished drawing, checked against two later stills at least two seconds apart. We counted through the second callback after that frame. If a freeze longer than a second began during the following two seconds, we counted through recovery and checked again. Time spent confirming a result added no wait by itself.

We checked the 144 end pictures before reading the times. We inspected each distinct grid and checked that repeat images matched exactly. We checked every seat’s color and position, the gaps, the count of selected seats after the move and Undo, and each editor’s shape data. All three rounds counted.

The embedded draw.io editor still flags an edited chart as modified after Undo. Our Excalidraw page has no such warning. The draw.io opening times include 21 automatic confirmations, on charts 2 through 8 in each round. The original log counted these prompts without recording their duration. In three separate passes on the same machine we measured from Chrome reporting the prompt to Chrome reporting the next page request. This includes the automatic response, with no human reaction time.

| Separate pass | Chart 2 |     3 |     4 |     5 |     6 |     7 |     8 | Total (ms) |
| ------------- | ------: | ----: | ----: | ----: | ----: | ----: | ----: | ---------: |
| 1             |   14.99 |  9.64 |  9.78 | 12.12 | 11.64 | 11.45 | 10.21 |      79.82 |
| 2             |   15.42 | 11.52 | 11.29 | 11.11 | 11.56 | 11.34 | 11.24 |      83.48 |
| 3             |   11.44 | 10.56 | 13.31 | 11.44 | 11.20 | 11.16 | 11.40 |      80.51 |

The median was 11.4 ms per prompt. Subtracting each pass’s total from the corresponding draw.io opening total as a check gave the same score of 90.01. The published times include the prompts.

## Grades and limits

We added the eight waits for each job in each round, then used the median of the three totals. We required at least one editor to take a second or longer by median for each job, both with all rounds and with each paired round left out in turn. We allowed 100 milliseconds per action, or 800 milliseconds per job, before deducting points. For each job we divided the editor’s median by the sum of the faster median and 800 milliseconds. We used 1 for any ratio below 1. The score is 100 divided by the geometric mean of the three ratios.

Leaving out round 1, 2 or 3 in turn gave draw.io 89.90 (B), 92.95 (A) and 92.71 (A). That makes its A a close call. Excalidraw took about 0.4 seconds to undo the moves on charts 2 and 3 in the first round, compared with about 0.15 to 0.18 seconds on the other charts. We kept both slower waits.

Only draw.io receives a new grade. Excalidraw’s published A comes from the test with tldraw. Lucidchart was outside this comparison. The results cover large grids of rectangles in local web editors. They don’t establish how fast the hosted sites load, how the draw.io desktop app performs, or what to expect from complex diagrams with text and connectors.
