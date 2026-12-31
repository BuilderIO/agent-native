# After Effects, EffectCraft and HyperFrames speed test · December 28, 2026

Archived. The [December 30 run](../after-effects-trio-1230/README.md) replaces these times and grades.

## Result

| App                            | Score | Letter |
| ------------------------------ | ----: | ------ |
| Adobe After Effects 27.0.1     |  72.6 | C      |
| EffectCraft web edition 0.26.0 |  44.7 | D      |
| HyperFrames 0.10.42            |  41.2 | D      |

Exact scores: Adobe After Effects 72.63 (C), EffectCraft 44.71 (D), HyperFrames 41.22 (D). Scoring rounds 1 to 3 alone produces the same letter grades. All 33 counted runs are valid and included in [runs.csv](runs.csv).

## Milliseconds per round

Times are in round order. Spread is the slowest time minus the fastest, divided by the median.

| Job                              | App                 | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 | Median | Spread |
| -------------------------------- | ------------------- | ------: | ------: | ------: | ------: | ------: | -----: | -----: |
| Open the project                 | Adobe After Effects |    1052 |    1133 |    1168 |       - |       - |   1133 |  10.2% |
|                                  | EffectCraft         |     334 |     349 |     306 |       - |       - |    334 |  12.9% |
|                                  | HyperFrames         |    1339 |    1392 |    1358 |       - |       - |   1358 |   3.9% |
| Render 12 seconds of 1080p video | Adobe After Effects |   10763 |   10279 |   10694 |   10746 |   11071 |  10746 |   7.4% |
|                                  | EffectCraft         |  143403 |  119031 |  141711 |  119808 |  105892 | 119808 |  31.3% |
|                                  | HyperFrames         |   10773 |   10700 |   10520 |   10864 |   10906 |  10773 |   3.6% |
| Export a still frame as PNG      | Adobe After Effects |     212 |     215 |     211 |       - |       - |    212 |   1.9% |
|                                  | EffectCraft         |     321 |     316 |     316 |       - |       - |    316 |   1.6% |
|                                  | HyperFrames         |    1424 |    1421 |    1438 |       - |       - |   1424 |   1.2% |

Round order rotated across apps: Round 1 ran After Effects, EffectCraft, HyperFrames; Round 2 ran EffectCraft, HyperFrames, After Effects; Round 3 ran HyperFrames, After Effects, EffectCraft. Because EffectCraft's render spread reached 17.2% in the first three rounds (above 15%), we added Rounds 4 (After Effects, EffectCraft, HyperFrames) and 5 (EffectCraft, HyperFrames, After Effects) for rendering only.

After Effects (10,746 ms) and HyperFrames (10,773 ms) were 27 ms apart on rendering, effectively tied.

## How the score works

For each job, an app receives full credit up to the fastest median plus 100 ms. A slower app's median is divided by that limit (`max(1, median / (fastest median + 100 ms))`). The score is 100 divided by the geometric mean of the three job ratios. A job counts only if at least one app needed a second or more.

## Setup and what each job measures

- **Machine and versions:** One Mac running macOS 26.6.2. Adobe After Effects 27.0.1, EffectCraft web edition 0.26.0 (from Agent-Native Desktop 0.2.2425, served locally in Chrome 159.0.8154.113), and HyperFrames 0.10.42.
- **Project:** A silent 12-second composition of 2,400 moving rectangles at 1920 x 1080 pixels and 25 frames per second (300 frames). After Effects and EffectCraft opened the same project file with the main composition visible; HyperFrames rendered the matching composition. The animation has no blur, text, video clips, pictures, masks, 3D or effects.
- **Open the project (preview endpoint):** Recorded at 60 fps. Starts at Return keydown in After Effects, file chooser confirmation in EffectCraft, or Enter on the preview command in HyperFrames. Ends at the last change of the first complete frame in the viewer. App launch is excluded for After Effects and EffectCraft (EffectCraft launched with stored project data cleared).
- **Render 12 seconds of 1080p video (file endpoint):** Silent 1920 x 1080, 25 fps, 300-frame H.264 High MP4. Starts at clicking Render (After Effects, EffectCraft) or pressing Enter on the render command (HyperFrames). Ends at the final MP4 file's modification timestamp after confirming 5 seconds without a change (After Effects, EffectCraft) or command completion (HyperFrames). Before each movie, After Effects' memory and disk cache were purged and EffectCraft's idle frame caching was switched off.
- **Export a still frame as PNG (file endpoint):** Full-size 1920 x 1080 PNG of frame 148 (at 5.92 seconds; 0:00:05:23 in After Effects using Save Frame As File, PNG Sequence, Best Settings). Starts at Render (After Effects), File export (EffectCraft), or Enter (HyperFrames), and ends at the final PNG modification timestamp.

