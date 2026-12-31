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

December 31, 2026. TextureCraft 0.7.3 in both editions on one Mac mini with an M4 chip, 16 GB of memory and macOS 26.6.2, five counted rounds per edition and job in one session (05:57 to 06:38 PT), editions taking turns, a fresh process for every run. Painter did not run. No round from another session is mixed in. All 30 runs passed the method checks; none was rerun or dropped. The web grade compares the two editions only. The Mac grade beside Painter still comes from the Painter session.

The web edition is the faster-bake build, installed by Get and opened inside Agent-Native Desktop 0.2.2715 (commit d0f1acfe4147). Its texturecraft.zip has SHA-256 914096a9ae1e60da9c0219337cd6f5a12e5c19e126c02638fb50f0939b10b3fc. It also calls itself 0.7.3.

Every visible picture and value had to be finished for the last time (more than 8 of 255 against the final frame), with self-closing notices masked. A file job ends when the file is complete.

| Job                                | Web 0.7.3 (ms, rounds 1–5)        | Mac 0.7.3 (ms, rounds 1–5)        |
| ---------------------------------- | --------------------------------- | --------------------------------- |
| Create at 4096, three texture sets | 5268, 5250, 5300, 5281, 5306      | 495, 491, 497, 494, 486           |
| Bake one texture set               | 34528, 34649, 34660, 34614, 34562 | 22793, 22779, 22776, 22712, 22779 |
| Export 18 PNGs                     | 26734, 26852, 26860, 26792, 26906 | 3334, 3265, 3313, 3346, 3379      |

Web 21.2 (D), Mac app 100 (A). Leaving out any one round keeps both letters.

Frame check: two readers from different model families, who saw no times or scores, judged from a subset of frames when each run finished on screen. One matched the end used here in 23 of 30 runs and chose 17 to 33 ms later in the other 7. The other matched in 13, chose 117 ms earlier in 15 (both editions' bakes and the web project screen) and 33 ms later in 2. Scored with either reader's ends, the web edition is 21.2 to 21.3 (D) and the Mac app 100 (A). Neither reported a missing frame.

Notes:

- In every counted bake the web build drove the graphics chip up to 94% busy, with its renderer near one processor core. Its status bar still says GPU compositing of layers is unavailable.
- The web export opens a Save box. Its time is the press to the Save box, plus Return to the complete ZIP. The script's own wait is left out. The Save box takes about 26.5 s to appear.
- Default export preset in both: height maps 16-bit, the other 15 PNGs 8-bit, all 4096x4096.
- The windows opened at different sizes: web page 1204x854, Mac app window 1600x960. Recordings are 1:1 native pixels.
- The other reading (create and bake end when under 1,000 pixels are left to change, export when the screen finishes): web 4016, 34448 and 28142 ms, Mac 460, 22612 and 3397 ms, same letters.
- Mac app updates were blocked and the version checked before every Mac run.

Map check, in practice before the counted rounds and not part of the timed results: the maps baked by the web build and by the Mac app from the same project were compared over every pixel. Five were identical; ambient occlusion differed in under 0.001% of pixels, by at most 4 of 255.

### The earlier web build (December 30, 2026)

A separate session on the web build that baked on one processor core (web zip SHA-256 ea71c7c287b6677c04d00c2b74957206679dc54454273330f79855cc144280d0, Desktop 0.2.2685). Middle times, web and Mac app: create 5199 and 495 ms, bake 654520 and 22816 ms, export 26321 and 3310 ms; web 8.0 (D), Mac app 100 (A). Its bake took about 29 times as long as the Mac app's. Every round is in this file's history.
