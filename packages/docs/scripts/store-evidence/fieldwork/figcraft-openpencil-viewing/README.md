# FigCraft and OpenPencil viewing a 59-page file · December 27, 2026

Saved evidence. No page uses these times: OpenPencil’s grade on the Figma page comes from that page’s own editing test.

## Setup

One M4 Mac (Mac16,10) with 16 GB of memory, macOS 26.6.2, 1920 × 1080. FigCraft Web 0.20.0 in Chrome 159.0.8154.113 (fresh profile, 1320 × 803 viewport) and the OpenPencil 0.18.0 Mac app. Both opened the same `uswds-design-kit-beta.fig` (SHA-256 `df1c5bfdc6df46e93a2348f529788cba66083d22725198325b2dac352e64bdc8`).

## Swapped page

OpenPencil 0.18.0 can’t open the Color tokens page (“Missing parent property 32:4”). The USWDS components page replaces it in both apps, and zooming runs on Spacing tokens. The zoom times can’t be compared with the Figma and FigCraft test.

## Milliseconds in round order

| Job                         | App        |  Round 1 |  Round 2 |  Round 3 |
| --------------------------- | ---------- | -------: | -------: | -------: |
| Open the file (1 action)    | FigCraft   | 1831.262 | 1820.482 | 1845.135 |
| Open the file (1 action)    | OpenPencil | 2485.737 | 1314.145 | 1304.007 |
| Switch pages (20 actions)   | FigCraft   | 1228.127 | 1250.900 | 1281.412 |
| Switch pages (20 actions)   | OpenPencil | 8358.480 | 7326.399 | 8313.166 |
| Zoom in or out (40 presses) | FigCraft   | 3435.267 | 3308.328 | 3380.334 |
| Zoom in or out (40 presses) | OpenPencil | 3043.632 | 2939.140 | 3047.546 |

FigCraft went first in rounds 1 and 3, OpenPencil in round 2. No round failed or was redone.

## Start and end

- Open starts just before the mouse is released, dragging the file from Finder onto the canvas. FigCraft’s time includes dismissing its import report.
- A page switch starts just before the mouse press on the page row: Typography tokens, Spacing tokens, USWDS components, Start here, five times.
- A zoom starts just before each Cmd+= or Cmd+- press: five cycles of four in and four out.
- Each job ends at the first captured frame that matches the app’s own saved picture of the same state. Times are the sum of the waits after each action, without the pauses between them.

The recordings are on the M4 in `~/Downloads/oss-guides-council/speed-figma15-1227-evidence`.
