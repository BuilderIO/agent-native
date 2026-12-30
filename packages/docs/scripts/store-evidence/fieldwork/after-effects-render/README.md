# Rendering ten seconds of video

The site now grades rendering from the Mac test in ../after-effects-render-mac. This Linux run stays here as a record.

Median of three rounds per job · Linux · December 27, 2026

We built the same three silent ten-second scenes in each app. We timed each render from starting the process until the last write to the H.264 file. We alternated which app ran first, starting with EffectCraft. All 18 videos contained 250 frames at 1920 × 1080 and 25 frames per second. EffectCraft chose the processor for text and the graphics card for the other two jobs.

These grades cover rendering only. EffectCraft’s grade against After Effects comes from the separate Mac test.

We used Ubuntu 24.04.5 with 16 virtual cores. The scenes showed three moving titles, moving pictures with one video clip, and about 200 moving shapes. We discarded the first set because its EffectCraft clock started after launch. Only the second set used the same start and finish for both apps.

Times in milliseconds, in round order. Each job uses the median of all three runs. We give each app a tenth of a second beyond the fastest median before deducting points.

| App         | Task                      | Round 1 | Round 2 | Round 3 |
| ----------- | ------------------------- | ------: | ------: | ------: |
| EffectCraft | Render moving text        |    4730 |    4697 |    4618 |
| EffectCraft | Render pictures and video |    4547 |    4571 |    4571 |
| EffectCraft | Render moving shapes      |    6731 |    6870 |    6808 |
| HyperFrames | Render moving text        |    7986 |    8038 |    7915 |
| HyperFrames | Render pictures and video |    9276 |    9356 |    9327 |
| HyperFrames | Render moving shapes      |    9584 |    9630 |    9515 |
