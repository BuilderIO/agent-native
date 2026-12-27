# Compressing large JPEGs

Median of three rounds per job · Mac · December 27, 2026

We used Chrome 159 on an M4 Mac with 16 GB of memory and macOS 26.3.1 (a). The connection measured about 736 Mbps up and 829 Mbps down. We timed each app from handing it a JPEG to saving the finished JPEG on disk, using its default settings. Each round used a fresh crop of the same photo, identical across the three apps. All 27 files opened at the original dimensions and were smaller than their inputs. The difference between TinyPNG’s fastest and slowest runs on the first image was 25.8% of the median. We kept all three runs.

The apps use different quality settings. These grades cover JPEG compression only. We timed the local WebP and PNG conversions separately.

We cropped [Fronalpstock](https://commons.wikimedia.org/wiki/File:Fronalpstock_big.jpg) by Hannes Röst, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The crops ranged from 3.24 to 4.27 MB. For the three jobs the first round ran TinyPNG, Squoosh, MAZANOKE in rotating order. We reversed each order in round two and restored it in round three. A repeated image in practice finished in 1.36 seconds, which may reflect caching.

Times in milliseconds, in round order. Each job uses the median of all three runs. We give each app a tenth of a second beyond the fastest median before deducting points.

| App      | Task                         |      Round 1 |      Round 2 |      Round 3 |
| -------- | ---------------------------- | -----------: | -----------: | -----------: |
| TinyPNG  | Compress an 8000 × 4300 JPEG | 23135.980708 | 30490.256791 | 28493.128792 |
| TinyPNG  | Compress a 9000 × 4400 JPEG  | 25050.012833 | 26538.090625 | 24487.796167 |
| TinyPNG  | Compress a 10000 × 4500 JPEG | 31122.005625 | 29622.832917 |  28030.92775 |
| Squoosh  | Compress an 8000 × 4300 JPEG |     2729.611 |  2705.534084 |   2735.76875 |
| Squoosh  | Compress a 9000 × 4400 JPEG  |  3175.979291 |  3154.421667 |  3191.638875 |
| Squoosh  | Compress a 10000 × 4500 JPEG |  3240.551917 |  3266.556833 |    3263.3335 |
| MAZANOKE | Compress an 8000 × 4300 JPEG |  1116.389375 |    1109.0305 |  1123.834416 |
| MAZANOKE | Compress a 9000 × 4400 JPEG  |  1127.315917 |  1149.448708 |   1137.28925 |
| MAZANOKE | Compress a 10000 × 4500 JPEG |  1216.756667 |      1220.52 |  1241.520333 |
