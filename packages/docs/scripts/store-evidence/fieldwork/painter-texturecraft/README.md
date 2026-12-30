# Substance 3D Painter and TextureCraft on a Mac

**TextureCraft created a project and baked its maps sooner than Substance 3D Painter.** Painter exported the textures in about half the time.

We ran the Mac apps of Substance 3D Painter 12.2.1 and TextureCraft 0.7.4 on one Mac mini with an Apple M4 chip, 16 GB of memory and macOS 26.6.2, on December 30, 2026. Our test sphere has a low-detail model with 12,288 faces and a high-detail one with 589,824. The jobs were creating a project at 4,096 pixels from the low-detail model with three texture sets, baking the normal, ambient occlusion and curvature maps of the sphere as one texture set at 4,096 pixels without anti-aliasing, and exporting 18 PNG files at 4,096 pixels and 8 bits. The bake used 64 ambient occlusion rays. We closed and reopened each app before every run, with only that app open apart from Adobe Creative Cloud, which ran in the background with its window closed. Each clock starts at the press that starts the job and stops when the result is complete and readable on screen. The bake ends when all three maps are finished and visible, and the export when the last file is written or its result is complete on screen, whichever is later. Notices that go away by themselves, success messages and faint changes of 8 or less out of 255 in any pixel didn’t count. One such change is a redraw of Painter’s window about a second after each export. With it, Painter’s export would take about 2.57 seconds instead of 1.55. We alternated which app went first and used the middle time of three rounds. One Painter export, from the first round, was timed about 22 minutes after the rest of its round. Each app gets a tenth of a second per job without a deduction.

Painter baked on the processor, because it doesn’t offer baking on the graphics chip of this Mac. TextureCraft baked on the graphics chip. TextureCraft’s 18 files were 26% larger in total, because it also fills the empty parts of some maps. ArmorPaint and Material Maker were timed on Linux, Painter and TextureCraft on a Mac.

## When the clock stops

The clock stops when the result is complete and readable on screen. A click starts the clock at button-down; the script holds the button for 30 ms. A notice that goes away by itself and a success message don't count, such as TextureCraft's "Baked 3 maps" notice and Painter's list after an export. Changes of 8 or less out of 255 in any pixel don't count either.

## Every counted round, in milliseconds

| Job              | App                  | Round 1 | Round 2 | Round 3 |
| ---------------- | -------------------- | ------: | ------: | ------: |
| Create a project | Substance 3D Painter |  1126.9 |  1127.7 |  1128.0 |
| Bake the maps    | Substance 3D Painter | 36445.7 | 36361.4 | 36444.5 |
| Export 18 files  | Substance 3D Painter |  1539.9 |  1560.1 |  1549.5 |
| Create a project | TextureCraft         |   489.8 |   489.3 |   500.8 |
| Bake the maps    | TextureCraft         | 22660.2 | 22801.3 | 22645.7 |
| Export 18 files  | TextureCraft         |  3407.8 |  3404.9 |  3421.4 |

Painter scores 68.9 (C) and TextureCraft's Mac app 78.5 (B). With the faint redraw counted, Painter's export rounds are about 2557, 2577 and 2566.

This replaces the run of December 28, 2026 on the site.

## Web and Mac editions

December 28, 2026. Chrome 159 with graphics acceleration and the Mac app alternated on one M4 Mac with 16 GB of memory. The page was 932 pixels tall and the app window 960. Painter did not run in this session. The web grade compares the two editions only. The Mac grade beside Painter still comes from the Painter session.

| Job                                | Rounds | Web 0.7.3 (ms)                    | Mac 0.7.4 (ms)          |
| ---------------------------------- | ------ | --------------------------------- | ----------------------- |
| Import at 4096, three texture sets | 4–6    | 5303, 5302, 5244                  | 498.5, 500.5, 495.6     |
| Bake one texture set               | 1–3    | 679925, 684247, 682267            | 23018.7, 23150.6, 23094 |
| Export 18 PNGs                     | 4–6    | approximately 25512, 25551, 25606 | 3604.8, 3537.2, 3538    |

The web export ZIP was written after 24983.6, 25012.7 and 25065.5 ms. The table uses the visible finish before a small redraw about five seconds later. The automatic recorder flagged the first export because a hover highlight changed before the press. Only the other two automatic readings were valid. The ZIP contained 18 images. We checked the count only. The web bake used a stopwatch until the completion message because the page froze. The app bake includes returning to painting mode. A capture error required repeating the last app bake. Earlier import pairs failed the web start check before timing.