## What to know about the comparison

- **Different video bitrates:** All 15 movies were valid H.264 High (`yuv420p`, 1920 x 1080, 25 fps, 300 frames, silent), but their data rates and sizes differed:
  - Adobe After Effects (hardware VBR 1-pass targeting 15 Mbps): 14.79 Mbps (14,785,844 bps), 22,193,006 bytes in all 5 rounds.
  - EffectCraft (15 Mbps target): 14.98 Mbps (14,978,218 bps and 22,470,908 bytes in rounds 1, 3 and 4; 14,978,137 bps and 22,470,786 bytes in rounds 2 and 5).
  - HyperFrames (default CRF 16 quality): 9.72 Mbps (9,723,116 bps), 14,587,237 bytes in all 5 rounds.
- **App launch vs per-export browser startup:** After Effects and EffectCraft were already running with the project open for render and still exports, so their launch time is excluded. HyperFrames starts a fresh browser process for each command-line render and still export.
- **System load:** Background system load on the Mac varied during the session, especially during EffectCraft's renders in rounds 1 to 3 (1-minute load averages of 10.50, 22.82 and 8.57, compared with 4.25 and 3.51 in rounds 4 and 5).
- **File vs preview endpoints:** Opening measures when the viewer preview finishes drawing on a 60 fps recording. Rendering and still export measure when the output file finishes writing on disk.

## Output checks and blind endpoint review

- **Video and still checks:** All 15 movies decoded cleanly at 300 frames and matched five sampled frames (0, 74, 148, 222 and 299) against reference images (difference at most 1.163 against the target frame, versus at least 14.749 against a frame one second away). All 9 full-size PNGs matched both references at frame 148 (difference at most 2.341 against frame 148, versus at least 16.785 against frames 123 and 173). File sizes were 99,050 bytes (After Effects), 89,651 bytes (EffectCraft) and 64,485 bytes (HyperFrames).
- **Blind open-endpoint reading:** An independent blind review of the 60 fps opening captures matched the automated timer's end frames in all 9 counted runs (After Effects frames 57, 46, 46; EffectCraft frames 42, 42, 37; HyperFrames frames 79, 80, 81). No late fade occurred in EffectCraft's preview (its green timeline cache strip keeps growing to the end of the capture, outside the preview image itself). HyperFrames' timeline thumbnails finished 4 to 5 frames (67 to 83 ms) after its preview; counting them leaves every letter grade unchanged. Render and still jobs end on file writes and have no visual endpoint to read.
- **Sensitivity check:** Adding 17 ms (one 60 fps frame) to every step changes no letter grade.
- **Practice-only exclusions:** No counted round was dropped. During practice before counted runs began, After Effects' default Main profile preset was replaced with High profile at 15 Mbps, EffectCraft's viewport click coordinates were recalibrated for the display height, and a macOS local network prompt that covered HyperFrames' first practice preview was dismissed before repeating the HyperFrames open and still practice runs.

## Related tests

- The separate December 27 ProRes 422 HQ render-only comparison of EffectCraft and HyperFrames remains in [../after-effects-render-mac/README.md](../after-effects-render-mac/README.md) and is not pooled with these grades.
- The earlier December 26 paired test of After Effects and EffectCraft remains in [../after-effects-effectcraft/README.md](../after-effects-effectcraft/README.md) as an archival record.
