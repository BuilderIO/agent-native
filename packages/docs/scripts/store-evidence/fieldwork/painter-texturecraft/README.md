# Substance 3D Painter and TextureCraft on a Mac

**TextureCraft created a project and baked its maps sooner than Substance 3D Painter.** Painter exported the textures in about half the time.

We ran the Mac apps of Substance 3D Painter 12.2.1 and TextureCraft 0.7.4 on one Mac mini with an Apple M4 chip, 16 GB of memory and macOS 26.6.2, on December 28, 2026. Our test sphere has a low-detail model with 12,288 faces and a high-detail one with 589,824. The jobs were creating a project at 4,096 pixels from the low-detail model with three texture sets, baking the normal, ambient occlusion and curvature maps of the sphere as one texture set at 4,096 pixels without anti-aliasing, and exporting 18 PNG files at 4,096 pixels and 8 bits. The bake used 64 ambient occlusion rays. We closed and reopened each app before every run, with only that app open. Each clock starts at the press that starts the job and stops at the last change on screen. The bake ends when all three maps are finished and visible, and the export when the last file is written or the screen last changes, whichever is later. One exception: about a second after an export finishes, Painter redraws its window once, and we didn’t count that. With it, Painter’s export would take 2.64 seconds instead of 1.64. We alternated which app went first and used the middle time of three rounds. Each app gets a tenth of a second per job without a deduction.

Painter baked on the processor, because it doesn’t offer baking on the graphics chip of this Mac. TextureCraft baked on the graphics chip. TextureCraft’s 18 files were 26% larger in total, because it also fills the empty parts of some maps. ArmorPaint and Material Maker were timed on Linux, Painter and TextureCraft on a Mac.

## Every counted round, in milliseconds

| Job              | App                  | Rounds                       |
| ---------------- | -------------------- | ---------------------------- |
| Create a project | Substance 3D Painter | 1128.615, 1129.713, 1143.743 |
| Bake the maps    | Substance 3D Painter | 36528, 37017, 37312          |
| Export 18 files  | Substance 3D Painter | 1676.272, 1644.593, 1643.562 |
| Create a project | TextureCraft         | 494.879, 494.89, 500.466     |
| Bake the maps    | TextureCraft         | 24890, 24999, 24939          |
| Export 18 files  | TextureCraft         | 3406.636, 3383.302, 3356.282 |

With the redraw counted, Painter’s export rounds are 2659.606, 2644.593 and 2626.895.

## Web and Mac editions

December 28, 2026. Chrome 159 with graphics acceleration and the Mac app alternated on one M4 Mac with 16 GB of memory. The page was 932 pixels tall and the app window 960. Painter did not run in this session. The web grade compares the two editions only. The Mac grade beside Painter still comes from the Painter session.

| Job                                | Rounds | Web 0.7.3 (ms)                    | Mac 0.7.4 (ms)          |
| ---------------------------------- | ------ | --------------------------------- | ----------------------- |
| Import at 4096, three texture sets | 4–6    | 5303, 5302, 5244                  | 498.5, 500.5, 495.6     |
| Bake one texture set               | 1–3    | 679925, 684247, 682267            | 23018.7, 23150.6, 23094 |
| Export 18 PNGs                     | 4–6    | approximately 25512, 25551, 25606 | 3604.8, 3537.2, 3538    |

The web export ZIP was written after 24983.6, 25012.7 and 25065.5 ms. The table uses the visible finish before a small redraw about five seconds later. The automatic recorder flagged the first export because a hover highlight changed before the press. Only the other two automatic readings were valid. The ZIP contained 18 images. We checked the count only. The web bake used a stopwatch until the completion message because the page froze. The app bake includes returning to painting mode. A capture error required repeating the last app bake. Earlier import pairs failed the web start check before timing.
