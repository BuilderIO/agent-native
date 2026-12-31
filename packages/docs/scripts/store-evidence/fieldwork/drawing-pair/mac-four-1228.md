# Drawing apps on one Mac, December 28, 2026

Adobe Illustrator 31.0.1, Inkscape 1.4.3 (33103), VectorCraft web 0.25.3 and SVG-Edit 7.5.0 on one Mac mini: Apple M4, 16 GB, macOS 26.6.2, Chrome 159.0.8154.113. These results set the grades on the site.

Test file: sound.svg, 34,974,677 bytes, SHA-256 `f59d71dd06ae20fd95e754388d3f471ed5893dafbd018ff757197aef1584b248`, an 8100 × 5400 map with 19,533 shapes. inlet.svg was the warm-up open. Every counted save held 19,533 shapes in their original colors.

## What counts

Only the timed clicks and drags of each job count, added up. Waits between steps and typing names or paths don't.

- **Counted:** the last screen change inside the step's watched area: menus and dialogs, or the map for drawing steps. Side panels, toolbars and the status bar are left out. The final save step ends when the saved file is complete on disk. These set the grades.
- **Raw:** the last screen change anywhere below the menu bar. Shown for comparison.

## Counted seconds

| App               | Job              | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 | Median |
| ----------------- | ---------------- | ------- | ------- | ------- | ------- | ------- | ------ |
| Adobe Illustrator | Open             | 7.70    | 4.07    | 4.12    | 7.85    | 7.79    | 7.70   |
| Adobe Illustrator | Recolor to black | 1.87    | 1.87    | 1.90    | 2.00    | 1.94    | 1.90   |
| Adobe Illustrator | Save as SVG      | 2.52    | 2.58    | 2.52    | 3.40    | 2.52    | 2.52   |
| Inkscape          | Open             | 4.46    | 4.53    | 4.59    | 4.49    | –       | 4.51   |
| Inkscape          | Recolor to black | 3.14    | 2.78    | 3.15    | –       | –       | 3.14   |
| Inkscape          | Save as SVG      | 2.79    | 2.80    | 2.84    | 2.79    | –       | 2.79   |
| VectorCraft       | Open             | 4.01    | 4.00    | 4.12    | 4.05    | 4.17    | 4.05   |
| VectorCraft       | Recolor to black | 1.13    | 1.16    | 1.11    | 1.16    | 1.10    | 1.13   |
| VectorCraft       | Save as SVG      | 1.29    | 1.38    | 1.39    | 1.32    | 1.32    | 1.32   |
| SVG-Edit          | Open             | 6.57    | 6.69    | 6.69    | 6.69    | 6.75    | 6.69   |
| SVG-Edit          | Recolor to black | 1.35    | 1.36    | 1.38    | 1.35    | 1.36    | 1.36   |
| SVG-Edit          | Save as SVG      | 2.55    | 2.63    | 2.62    | 2.71    | 2.64    | 2.63   |

## Raw seconds

| App               | Job              | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 | Median |
| ----------------- | ---------------- | ------- | ------- | ------- | ------- | ------- | ------ |
| Adobe Illustrator | Open             | 8.23    | 4.53    | 4.54    | 8.23    | 8.17    | 8.17   |
| Adobe Illustrator | Recolor to black | 2.77    | 2.58    | 2.78    | 2.74    | 2.74    | 2.74   |
| Adobe Illustrator | Save as SVG      | 2.11    | 2.17    | 2.13    | 2.98    | 2.10    | 2.13   |
| Inkscape          | Open             | 4.49    | 4.54    | 4.60    | 4.59    | –       | 4.56   |
| Inkscape          | Recolor to black | 4.66    | 4.23    | 4.66    | –       | –       | 4.66   |
| Inkscape          | Save as SVG      | 3.43    | 3.38    | 3.48    | 3.42    | –       | 3.42   |
| VectorCraft       | Open             | 9.88    | 9.86    | 9.99    | 9.83    | 9.82    | 9.86   |
| VectorCraft       | Recolor to black | 9.11    | 9.26    | 9.12    | 8.87    | 8.59    | 9.11   |
| VectorCraft       | Save as SVG      | 1.66    | 1.71    | 1.67    | 1.64    | 1.67    | 1.67   |
| SVG-Edit          | Open             | 7.20    | 7.32    | 7.30    | 7.32    | 7.36    | 7.32   |
| SVG-Edit          | Recolor to black | 1.35    | 1.36    | 1.38    | 1.35    | 1.35    | 1.35   |
| SVG-Edit          | Save as SVG      | 3.99    | 3.99    | 3.99    | 4.06    | 4.02    | 3.99   |

