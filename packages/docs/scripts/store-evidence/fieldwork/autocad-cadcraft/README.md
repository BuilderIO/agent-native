# AutoCAD, CADCraft, LibreCAD and QCAD speed test, Dec 28, 2026

| App            | Job                                               | Round 1 | Round 2 | Round 3 |
| -------------- | ------------------------------------------------- | ------: | ------: | ------: |
| AutoCAD        | Open a drawing with 300,000 objects (28.8 MB DXF) |    1239 |    1256 |    1241 |
| AutoCAD        | Zoom out to all 300,000 objects                   |     809 |     809 |     819 |
| AutoCAD        | Select and move all 300,000 objects               |  9915.6 |  9757.9 | 10355.4 |
| AutoCAD        | Export the whole drawing as an A3 PDF             |    1722 |    1664 |    1695 |
| CADCraft       | Open a drawing with 300,000 objects (28.8 MB DXF) |  1179.3 |  1194.8 |  1184.3 |
| CADCraft       | Zoom out to all 300,000 objects                   |   133.5 |   127.5 |   137.5 |
| CADCraft       | Select and move all 300,000 objects               |  2381.1 |  2496.4 |  2484.7 |
| CADCraft       | Export the whole drawing as an A3 PDF             |   487.6 |   504.2 |   503.1 |
| LibreCAD       | Open a drawing with 300,000 objects (28.8 MB DXF) |  1482.8 |  1496.9 |  1432.7 |
| LibreCAD       | Zoom out to all 300,000 objects                   |   248.8 |   232.6 |   246.5 |
| LibreCAD       | Select and move all 300,000 objects               |  1593.8 |  1559.6 |  1549.1 |
| LibreCAD       | Export the whole drawing as an A3 PDF             |  1345.6 |  1329.9 |  1328.3 |
| QCAD Community | Open a drawing with 300,000 objects (28.8 MB DXF) |  3390.7 |  3623.3 |  3433.6 |
| QCAD Community | Zoom out to all 300,000 objects                   |   828.4 |   838.1 |   828.3 |
| QCAD Community | Select and move all 300,000 objects               |  5559.1 |  5434.3 |  5668.3 |
| QCAD Community | Export the whole drawing as an A3 PDF             |  6007.4 |  6188.0 |  6034.9 |

Times are in milliseconds. Scores: CADCraft B (87.4), LibreCAD C (73.2), AutoCAD D (39.1), QCAD Community D (22.4). Zooming is left out because every median was under a second.

On December 28, 2026 we timed all four apps on one MacBook Pro (M5 Pro, 48 GB of memory, macOS 27.2): AutoCAD 2027 (26.0.119.246, trial version), CADCraft 0.21.0 in Chrome with an empty profile, LibreCAD 2.2.1.7 and QCAD Community 3.33.1 (its maker’s download with the trial add-ons removed). The drawing is a 28.8 MB DXF file with 300,000 lines, circles, arcs and closed frames on six layers, made by our own script. Each app did every job three times and the middle time counts. Each app gets a tenth of a second per job without a deduction. The clock runs from the last click or Return until the result is complete and readable on screen and any menu or dialog has closed, or, for the PDF, until the file stops growing. We don’t count scroll bars fading, blinking cursors, pop-up hints or changes too faint to see.

Opening runs from pressing Return in the file window until the whole drawing appears. LibreCAD needed one more click to fit it on screen, and that click is counted. For moving, we add up the waits after each step: select everything, choose Move, click a start point, click the target and, in LibreCAD and QCAD, confirm. The move is smaller than a screen pixel, so QCAD’s last step ends when its dialog has closed. The PDF is one A3 page showing the whole drawing. Zooming out took under a second in every app, so it doesn’t count.

Most of AutoCAD’s wait when moving comes after the start point is clicked, about eight seconds, while it redraws the drawing band by band. We typed AutoCAD’s commands and turned off its typing box, object snaps and hover tips. LibreCAD, QCAD and CADCraft took turns going first. AutoCAD ran afterwards, alternating with CADCraft, whose times stayed within 15% of its earlier ones. One QCAD move was confirmed before its window had closed, so we replaced it with an extra round. Other programs kept the Mac busy during one CADCraft PDF and that extra QCAD round. The results cover one large drawing on a Mac.

CADCraft, LibreCAD and QCAD order: round 1 LibreCAD, QCAD, CADCraft; round 2 QCAD, CADCraft, LibreCAD; round 3 CADCraft, LibreCAD, QCAD. AutoCAD then alternated with CADCraft control rounds (open 1185, move 2460, PDF 488 ms medians). Practice rounds are left out. QCAD's first round 3 move was replaced: its OK button was read while the window was still on screen. Saving as DXF wasn't timed. LibreCAD and QCAD settings were reset each round; AutoCAD's DYNMODE, OSMODE and ROLLOVERTIPS were 0 during the test and restored afterwards. AutoCAD commands: open with Cmd+O, path and Return; ZOOM W and two clicks, then ZOOM E; Cmd+A, MOVE, base point, target; Cmd+P with A3 landscape, Extents, centred, Save as PDF. The PDFs show the same drawing and differ in margins and line weight.

## Second correction, Dec 30, 2026

We now use one end rule for every speed test: the clock stops when the result is complete and readable on screen. Menus and dialogs closing, and dimming or shading that comes with them, count. Scroll bar fades, cursor blinks, pop-up hints and highlight fades on content already there don’t. We looked at what changed in the last steps of every job again, and a second reader did the same without seeing our times and got the same figures.

This changed AutoCAD’s move (before: 9924, 9766, 10355 ms), LibreCAD’s opening (before: 2149.4, 2155.3, 2099.4) and move (before: 1710.5, 1667.9, 1674.1), and QCAD’s opening (before: 3674.1, 3889.9, 3725.3). Scores before: CADCraft B (89.4), LibreCAD C (64.7), AutoCAD D (39.9), QCAD Community D (20.1). No letter changed.

QCAD’s move also changed (before: 7533.6, 7409.3, 7643 ms; score 20.2 with them). The move is smaller than a screen pixel, so its last step ends when the dialog has closed. The old times were higher mainly because of fading scroll bars. The section below describes the earlier correction.

## Correction, Dec 30, 2026

The timer ended a step at the last frame where at least 64 pixels differed from the previous accepted frame, however faintly. We recomputed the end of every step from the saved frames with the same 64-pixel minimum, counting a pixel only when a colour channel moved by more than 8 of 255. Only LibreCAD's move times changed. A second reader recomputed the frames without seeing these results and got the same times. Counting a single changed pixel instead of 64 gives a LibreCAD median of 1692.9 ms and CADCraft B (89.7). Published before: 1752.1, 1701.3 and 1715.8 ms. Scores before: CADCraft A (90.1), AutoCAD D (40.2), QCAD Community D (20.3); LibreCAD stayed C (64.7). CADCraft is B at thresholds of 4 (89.7), 8 (89.4) and 16 (89.8). One QCAD move (round 1) recomputes to 7534.0 ms from its steps against 7533.6 recorded; no step end moved, so the recorded time stays.

## Earlier test, Dec 25, 2026 (no longer graded)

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

### Not counted

We also saved the moved drawing as DXF. Both apps took well under a second, so that job doesn’t count.

| Round | AutoCAD   | CADCraft  |
| ----- | --------- | --------- |
| 1     | 452.07 ms | 643.06 ms |
| 2     | 482.35 ms | 660.16 ms |
| 3     | 633.46 ms | 699.18 ms |

### Details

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
