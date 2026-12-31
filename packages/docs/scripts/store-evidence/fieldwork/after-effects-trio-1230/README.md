# After Effects, EffectCraft and HyperFrames speed test · December 30, 2026

This test replaces the [December 28 run](../after-effects-trio/README.md). That run kept After Effects and EffectCraft open while it timed HyperFrames from its command, so the apps did not start from the same state. Here every try of every job starts from freshly quit and restarted apps.

## Result

| App                        | Speed   | Overall |
| -------------------------- | ------- | ------- |
| Adobe After Effects 27.0.1 | B 87.73 | B 85.6  |
| EffectCraft 0.26.0         | D 31.43 | C 59.0  |
| HyperFrames 0.10.42        | C 53.81 | C 54.7  |

All counted tries are in [runs.csv](runs.csv), with the uncounted tries, the extra tries and the two stopped renders. Practice runs are left out.

## Medians (milliseconds)

| Job                               | After Effects | EffectCraft | HyperFrames | Rounds | In grade |
| --------------------------------- | ------------: | ----------: | ----------: | -----: | -------- |
| Open the project                  |          1140 |         686 |        1669 |      5 | yes      |
| Render 12 seconds of 1080p video  |         10278 |      107179 |       10622 |      4 | yes      |
| Export a still frame as PNG       |            82 |         250 |         424 |      5 | no       |
| Render 12 seconds of ProRes video |          9260 |       92930 |       13567 |      3 | yes      |
| Open a larger project             |          1796 |        1443 |        5841 |      3 | yes      |

## How the score works

For each counted job, an app gets full credit up to the fastest median plus 100 ms. A slower app's median is divided by that limit. The score is 100 divided by the geometric mean of those ratios. A job counts only if at least one app needed a second or more.

## Why four jobs count

The plan was three jobs: open, H.264 render and still. Before any timing we added a ProRes render and a larger project, with the rule that they enter the grade only if one of the first three stops counting. Every app saved the still in under a second, so the still dropped out and every job that reaches a second counts. We confirmed this rule after seeing the times. Of the ways we scored the results, this one gives EffectCraft its lowest Speed score.

## Setup

- One Mac mini (M4, 16 GB, macOS 26.6.2), screen 1920 × 1080 at 1×. Recordings are full size, cropped to 1920 × 890 for EffectCraft and HyperFrames.
- Before every try the app was quit, restarted and given 30 seconds. For renders and stills the project was then opened outside the clock and given 30 seconds more.
- **Open:** from the key or picker confirmation the app acts on to the last change in any preview picture or thumbnail. HyperFrames' preview server was already running; timing started when we loaded the project's address. We did not time reopening a project inside a running app. Counting the main viewer alone, HyperFrames was first on the 2,400-rectangle project (median 473 ms, EffectCraft 686, After Effects 1123); its thumbnails finished later, at 1669 ms. On the larger project EffectCraft was first either way.
- **H.264 and ProRes:** from the Render button (After Effects, EffectCraft) or the Return on the command (HyperFrames) to the last write of the finished file. HyperFrames renders through its command because its editor offers 24, 30 and 60 fps, not 25. The command starts a browser for each export.
- **Still:** from the export control to the finished PNG, using the capture button in HyperFrames' editor. For all three apps the counted still was a second export of the same frame. Medians, first export then second: After Effects 365 and 82 ms, EffectCraft 314 and 250 ms, HyperFrames 443 and 424 ms.
- **H.264 data rates:** After Effects 14.8 Mbps, EffectCraft 15.0 Mbps, HyperFrames 9.7 Mbps at its default quality. The scene has no video footage, text or effects.
- **Larger project:** the same composition with 24,000 rectangles instead of 2,400.

## Rounds

Each counted try followed one uncounted try for opens and stills. Round 1's opens for After Effects, EffectCraft and two extra routes had a recording tail that was too short and were redone as round 1b; both are in the CSV.

The rule was to run rounds 4 and 5 of open, still and H.264 render for every app when a spread exceeded 15%. How five rounds combine was written after rounds 1 to 3 were seen. The fifth H.264 render has no result for any app: our free-space watchdog stopped EffectCraft's twice, and we did not run the other two. After Effects had been left open during the second stopped try, which was our mistake. EffectCraft's render used about 16 GB of extra disk space, swap included, before it was stopped. So H.264 is graded on rounds 1 to 4.

| Rounds used                                     | After Effects | EffectCraft | HyperFrames |
| ----------------------------------------------- | ------------: | ----------: | ----------: |
| 1 to 3                                          |         87.70 |       31.38 |       53.95 |
| 1 to 4                                          |         87.76 |       31.43 |       53.80 |
| Opens and stills 1 to 5, H.264 1 to 4 (graded)  |         87.73 |       31.43 |       53.81 |
| EffectCraft's stopped render counted as slowest |         87.73 |       31.40 |       53.81 |

Speed letters (B, D, C) and Overall letters (B, C, C) stay the same in every row and with any one round left out.

## Graphics warning during H.264 renders

We checked the last 30 captured frames of each EffectCraft H.264 render on this Mac. In three of the four counted renders (rounds 2 to 4), a warning that the graphics device had been lost appeared before the video file was written. All 300 frames of the video decoded. We don’t know whether the loss changed the render time. One of the two stopped tries also showed the warning. Neither stopped try counts. The times, grades and reason for stopping are unchanged.

## Which EffectCraft build these results cover

EffectCraft’s times and grade in this note are for the build packaged with Agent-Native Desktop 0.2.2425. They are historical. A later check compared that build with the one from Desktop 0.2.2705 on a different Mac, and the video render times differed by more than the 5% limit set before that check. The newer build needs a new comparison of all three apps before it can have a grade. Times from that check are not mixed into this comparison.

## Other readings

These are not graded.

- Timing HyperFrames' still from its command: After Effects scores 90.06 (A), EffectCraft 37.17 (D), HyperFrames 40.58 (D). With a round left out, After Effects moves between A and B.
- The December 28 routes (still and open by command, file handed straight to EffectCraft, viewer only): After Effects 81.40 (B), EffectCraft 39.80 (D), HyperFrames 47.85 (D).

## Opening captures

Two readers on different AI models, shown frames with no times, read every opening recording and agreed on every end. In rounds 1 to 3 their ends differ from the timer only for HyperFrames' larger project, where two count badges appear late, and we use theirs. Rounds 4 and 5 match the timer.

## EffectCraft build

We timed Agent-Native's build of EffectCraft 0.26.0, which our Store installs, from Desktop release 0.2.2425. It is not the maker's official download.

| Build                    | effectcraft.zip SHA-256                                            | effectcraft_web_bg.wasm SHA-256                                    |
| ------------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Timed (release 0.2.2425) | `a6f77d5d62a85afbe8e2a0ef807c71d6f03b8ae2a3aaa4ce8f3f91dc40d575df` | `95ccb5aa0caa43ba061bc79beed46071af29b92bdd6cde995a392df4cf49e26e` |
| Release 0.2.2695         | `b22ca9923f295de6a86d914c4a92d212c56cac0ea50dcdbc0fac9bbd9f5cbbec` | `8f232a32a7ac8096d5827a6ff86aff8db3b9f82b865d851035ac24ea97822d48` |
| Maker's official 0.26.0  | `90a61a506926a33ea283c4949bbb3eb0856373e91dae989dd5ce2b213e663c9a` | `afe87a6605b3657599c099f28064e20f285b7782a7173754c2548e84653e42b1` |

On December 31 the wasm in releases 0.2.2425 and 0.2.2695 differed by 10 bytes, all in a temporary build folder name. `sw.js` also differed.
