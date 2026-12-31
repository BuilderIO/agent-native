# Drawing apps on one Mac, December 30, 2026

Adobe Illustrator 31.0.1, Inkscape 1.4.3 (33103), VectorCraft web 0.25.3 and SVG-Edit 7.5.0 on one Mac mini: Apple M4, 16 GB, macOS 26.6.2, Chrome 159. It is a different Mac from the [December 28 test](mac-four-1228.md). These results set the grades on the site.

Same test file and jobs as December 28: sound.svg, 34,974,677 bytes, SHA-256 `f59d71dd06ae20fd95e754388d3f471ed5893dafbd018ff757197aef1584b248`. Five rounds of all three jobs for all four apps in one session, the starting app rotated (Illustrator started rounds 1 and 5). All 20 runs counted, the longest gap between recorded frames was 33.3 ms, and all 20 saved files passed the shape and color check. Illustrator did not crash.

## What counts

The timed clicks and drags of each job, added up. AI readers, who had not seen the times or scores, picked from the recorded frames the first one where each step's result was complete, under an end rule fixed before the test: new or moving content and selection handles count; scrollbar fades, tooltips and cursor blink do not. Saving ends when the finished file is first seen. Every click is timed from the moment the mouse button goes down. Drags are timed from release.

For opening the map, the drag, selecting, clearing and closing Illustrator's Fill panel, two readers saw only the map area published on December 28 (x 170, y 115, 1350 by 825 pixels), the same for all four apps, and any part of a side panel inside it did not count. They agreed on all 145 steps. Every other step, including fit to window and filling black, was read once from the whole screen. On fit to window and filling black, every end was already a change inside that area.

## Seconds, as graded

| App               | Job              | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 | Median |
| ----------------- | ---------------- | ------- | ------- | ------- | ------- | ------- | ------ |
| Adobe Illustrator | Open             | 3.59    | 3.57    | 3.61    | 3.63    | 3.58    | 3.59   |
| Adobe Illustrator | Recolor to black | 1.69    | 1.67    | 1.58    | 1.73    | 1.65    | 1.67   |
| Adobe Illustrator | Save as SVG      | 3.21    | 3.21    | 3.22    | 3.24    | 3.22    | 3.22   |
| Inkscape          | Open             | 4.09    | 4.02    | 4.14    | 4.20    | 4.19    | 4.14   |
| Inkscape          | Recolor to black | 2.79    | 2.19    | 2.79    | 2.78    | 2.76    | 2.78   |
| Inkscape          | Save as SVG      | 2.44    | 2.34    | 2.47    | 2.46    | 2.43    | 2.44   |
| VectorCraft       | Open             | 3.63    | 3.71    | 3.90    | 3.88    | 3.77    | 3.77   |
| VectorCraft       | Recolor to black | 1.05    | 1.06    | 1.08    | 1.06    | 1.03    | 1.06   |
| VectorCraft       | Save as SVG      | 1.33    | 1.30    | 1.33    | 1.27    | 1.27    | 1.30   |
| SVG-Edit          | Open             | 4.52    | 4.57    | 4.60    | 4.69    | 4.64    | 4.60   |
| SVG-Edit          | Recolor to black | 0.96    | 0.97    | 0.94    | 0.91    | 0.97    | 0.96   |
| SVG-Edit          | Save as SVG      | 2.53    | 2.56    | 2.55    | 2.54    | 2.56    | 2.55   |

| App         | Speed  | Overall |
| ----------- | ------ | ------- |
| VectorCraft | A 99.3 | B 78.7  |
| Illustrator | C 65.2 | B 78.3  |
| Inkscape    | C 58.0 | C 63.6  |
| SVG-Edit    | B 76.1 | C 54.1  |

SVG-Edit's Speed B is close to the line. It holds when any one round is left out.

A winner is named for a job only when its lead is at least 5%, holds with any one round left out and holds with the button hold taken off. Only VectorCraft at saving passes. Illustrator opened 5.1% sooner than VectorCraft, but 4.3% with one round left out. SVG-Edit recolored 9.7% sooner than VectorCraft, but 0.3% with the hold taken off.

## With the button hold taken off

Our script holds the mouse button down for a short moment on each click. Here the measured hold (41 to 45 ms) is taken off every click where the app acts when the button is released. The menu titles of Illustrator and Inkscape were not checked and are treated as acting on press. SVG-Edit's Speed is then C. No other letter differs from the graded table.

| App               | Job              | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 | Median |
| ----------------- | ---------------- | ------- | ------- | ------- | ------- | ------- | ------ |
| Adobe Illustrator | Open             | 3.38    | 3.35    | 3.39    | 3.41    | 3.37    | 3.38   |
| Adobe Illustrator | Recolor to black | 1.47    | 1.45    | 1.35    | 1.51    | 1.44    | 1.45   |
| Adobe Illustrator | Save as SVG      | 3.08    | 3.08    | 3.09    | 3.11    | 3.09    | 3.09   |
| Inkscape          | Open             | 3.91    | 3.85    | 3.97    | 4.01    | 4.01    | 3.97   |
| Inkscape          | Recolor to black | 2.61    | 2.01    | 2.62    | 2.60    | 2.58    | 2.60   |
| Inkscape          | Save as SVG      | 2.36    | 2.26    | 2.38    | 2.37    | 2.35    | 2.36   |
| VectorCraft       | Open             | 3.50    | 3.58    | 3.77    | 3.76    | 3.65    | 3.65   |
| VectorCraft       | Recolor to black | 0.87    | 0.88    | 0.90    | 0.89    | 0.86    | 0.88   |
| VectorCraft       | Save as SVG      | 1.15    | 1.13    | 1.16    | 1.09    | 1.10    | 1.13   |
| SVG-Edit          | Open             | 4.25    | 4.31    | 4.33    | 4.42    | 4.38    | 4.33   |
| SVG-Edit          | Recolor to black | 0.87    | 0.88    | 0.85    | 0.82    | 0.88    | 0.87   |
| SVG-Edit          | Save as SVG      | 2.44    | 2.47    | 2.47    | 2.45    | 2.47    | 2.47   |

| App         | Speed  | Overall |
| ----------- | ------ | ------- |
| VectorCraft | A 98.4 | B 78.5  |
| Illustrator | C 64.3 | B 78.1  |
| Inkscape    | C 55.4 | C 63.0  |
| SVG-Edit    | C 73.6 | C 53.6  |

## Changed after seeing the times

- The first reading gave no area, so side panels could end a step. It gave Speed VectorCraft A 100.0, SVG-Edit B 77.4, Inkscape C 59.3, Illustrator C 56.6, and Overall VectorCraft B 78.9, Illustrator B 76.2, Inkscape C 63.9, SVG-Edit C 54.3. We then restated the December 28 area and had those 145 steps read again. That choice rests on the page's published rule for map steps, not on any grade. At the time we believed side panels had moved Illustrator's Overall letter. That was a mistake in our scoring script, which counted Compatibility for Illustrator although the site leaves it out: with side panels counted or not, its Overall is B.
- We also redrew per-app areas on December 30 after seeing times. They were not used.
- SVG-Edit's map reaches beyond the December 28 area. The only later changes we found outside it were its two scrollbars fading after fit to window, which the end rule ignores. Counting them would make SVG-Edit's Speed C 72.8.

## Checks

- The December 28 check of selecting and zooming right after opening and recoloring was not repeated.
- VectorCraft's recovery after a reload was checked separately; see the [December 28 record](mac-four-1228.md#vectorcrafts-recovery-save).
- Several times differ a lot from December 28. We did not find out why.
