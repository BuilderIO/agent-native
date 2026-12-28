# JPEG and PNG compression and conversion to WebP

Median of three rounds per job · Mac · December 27, 2026

We timed each job three times in Chrome 159 on one M4 Mac with 16 GB of memory. We used the middle time from handing over the file to saving the result on disk. TinyPNG’s times include upload, server work and download on a fast connection (736 Mbps up, 829 Mbps down). Squoosh and MAZANOKE worked locally. We chose OxiPNG and WebP after opening the file in Squoosh and set the other apps up beforehand. OxiPNG timed out after 90 seconds at 8000 × 4200, so we used the same synthetic 6000 × 3200 PNG in all three apps. We used fresh crops of Hannes Röst’s Fronalpstock photo (CC BY-SA 3.0), identical across apps within each round.

All 27 files opened at the original dimensions and took less space. The quality settings and file sizes differed. TinyPNG made the smallest compressed JPEGs and MAZANOKE the largest. Only the three jobs all three apps completed count toward these grades.

Source photo: [Fronalpstock big.jpg](https://commons.wikimedia.org/wiki/File:Fronalpstock_big.jpg) by Hannes Röst, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), cropped for each round. A repeated practice image took 1.36 seconds, so each round used a fresh crop. The Mac ran macOS 26.3.1 (a). Squoosh, MAZANOKE and TinyPNG ran in that order for compression. Conversion started with MAZANOKE, followed by TinyPNG and Squoosh. We reversed each order in round two. No runs overlapped. The largest range divided by the median was 11.25%.

Times in milliseconds, in round order. Each job uses the median of all three runs. We give each app a tenth of a second beyond the fastest median before deducting points.

| App      | Task                                |   Round 1 |   Round 2 |   Round 3 |
| -------- | ----------------------------------- | --------: | --------: | --------: |
| TinyPNG  | Compress a 9000 × 4400 JPEG         | 25050.013 | 26538.091 | 24487.796 |
| TinyPNG  | Compress a 6000 × 3200 PNG          |  5310.306 |  5795.413 |  5271.278 |
| TinyPNG  | Convert an 8700 × 4300 JPEG to WebP | 27668.866 | 26662.431 | 28093.068 |
| Squoosh  | Compress a 9000 × 4400 JPEG         |  3175.979 |  3154.422 |  3191.639 |
| Squoosh  | Compress a 6000 × 3200 PNG          |  6778.572 |  7379.036 |  6616.801 |
| Squoosh  | Convert an 8700 × 4300 JPEG to WebP |  3301.807 |  3318.038 |  3327.469 |
| MAZANOKE | Compress a 9000 × 4400 JPEG         |  1127.316 |  1149.449 |  1137.289 |
| MAZANOKE | Compress a 6000 × 3200 PNG          |  2273.175 |  2132.941 |  2040.337 |
| MAZANOKE | Convert an 8700 × 4300 JPEG to WebP |  2711.747 |  2715.969 |  2729.045 |
