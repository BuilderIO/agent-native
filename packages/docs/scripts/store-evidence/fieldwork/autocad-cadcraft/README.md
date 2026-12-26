# AutoCAD and CADCraft speed test

December 25, 2026. We timed AutoCAD 2027 (26.0.119.246, trial version) and CADCraft 0.21.0 on the same MacBook Pro (M5 Pro, 48 GB of memory, macOS 27.2). CADCraft ran in a test version of Chrome with an empty profile.

The drawing is a 28.8 MB DXF file with 300,000 lines, circles, arcs and closed frames on six layers, made by our own script. This test covers that one heavy drawing.

- **Opening:** from pressing Open in the file window until the whole drawing has finished appearing.
- **Zooming out:** from one click on the zoom-to-everything command until the picture has finished changing.
- **Moving:** the waits after each input, added up: select all, choose Move, click a start point and click the target. AutoCAD’s Move sits in a menu, so opening that menu is a fifth input.
- **PDF:** from the last click or Return until the PDF of the moved drawing is completely written.

Each app did every job three times and the middle time counts. [All 24 counted times in milliseconds](runs.csv)

| Job                                               | AutoCAD       | CADCraft     |
| ------------------------------------------------- | ------------- | ------------ |
| Open a drawing with 300,000 objects (28.8 MB DXF) | 1.22 seconds  | 0.97 seconds |
| Zoom out to all 300,000 objects                   | 1.16 seconds  | 0.12 seconds |
| Select and move all 300,000 objects               | 11.05 seconds | 1.97 seconds |
| Export the whole drawing as an A3 PDF             | 1.62 seconds  | 0.47 seconds |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the four results. A job only counts if at least one app needed a second or more.

Scores: CADCraft A (100) and AutoCAD D (32.24). The letters compare these two apps only. [CADCraft, LibreCAD and QCAD Community](../librecad-qcad/README.md) have a separate test on Linux.

## Not counted

We also saved the moved drawing as DXF. Both apps took well under a second, so that job doesn’t count.

| Round | AutoCAD   | CADCraft  |
| ----- | --------- | --------- |
| 1     | 452.07 ms | 643.06 ms |
| 2     | 482.35 ms | 660.16 ms |
| 3     | 633.46 ms | 699.18 ms |

## Details

- A separate reader checked the pictures without seeing the times and confirmed where our timer stopped.
- AutoCAD’s long wait when moving comes after you click the start point: about nine of its eleven seconds. Selecting everything took AutoCAD about half a second and CADCraft one second. We don’t know why the start point takes that long.
- AutoCAD’s toolbar button for Move showed a hint box over the drawing in our first practice, so we used the menu. Opening that menu took under a thousandth of a second. AutoCAD’s grade is the same without it.
- When you zoom out, AutoCAD glides to the new view, which takes most of its 1.2 seconds. CADCraft jumps there in one step. We left that setting as we found it. Even with no time counted for the glide, AutoCAD would still get a D.
- CADCraft didn’t show the whole drawing right after opening. It needed one more click to fit it on screen, and that click is counted. AutoCAD showed the whole drawing at once.
- CADCraft kept working between the steps of the move in round 2, for 1.9 seconds. Including those 1.9 seconds in round 2 would leave the median and both grades unchanged.
- Another program removed files on this Mac until 30 seconds before the first input of CADCraft’s round 2. Other programs’ load stayed inside our limit, so the round counts.
- Our own checks ran during part of opening in both apps, about 8% of the time in AutoCAD and 5% in CADCraft. Taken out, the grades are the same.
- Counted per click instead of per job, with 0.4 seconds free for the move, AutoCAD gets 33.4, still a D.
- With one app 5% faster and the other 5% slower, AutoCAD gets 29.5 or 35.3, still a D, and CADCraft still gets an A.
- Without any one round of either app, AutoCAD gets 31.9 to 32.8. Without any one job, it gets 23.1 to 38.7. Both are always a D.
- No round was thrown out and neither app crashed in a counted round. Before any practice, AutoCAD stopped answering once after we pressed Cancel in its settings. Our own helper was operating it, so we can’t rule out our tool.
- In all three AutoCAD rounds, the zoom test started zoomed in on the part of the drawing just above the one we planned. We didn’t measure whether that changes the time.
- The window list was recorded only at the start of the test in each round, not throughout.
