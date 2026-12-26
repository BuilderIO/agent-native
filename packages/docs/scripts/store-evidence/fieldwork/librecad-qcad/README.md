# CADCraft, LibreCAD and QCAD Community speed test on Linux

December 26, 2026. We ran each job three times on one Ubuntu 24.04 cloud computer with 16 virtual CPUs and an NVIDIA L4. We built LibreCAD 2.2.1.7 and QCAD Community 3.33.1 from their makers’ public code. Both used Qt 5.15.13. We ran CADCraft 0.21.0 in Chrome for Testing 159.0.8154.112 on the same machine.

The drawing is the same 28.8 MB DXF with 300,000 objects on six layers that we used for [AutoCAD and CADCraft](../autocad-cadcraft/README.md) on a Mac. SHA-256: `eec38d59ecfe9f074bb4b65fbbe713e3bc58d954f9a7bdc250147aad33ab08e8`. This test covers that one large drawing.

- **Opening:** until the whole drawing appears, including LibreCAD’s extra Zoom Auto command. QCAD and CADCraft showed the whole drawing on opening.
- **Fitting:** four waits to fit the drawing on screen from close-ups, added up.
- **Moving:** the waits to select everything, choose Move, enter the start and end points and confirm, added up, including opening LibreCAD’s menu. We moved everything 420 units right and 297 up.

We timed the last visible change after each command. All nine app rounds counted and the middle time counts. [All 27 counted times in milliseconds](runs.csv)

| Job                                   | CADCraft     | LibreCAD     | QCAD Community |
| ------------------------------------- | ------------ | ------------ | -------------- |
| Open the whole 300,000-object drawing | 3.43 seconds | 4.94 seconds | 25.79 seconds  |
| Fit the drawing on screen four times  | 1.57 seconds | 3.99 seconds | 2.10 seconds   |
| Move all 300,000 objects              | 7.02 seconds | 4.43 seconds | 115.83 seconds |

For each job, we divide an app’s median by the fastest of the three medians plus a tenth of a second for each action. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

Scores: CADCraft B (86.42), LibreCAD C (70.58) and QCAD Community D (17.10).

CADCraft gets a B here and an A on its own page. We tested CADCraft on Linux in Chrome for Testing against LibreCAD and QCAD Community. On the Mac we tested it against AutoCAD, so the two grades aren’t comparable.

## Details

- The order was QCAD, LibreCAD, CADCraft in round 1, LibreCAD, CADCraft, QCAD in round 2 and CADCraft, QCAD, LibreCAD in round 3.
- To build QCAD with Qt 5.15.13, we pointed the build at the maker’s 5.15.8 script bindings under that version’s name. We edited no tracked source files.
- A QCAD 27.1 compatibility build for Qt 5 crashed on closing during setup. It never counted.
- The timer sampled the screen, sleeping about 16 ms between captures, and looked for changes of at least 64 pixels. The picture then had to hold for 3 seconds, which isn’t counted.
