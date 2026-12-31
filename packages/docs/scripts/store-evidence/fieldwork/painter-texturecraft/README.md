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

December 30, 2026. A new test: no round from the December 28 run is reused. TextureCraft 0.7.3 in both editions, on one Mac mini with an M4 chip, 16 GB of memory and macOS 26.6.2. The web edition was installed by Get and opened inside Agent-Native Desktop 0.2.2685. The web zip is pinned by SHA-256 ea71c7c287b6677c04d00c2b74957206679dc54454273330f79855cc144280d0, and Desktop 0.2.2697 (December 31) pins the same one. Desktop 0.2.2712, public from 05:11 PT on December 31, installs a newer web build that bakes on the graphics card (texturecraft.zip, SHA-256 914096a9ae1e60da9c0219337cd6f5a12e5c19e126c02638fb50f0939b10b3fc). It also calls itself 0.7.3. The times here do not cover it. Five rounds per edition and job, editions taking turns, a fresh process for every run. Painter did not run. The web grade compares the two editions only. The Mac grade beside Painter still comes from the Painter session.

Every visible picture and value had to be finished for the last time (more than 8 of 255 against the final frame), with self-closing notices masked. A file job ends when the file is complete.

| Job                                | Web 0.7.3 (ms, rounds 1–5)             | Mac 0.7.3 (ms, rounds 1–5)        |
| ---------------------------------- | -------------------------------------- | --------------------------------- |
| Create at 4096, three texture sets | 5147, 5120, 5199, 5204, 5217           | 495, 651, 501, 487, 487           |
| Bake one texture set               | 654278, 658962, 651701, 654520, 655837 | 22844, 22793, 22814, 22816, 22831 |
| Export 18 PNGs                     | 26100, 26086, 26321, 26372, 26413      | 3326, 3290, 3255, 3335, 3310      |

Web 8.0 (D), Mac app 100 (A). Leaving out any one round keeps both letters.

Frame check: two readers from different model families, who saw no times, judged from a subset of frames when each run finished on screen. They agreed on 20 of the 30 runs.

- Ten bakes: one reader chose the end used here, the other a frame 0.17 to 0.18 s earlier. The later end is kept.
- Five web project screens: both waited past a frame 0.08 s before the end, but the exact end frame was not in their set. Two more readers, given it, saw no change after that earlier frame. The measured end, the later one, is kept.
- Four web export screens: both waited about 1 s longer (7.7 s on one) for a faint trace under the 8/255 limit. The export time ends on the file, not on this.

The grades are the same with any of these ends: the web edition stays D and the Mac app A. Start frames were checked by the tester, not by these readers. The recordings are at the Mac's native size: its display ran at 1920x1080, 1x.

Notes:

- The web bake ran on one processor core with the graphics chip about 2% busy. The Mac app used the graphics chip.
- Web bake rounds 1 and 2 ran after round 5. A settings check had left the web app on another panel, so seven start checks failed before any press. No recorded time was discarded.
- The web export opens a Save box. Its time is the press to the Save box, plus Return to the complete ZIP. The script's own wait is left out.
- Default export preset in both: height maps 16-bit, the other 15 PNGs 8-bit, all 4096x4096.
- The windows opened at different sizes: web page 1204x854, Mac app window 1600x960.
- The other reading (create and bake end when under 1,000 pixels are left to change, export when the screen finishes): web 3950, 654353 and 27915 ms, Mac 462, 22649 and 3381 ms, same letters.
- The Mac app updated itself to 0.7.4 during practice. 0.7.3 was restored from its release download and the update check was blocked for every counted run.
