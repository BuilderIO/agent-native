# Univer Sheets and GridCraft on a Mac: recalculate, paste and sort

Median of three rounds per job · Mac · December 27, 2026

On December 27, 2026, we timed Univer Sheets 1.7.0, the free edition, and GridCraft’s web edition 0.20.0 in Chrome 159.0.8154.113 on the same Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. Both held the same 120,000-row workbook with formulas. The free Univer Sheets can’t open Excel files, so we loaded the same values and formulas into it before timing. Each app recalculated after one changed rate, pasted 60,000 rows and sorted by three columns, three times, alternating which went first. A script gave both apps their commands directly, so the times leave out menus. We stopped at the last large change in the cells and checked every result. Right after sorting, Univer Sheets’ summary cell for the last row still showed the old value. GridCraft ran the same jobs in our Google Sheets test, so we used it to put Univer Sheets on Google Sheets’ scale.

The rented Mac ran the jobs from 19:41 to 19:54 PT. GridCraft went first in round 2. Times varied by at most 2.8%, so there were no rounds 4 and 5. All 18 counted runs passed. After every job both apps held 120,004 rows, 1,440,025 cells and 600,005 formulas, and the recalculated totals, pasted rows and sort order matched. An untimed try at changing the rate after Univer Sheets’ sort stopped the page from responding to the test; we didn’t find the cause.

Workbook SHA-256 starts def0fc019adf. The raw run files are in the test’s working folder, sheets1-1227.

This replaces the two Linux tests, [against GridCraft](univer-gridcraft-linux.md) and [against LibreOffice Calc](univer-calc-linux.md), on the site.

Times in milliseconds, in round order.

| App           | Task                                | Round 1 | Round 2 | Round 3 |
| ------------- | ----------------------------------- | ------: | ------: | ------: |
| Univer Sheets | Recalculate after changing one rate |   11976 |   11925 |   12088 |
| Univer Sheets | Paste 60,000 rows                   |   34130 |   34265 |   34406 |
| Univer Sheets | Sort by three columns               |   13954 |   13990 |   14061 |
| GridCraft     | Recalculate after changing one rate |    2210 |    2208 |    2211 |
| GridCraft     | Paste 60,000 rows                   |    3423 |    3520 |    3504 |
| GridCraft     | Sort by three columns               |    5315 |    5345 |    5448 |