## Runs and faults

- Round 1 was rerun for all four apps after Illustrator crashed (Snapomatic plug-in). SVG-Edit's first rerun wasn't timed because of a storage notice, so its round 1 is a second rerun.
- Round 4's opening was rerun for all four after the same Illustrator crash. Illustrator quit in 2 of 7 counted-session openings.
- Round 4's recoloring was rerun twice after our own driver crashed on VectorCraft and missed a drag in Inkscape.
- Inkscape's window wasn't full width in the last recolor rerun and in round 5 (our script), so it has four rounds for opening and saving and three for recoloring.
- Illustrator's open time is being rechecked.
- VectorCraft showed "Saving recovery data failed: browser storage is full or turned off" on the large map.

## Can you keep working? Busy and idle check

Run on the same Mac after the timed rounds. The rule was fixed before anyone saw a result: right after each app's open and recolor, select another shape and then zoom. If both respond within 1 second of the same actions on a still screen (30 seconds with no change to the map), the counted time stands. Otherwise the job runs until the app responds, less the idle time.

The click went 112–115 ms after the counted change. Each cell is busy click / busy zoom / idle click / idle zoom, in milliseconds from input to visible effect.

| App and job          | Try 1         | Try 2          | Try 3          | Median busy minus idle (click, zoom) |
| -------------------- | ------------- | -------------- | -------------- | ------------------------------------ |
| Illustrator, open    | 35/53/76/85   | 18/48/64/104   | 19/48/74/87    | -55, -39                             |
| Illustrator, recolor | 20/85/82/95   | 21/66/46/82    | 20/65/50/65    | -30, -16                             |
| Inkscape, open       | 435/97/119/68 | 304/82/104/66  | 453/77/112/61  | 323, 16                              |
| Inkscape, recolor    | 70/95/106/75  | 69/61/100/53   | 88/96/79/66    | -30, 29                              |
| VectorCraft, open    | 36/715/83/84  | 36/732/71/66   | 37/711/97/62   | -47, 649                             |
| VectorCraft, recolor | 37/95/75/67   | 37/89/80/83    | 37/99/85/112   | -43, 12                              |
| SVG-Edit, open       | 87/114/90/99  | 102/98/127/97  | 103/114/102/94 | 0, 17                                |
| SVG-Edit, recolor    | 86/133/124/99 | 87/114/109/108 | 87/113/88/109  | -22, 6                               |

The largest median difference was 649 ms (VectorCraft's zoom after opening), so every counted time stands.

- The click's first visible effect may be a hover highlight rather than the selection.
- One Inkscape try was rerun because its window opened at half width and the map never loaded.
- The inputs arrived before VectorCraft's failed recovery save appeared, so they don't measure input during that save.

## VectorCraft's recovery save

VectorCraft keeps recovery data in Chrome's localStorage for its site, which held about 5,234,375 characters before `QuotaExceededError` in both the timed profile and a fresh normal one (not private, no site data blocked, 32 GB free). The test map doesn't fit, so the status bar reports "Saving recovery data for sound.svg failed: browser storage is full or turned off". There was no rerun of the timed rounds.

December 30, the makers’ own web build of 0.25.3 in Chrome: after a reload or a closed tab the drawing didn’t reopen and nothing warned. Coming straight back, or 4 minutes after the last save, it offered nothing. About 7 minutes later it offered Recover Unsaved Work, which brought the drawing back. A drawing open for 12 seconds left no copy.
