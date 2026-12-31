# JPEG and PNG compression and conversion to WebP

Median of five rounds per job · Mac · December 30, 2026

We timed each job five times in Chrome 159 on one M4 Mac with 16 GB of memory. We used the middle time from handing over the file to saving the result on disk. TinyPNG’s times include upload, server work and download on a fast connection (about 720 to 800 Mbps up, 710 to 840 Mbps down). Squoosh and MAZANOKE worked locally. We chose OxiPNG and WebP after opening the file in Squoosh and set the other apps up beforehand. OxiPNG timed out after 90 seconds at 8000 × 4200, so we used the same synthetic 6000 × 3200 PNG in all three apps. We used three crops of Hannes Röst’s Fronalpstock photo (CC BY-SA 3.0), taking turns over the five rounds and identical across apps within each round.

All 45 files opened at the original dimensions and took less space. The quality settings and file sizes differed. TinyPNG made the smallest compressed JPEGs and MAZANOKE the largest. Only the three jobs all three apps completed count toward these grades. We checked for the end of TinyPNG’s and MAZANOKE’s PNG and WebP jobs twice a second, so those times may be up to half a second too long. Squoosh’s score of 50.2 sits right on the C line, which starts at 50. When we recalculated from random mixes of the five rounds, it came out D about one time in nine. TinyPNG’s times varied the most, as its work happens over the internet. We closed and reopened Chrome once partway through, and this Mac ran a newer version of macOS than in our December 27 test. We also ran the jobs with real clicks and file choosing, leaving out the time our script took to click each button after it appeared. That gave MAZANOKE an A (100), Squoosh a C (62.5) and TinyPNG a D (16.6).

Source photo: [Fronalpstock big.jpg](https://commons.wikimedia.org/wiki/File:Fronalpstock_big.jpg) by Hannes Röst, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), in three crops. We used the same nine source files as on December 27, as new copies that differ only in hidden file details, so the pixels are identical. The Mac ran macOS 26.6.2 (December 27: 26.3.1) with a new Chrome profile at default zoom, and loaded each site once before timing.

Compression came first, then conversion. Squoosh, MAZANOKE and TinyPNG ran in that order for compression, and MAZANOKE, TinyPNG and Squoosh for conversion, with each order reversed in rounds two and four. No runs overlapped. All 45 runs finished and none was thrown away. Between the eleventh and twelfth runs the timing script stopped because macOS photo analysis had stayed busy for ten minutes. We closed and reopened Chrome, paused photo analysis for the remaining runs and resumed it afterwards.

The largest ranges divided by the median were TinyPNG’s PNG at 38%, TinyPNG’s JPEG at 20% and Squoosh’s JPEG at 18%.

Times in milliseconds, in round order. Each job uses the median of all five runs. We give each app a tenth of a second beyond the fastest median before deducting points.

| App      | Task                                |   Round 1 |   Round 2 |   Round 3 |   Round 4 |   Round 5 |
| -------- | ----------------------------------- | --------: | --------: | --------: | --------: | --------: |
| TinyPNG  | Compress a 9000 × 4400 JPEG         | 24299.682 | 24853.457 | 29391.679 | 25856.536 | 24890.011 |
| TinyPNG  | Compress a 6000 × 3200 PNG          |  5390.664 |  7429.841 |  5387.894 |  6420.324 |  5398.664 |
| TinyPNG  | Convert an 8700 × 4300 JPEG to WebP | 27819.799 | 27880.526 | 28366.666 | 27914.263 | 26326.342 |
| Squoosh  | Compress a 9000 × 4400 JPEG         |  3304.007 |  2857.124 |  2841.882 |  2815.351 |  2792.711 |
| Squoosh  | Compress a 6000 × 3200 PNG          |  7324.569 |  6599.243 |  6609.043 |  6717.687 |  6742.640 |
| Squoosh  | Convert an 8700 × 4300 JPEG to WebP |  3118.288 |  3126.433 |  3119.054 |  3131.331 |  3136.494 |
| MAZANOKE | Compress a 9000 × 4400 JPEG         |  1161.499 |  1156.974 |  1157.253 |  1154.815 |  1170.975 |
| MAZANOKE | Compress a 6000 × 3200 PNG          |  2070.381 |  2060.278 |  2030.756 |  2046.898 |  2043.453 |
| MAZANOKE | Convert an 8700 × 4300 JPEG to WebP |  2700.511 |  2701.302 |  2700.072 |  2702.887 |  2701.552 |
