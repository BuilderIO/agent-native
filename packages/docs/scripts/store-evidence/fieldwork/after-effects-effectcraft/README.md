# After Effects and EffectCraft speed test · December 26, 2026

## Result

| App                            | Score | Letter |
| ------------------------------ | ----- | ------ |
| Adobe After Effects 27.0.1     | 100   | A      |
| EffectCraft web edition 0.26.0 | 35.0  | D      |

All three jobs counted, and After Effects was faster at each. The [raw times](runs.csv) are in milliseconds.

## Seconds per round

| Job                                        | App                 | Round 1 | Round 2 | Round 3 | Median | Spread |
| ------------------------------------------ | ------------------- | ------- | ------- | ------- | ------ | ------ |
| Prepare all 300 frames for smooth playback | Adobe After Effects | 9.36    | 9.36    | 9.29    | 9.36   | 0.8%   |
|                                            | EffectCraft         | 12.83   | 12.83   | 12.96   | 12.83  | 1.0%   |
| Show 8 frames at full resolution           | Adobe After Effects | 1.15    | 1.17    | 1.14    | 1.15   | 3.1%   |
|                                            | EffectCraft         | 3.13    | 3.18    | 3.15    | 3.15   | 1.6%   |
| Render 12 seconds of 1080p video           | Adobe After Effects | 9.32    | 8.38    | 8.49    | 8.49   | 11.0%  |
|                                            | EffectCraft         | 87.90   | 91.79   | 91.19   | 91.19  | 4.3%   |

Spread is the slowest time minus the fastest, divided by the median. The rounds ran in turns, EffectCraft first in each pair. No round was thrown out and neither app crashed.

## How the score works

For each job, an app gets full credit up to the fastest median plus a tenth of a second. The eight frames count as eight steps, so they get eight tenths. A slower app's time is divided by that limit. The score is 100 divided by the geometric mean of the three results. A job only counts if at least one app needed a second or more.

## What each job is

- **Prepare all 300 frames for smooth playback:** the preview caches were emptied, the project was open at third resolution and 33.3 percent zoom, and Cache Frames When Idle was off. The clock starts when we switch Cache Frames When Idle on. It stops when the preview bar has stopped changing for five seconds, counted to the first moment of that stillness. The wait before the app starts caching is in the time: After Effects at 2 seconds, the lowest its settings accept (the default is 8), EffectCraft at 1 second, which its source code fixes.
- **Show 8 frames at full resolution:** frames 185, 37, 259, 111, 222, 0, 148 and 74, in that order. For each frame the clock starts at Return, after we typed the frame number into the time box, and stops when the picture is finished. The eight times are added up. Frame 12 comes first and isn't timed.
- **Render 12 seconds of 1080p video:** 300 frames at 25 frames a second in ProRes 422 HQ, at full resolution. The clock starts at the click on Render and stops when the video file is complete.

Before each job the preview caches were emptied. Cache Frames When Idle was off at the start of the second and third job in both apps, and no recorded step switches it on again.

## The project

69 layers in five compositions: 60 shape layers with 2,400 rectangles in all, five plain backgrounds and four nested compositions. It is 1920 by 1080 pixels, 25 frames a second and 300 frames. It has no blur, text, video clips, pictures, round or slanted shapes, masks, 3D or effects, so the test says nothing about those. We corrected the project before any timed run. Our first version, with blur, looked different in the two apps, so we didn't time it. Both apps opened the same After Effects file, unchanged.

## What to know about the comparison

- Both apps ran on the same Mac with an M4 chip, 16 GB of memory and macOS 26.6.2, one after the other, in turns. EffectCraft's web edition 0.26.0, the maker's original build, ran in Chrome 159.0.8154.113 with a fresh profile. We timed the web edition, not an app on the Mac.
- In After Effects we switched off the help texts (tooltips), the Home screen, the tip of the day and auto-save, and moved the disk cache folder without changing its size.
- EffectCraft shows its own render time on screen. We found no setting for it in the menus and settings we checked, so the timer blanks that small area of the screen capture. Nothing was drawn on screen.
- Both files were ProRes 422 HQ. The median data rate was 181.0 Mbit/s in After Effects and 182.1 in EffectCraft. EffectCraft's web edition encoded with its own software encoder. After Effects doesn't show how it encodes, so we can't say why the render took so much longer.
- At the untimed frame 12 and in the step to frame 185, After Effects draws its own marks around a layer (four blue corner marks and thin outlines). EffectCraft shows nothing like it. The step to frame 185 counts for the score.
- The load on the Mac from other programs differed by at most 0.6 points between the two apps in every job.

## How we know the pictures were right

- **Frame check.** At the end of every job we compared the picture with the calculated frame by program, for all eight frames in every round. The limit was fixed before the first round: 0.67 of the distance to the nearest neighbouring frame.
- **Video check.** During the counted rounds, and before we opened any time, we compared eight frames of each finished video (0, 37, 74, 111, 148, 185, 222 and 259) with a calculation of all 17 layers of the main composition, using the same limit.
- **Deliberately wrong frames.** After the rounds, and before we opened any time, we tested the checks on 414 frames that were wrong on purpose: neighbouring frames, other moments and frames with one layer missing or moved. The frame check alone accepted 208 of them, all with one layer missing or moved. A second check, the largest difference at any one point, caught 204 of those 208. It was built to decide which pictures may leave the Mac, and we used it as proof only after the rounds. The four it missed are the layer "Block 2" in frames 0 and 37 in both apps, which changes almost nothing there. In After Effects the right frames 0 and 37 differ at most 13 and 14 from the calculation and the wrong ones 14 and 15, so those frames can't show whether that layer is there. In EffectCraft they can (3 against 9 and 15). In the test with one layer missing at a time, covering the 16 layers above the background, the two checks together caught every missing layer except "Block 2" at frames 0 and 37. Block 2 was caught in the other six frames. After Effects' video frames 111 and 148 differed by 17, one above that second check's limit of 16, so only a program checked them. Nobody looked at them. We didn't try the video check on wrong frames. The same limit was used for the small views inside the apps, which we tested only with neighbouring frames.
- **Layer list.** The main composition has 17 layers. The layer list was covered in the pictures the reader saw, so a program read it on the uncovered originals. EffectCraft's panel shows the top 11 names and After Effects' the top 9. All of them were right and in order in all four pictures we checked for each app. The names further down were below the edge of the panel, so this check doesn't cover them. Nobody looked at the layer list.
- **Independent reader.** A second AI model, which didn't know which app a picture came from, looked at the end pictures of every round and of the practice, with grey or black boxes over parts of the window. It judged only what it could see. It said no to each of the four pairs we had made wrong on purpose, yes to every real picture, and was unsure about none.

## Leaving things out

The letters stay the same in every variation we worked out. After Effects stays at 100 (A).

- **Leaving out one round**, EffectCraft's score: leaving out one app's round, 34.9 to 35.6. Leaving out the same round in both apps, 34.8 to 35.8.
- **Without the waits** (2 seconds in After Effects and 1 second in EffectCraft, both inside the first job), worked out by hand from the medians: EffectCraft 33.3.
- **Without the step to frame 185:** A and D, and the same app was faster in every job.
- **Each app's times 5 percent higher or lower:** EffectCraft 33.4 to 36.9.
- **17 milliseconds more per picture** in one or both apps: EffectCraft 34.5 to 35.8.
- **One allowance per job** instead of eight tenths for the eight frames: EffectCraft 30.2.

Calculations written apart from each other, one of them by an AI model that hadn't seen the scoring script, gave the same medians and scores.
