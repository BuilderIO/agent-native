# Rendering 12 seconds of video on a Mac

Median of three rounds per job · Mac · December 27, 2026

We built the same three silent 12-second scenes for each app: many moving colored rectangles, three titles that fade in, and two pictures with one video clip. Each app saved a ProRes 422 HQ video of 300 frames at 1920 × 1080 and 25 frames per second, on the same Mac with an M4 chip, 16 GB of memory and macOS 27.2. We used HyperFrames’ command line tool 0.10.42, and EffectCraft’s web edition 0.26.0 in Chrome 159.0.8154.113. EffectCraft’s time starts when we click Render, and HyperFrames’ when the render command starts. Both end when the video file is complete. We alternated which app ran first, starting with EffectCraft.

These grades cover rendering only, not preview or editing. EffectCraft’s grade against After Effects comes from the separate test. With other scenes on Linux with an NVIDIA L4 graphics card, EffectCraft was faster.

Mac: Mac16,10. HyperFrames chose its own defaults (5 workers and the graphics card), with Chrome for Testing 158.0.8127.88 and ffmpeg 8.1.3-Jellyfin. EffectCraft ran from a server on the same Mac, with a fresh Chrome profile each run. Its clock ends at the last write to the downloaded file, confirmed by five seconds without a size change. HyperFrames’ time includes its own startup.

All 18 files were ProRes 422 HQ, 1920 × 1080, 10-bit, BT.709, 25 frames per second, 300 frames and no sound. Each app’s file was byte-identical across its three rounds. Eight sample frames per file matched that app’s practice render. The two apps’ saved frames were compared by eye and looked the same; no numeric match was recorded.

Practice runs are not counted. EffectCraft’s H.264 export failed with “encode: invalid configuration: cannot build the 1-thread pool: operation not supported on this platform”. The Mac restarted after a kernel panic before the counted runs, and a memory monitor ran during every timed run for both apps. EffectCraft’s log for the first job shows up to 5.3 GB of swap.

The raw run files and scripts are in the test’s working folder, motion6-hf-ec-1227.

Times in milliseconds, in round order. Each job uses the median of all three runs. We give each app a tenth of a second beyond the fastest median before deducting points.

| App         | Task                       | Round 1 | Round 2 | Round 3 |
| ----------- | -------------------------- | ------: | ------: | ------: |
| EffectCraft | Render moving rectangles   |   91607 |   90306 |   95330 |
| EffectCraft | Render fading titles       |   16357 |   16458 |   16422 |
| EffectCraft | Render pictures and a clip |   17951 |   18059 |   17988 |
| HyperFrames | Render moving rectangles   |   18801 |   18295 |   18713 |
| HyperFrames | Render fading titles       |    5637 |    5196 |    5538 |
| HyperFrames | Render pictures and a clip |    9001 |    8789 |    8961 |
