# Univer Sheets and GridCraft on a Mac: recalculate, paste and sort

Median of three rounds per job · Mac · December 28, 2026

On December 28, 2026, we timed Univer Sheets 1.7.0, the free edition, and GridCraft’s web edition 0.20.0 in Chrome 159.0.8154.113 on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2, with the same 120,000-row workbook, jobs and harness as the run of December 27. A script gave both apps their commands directly. GridCraft ran the same jobs in our Google Sheets test, and its times here are within 15% of its times there on every job, so we used it to put Univer Sheets on Google Sheets’ scale.

GridCraft went first in round 2. Times varied by at most 1.9%, so there were no rounds 4 and 5. Cell checks passed for every run. Univer Sheets’ “Calculating formulas...” bar was still running in the last frame of a paste, so its paste time is a floor. After its sort, the summary cell for the last row still showed the old value (220000, where GridCraft shows 133487). Node 26.13.1 drove this run (22.14.0 on December 27).

Times in milliseconds, in round order.

| App           | Task                                | Round 1 | Round 2 | Round 3 |
| ------------- | ----------------------------------- | ------: | ------: | ------: |
| Univer Sheets | Recalculate after changing one rate |   11863 |   11935 |   12036 |
| Univer Sheets | Paste 60,000 rows                   |   34402 |   34580 |   34588 |
| Univer Sheets | Sort by three columns               |   13890 |   13935 |   13979 |
| GridCraft     | Recalculate after changing one rate |    2198 |    2216 |    2184 |
| GridCraft     | Paste 60,000 rows                   |    3421 |    3416 |    3472 |
| GridCraft     | Sort by three columns               |    5344 |    5366 |    5445 |

## The run of December 27

GridCraft’s paste here was 17% slower than in the Google Sheets test, too far apart to link, so the run above replaces it.

| App           | Task                                | Round 1 | Round 2 | Round 3 |
| ------------- | ----------------------------------- | ------: | ------: | ------: |
| Univer Sheets | Recalculate after changing one rate |   11976 |   11925 |   12088 |
| Univer Sheets | Paste 60,000 rows                   |   34130 |   34265 |   34406 |
| Univer Sheets | Sort by three columns               |   13954 |   13990 |   14061 |
| GridCraft     | Recalculate after changing one rate |    2210 |    2208 |    2211 |
| GridCraft     | Paste 60,000 rows                   |    3423 |    3520 |    3504 |
| GridCraft     | Sort by three columns               |    5315 |    5345 |    5448 |
