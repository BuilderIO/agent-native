# VectorCraft and SVG-Edit speed test

December 24, 2026. We timed three jobs in Chrome from a small server on the same Mac in VectorCraft 0.25.3 (web edition) and SVG-Edit 7.5.0, taking turns on a Mac mini with an M4 chip, 10 cores and 16 GB, running macOS 26.6.2 and Chrome 159.

We timed three separate jobs on a 35 MB map, each on a fresh copy: opening it, turning one island black and saving the map as an SVG. We always clicked visible commands and didn’t time starting the apps. We also grouped one island on the map. That took under a second in both apps, so it doesn’t count. Five rounds per app per job, no round thrown out, [all 30 counted times in milliseconds](runs.csv). The grouping rounds are not in that file. The times below are medians.

The file is `sound.svg` (34,974,677 bytes), a generated map of islands, 8,100 × 5,400, with 19,529 irregular patches of 112 points each and four square corner marks: 2,187,264 points in all. This map has far more detail than a typical logo or icon. The saved copy has the original colors.

- **Opening:** from the first menu click through fitting the map to the window, selecting one patch and clearing the selection. SVG-Edit needs two clicks to fit the map. VectorCraft fits it by itself. We opened the test map, then a different map. Only the final opening of the test map counted.
- **Changing the color:** from dragging a selection around the island through changing its fill, deselecting, selecting one changed patch and clearing it.
- **Saving:** from the first click on the save menu through the options to the last change to the file. The two seconds we wait to be sure the file is finished, and reopening it to check the edits, aren’t in the time.

Median times:

| Job                                   | VectorCraft | SVG-Edit    |
| ------------------------------------- | ----------- | ----------- |
| Open a 35 MB map with 19,533 shapes   | 3.5 seconds | 4.6 seconds |
| Turn one island black on a 35 MB map  | 1.1 seconds | 1.3 seconds |
| Save 19,533 shapes as an editable SVG | 1.7 seconds | 2.3 seconds |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

Scores: VectorCraft A (100), SVG-Edit B (80.895, shown rounded). SVG-Edit’s B is a close call. Leave out one of VectorCraft’s three slower rounds and it drops to a C. We give every job a tenth of a second of leeway. Counted for each click instead, SVG-Edit would get an A (90). The letters compare these two apps only. VectorCraft was faster at opening and at saving. We couldn’t tell which app was faster at turning the island black.

The Mac’s system log still shows the logins during all five rounds, and their times fit the test’s own commands and its background job, but it no longer shows who made them.
