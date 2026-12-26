# tldraw and Excalidraw on eight large seating charts

December 26, 2026. Both editors scored 100 (A). Excalidraw opened the charts sooner. tldraw moved the seats and undid the moves sooner. Even the biggest gap between the median totals worked out to just 72 milliseconds per chart.

| Job across eight charts | tldraw median (ms) | Excalidraw median (ms) |
| ----------------------- | -----------------: | ---------------------: |
| Open                    |           2465.734 |               1988.321 |
| Move all seats          |           1555.804 |               2131.869 |
| Undo                    |            942.237 |               1338.813 |

[Every round and all 144 waits](runs.csv) are in milliseconds. Each row gives the total for one job in one round, followed by the eight individual waits. We added the waits before rounding to three decimal places, so the displayed parts can differ slightly from the total.

## Setup

We embedded the full editors from [tldraw 5.7.0](https://www.npmjs.com/package/tldraw/v/5.7.0) and [Excalidraw 0.18.1](https://www.npmjs.com/package/@excalidraw/excalidraw/v/0.18.1) in separate production builds of a React 19.2.7 test page. We served both locally and blocked outside requests. We used headless Chrome 159.0.8154.113 on one rented Mac mini with an Apple M4, 10 CPU cores, 16 GB of memory and macOS 26.6.2. The viewport was 1,600 by 1,000 pixels at 100% zoom and a device scale of 1.

Each editor started its turn with a fresh signed-out browser profile and an untimed 60-seat chart. Excalidraw went first in rounds 1 and 3, tldraw in round 2. Within each turn we opened, moved and undid on chart 1, then repeated those steps on charts 2 through 8. Each job’s total includes only the eight waits for that action.

## Charts and practice

Each chart had 72 columns and 45 rows of separate rectangles. Starting at (320, 200), we spaced them evenly over 960 by 600 pixels and made each seat 65% of its cell’s width and height. For chart number s from 1 to 8, with columns x and rows y starting at zero, a seat was red if `y = 2s` or `x + 2y + 3s` was divisible by 17. The other seats were blue. We prepared the same layout in each editor’s own format before timing. We passed a document snapshot to tldraw and initial data to Excalidraw. Their fills and selection outlines look different.

We set the practice sizes in advance at 1,000, 1,960, 3,240 and 3,920 seats. We chose the first size where both editors finished correctly and each job took at least 1.3 seconds in at least one editor across eight charts. The first two sizes fell short. At 1,960 seats our check for white gaps mistook purple selection outlines for an error. We kept the failed practice, allowed those outlines on selected seats and repeated that size from scratch in both editors. We chose 3,240 seats and checked all 48 practice results before counting. No practice times enter the grades.

## When the clock ran

- **Open** started just before navigating to the next local page in the same tab and included loading the editor and the chart. The whole grid had to appear with the new red row and diagonals.
- **Move** started on mouse down after we selected all seats outside the timed interval. We dragged every seat 48 pixels right and 32 down and released. The entire grid had to move without any change in zoom or camera position.
- **Undo** started when we sent Command-Z. All seats had to return to their original positions and stay selected.

We recorded Chrome’s frames and the page’s animation callbacks. We found the first frame in the final uninterrupted sequence showing the finished drawing, checked against two later stills at least two seconds apart. We counted through the second callback after that frame. If a freeze longer than a second began in the next two seconds, we included the wait until recovery and checked again. Waiting to confirm the result added no time on its own.

We checked each seat’s color in the picture and checked counts, IDs, positions, sizes and selection in the editors. We inspected the results before opening the times. A second AI reader saw all 144 final pictures without app names or times, including enlarged details of each red row, and found no errors. All three paired rounds counted. We discarded no measured runs.

## Scoring and limits

Before practice we set an allowance of 100 milliseconds per action. For each job we took the median of three totals. A job counts if at least one editor’s median reaches one second. Both editors get full credit up to the faster median plus 800 milliseconds for eight actions. All three jobs qualified and all gaps were within that allowance. Dropping any one paired round leaves every job eligible, both scores at 100 and the same editor faster on each job.

The results cover large grids of rectangles in locally embedded editors. They don’t predict website load times, importing files, freehand drawing, collaboration or performance on small sketches. We didn’t time AFFiNE.
