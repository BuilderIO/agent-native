# Univer Sheets and GridCraft on a Mac: recalculate, paste and sort

Median of three rounds per job · Mac · December 30, 2026

On December 30, 2026, we timed Univer Sheets 1.7.0, the free edition, and GridCraft’s web edition 0.20.0 in Chrome 159.0.8154.113 on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2, with the same 120,000-row workbook and jobs as the run of December 28. A script sent each app one command per job, with no menus, clicks or keys. GridCraft ran the same jobs in our Google Sheets test, and its times here are within 15% of its times there on every job, so we used it to put Univer Sheets on Google Sheets’ scale.

**Clock:** it started just before the command was sent. **End:** it stopped when every result cell of the job that was visible on screen showed its new value and the result was complete and readable. Cells that need scrolling, status text and anything outside the cells did not count. Full-size frames were saved and watched for 30 seconds of quiet.

Univer Sheets went first in rounds 1 and 3, and GridCraft in round 2. Times varied by at most 6.9% (GridCraft’s paste), so there were no rounds 4 and 5. Cell checks passed for all 18 runs, and a second checker got the same medians from the saved files. Univer Sheets’ “Calculating formulas...” bar was still on screen in the end frames, outside the cells. Its sort re-ordered the rows at about 13 seconds, but the summary cell for the last row changed from 220000 to 133487 only at 27 to 28 seconds, which is where the clock stopped. GridCraft’s pasted date column showed ##### because the column was narrow, and that was its final display.

Times in milliseconds, in round order.

| App           | Task                                | Round 1 | Round 2 | Round 3 |
| ------------- | ----------------------------------- | ------: | ------: | ------: |
| Univer Sheets | Recalculate after changing one rate |   11360 |   11395 |   11344 |
| Univer Sheets | Paste 60,000 rows                   |   31775 |   31999 |   31792 |
| Univer Sheets | Sort by three columns               |   27946 |   27419 |   28063 |
| GridCraft     | Recalculate after changing one rate |    2085 |    2081 |    2102 |
| GridCraft     | Paste 60,000 rows                   |    3057 |    3280 |    3214 |
| GridCraft     | Sort by three columns               |    4976 |    5052 |    5075 |

## The run of December 28

This run stopped at the last large change in the cells, so its sort times left out the late summary cell. The run above replaces it.

| App           | Task                                | Round 1 | Round 2 | Round 3 |
| ------------- | ----------------------------------- | ------: | ------: | ------: |
| Univer Sheets | Recalculate after changing one rate |   11863 |   11935 |   12036 |
| Univer Sheets | Paste 60,000 rows                   |   34402 |   34580 |   34588 |
| Univer Sheets | Sort by three columns               |   13890 |   13935 |   13979 |
| GridCraft     | Recalculate after changing one rate |    2198 |    2216 |    2184 |
| GridCraft     | Paste 60,000 rows                   |    3421 |    3416 |    3472 |
| GridCraft     | Sort by three columns               |    5344 |    5366 |    5445 |

## The run of December 27

GridCraft’s paste here was 17% slower than in the Google Sheets test, too far apart to link, so the run of December 28 replaced it.

| App           | Task                                | Round 1 | Round 2 | Round 3 |
| ------------- | ----------------------------------- | ------: | ------: | ------: |
| Univer Sheets | Recalculate after changing one rate |   11976 |   11925 |   12088 |
| Univer Sheets | Paste 60,000 rows                   |   34130 |   34265 |   34406 |
| Univer Sheets | Sort by three columns               |   13954 |   13990 |   14061 |
| GridCraft     | Recalculate after changing one rate |    2210 |    2208 |    2211 |
| GridCraft     | Paste 60,000 rows                   |    3423 |    3520 |    3504 |
| GridCraft     | Sort by three columns               |    5315 |    5345 |    5448 |
