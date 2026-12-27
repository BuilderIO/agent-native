# Univer Sheets and GridCraft on Linux: paste, fill down and recalculate

December 26, 2026. Univer Sheets 1.7.0 (the free edition) and GridCraft 0.20.0, timed in Chrome for Testing 159.0.8154.112 on the same Linux computer (8 cores, 32 GB of memory), one app at a time in a visible browser window with a new empty profile. The free Univer Sheets cannot open or save Excel files, so it cannot join the Excel test. This test times the same three jobs in both apps instead. GridCraft keeps the speed grade from that Excel test on the guide page.

Both apps ran in Chrome without its sandbox and without shared memory in /dev/shm, so a normal Linux desktop may give different times. Our test script started one Chrome for both apps and set four switches: `--no-sandbox`, `--disable-dev-shm-usage`, `--ozone-platform=wayland` (the display type) and `--window-size=1600,900`. Playwright, the tool that ran the script, also adds its own standard switches. This comes from the script. We didn't save Chrome's full start command during the counted rounds.

## Jobs and data

All jobs use 25,000 data rows. Each app did each job four times, alternating between apps, and every round counted.

1. Paste 25,000 rows of text into a blank sheet.
2. Fill one formula down 25,000 rows: =D2*E2*$H$1 copied from row 2 to row 25,001 with Ctrl+D.
3. Recalculate 25,000 rows after one changed value, with three chained formula columns on every row: F is =D*E*$H$1, G is =F*107/100, and I is =G+D*E.

We checked every result against values worked out separately from the same data, including the last row of the paste, filled cells in the middle and at row 25,001, and the formula and value in the last row of each recalculating column.

We chose Fill Down after practice runs had already shown it slow in Univer Sheets. Sorting the same 25,000 rows took under a second in both apps, so it does not count. This edition of Univer Sheets has no Find and Replace, so that job cannot run in both apps. In testing, GridCraft did not finish pasting 120,000 rows, while Univer Sheets pasted all 120,000 rows correctly. That is why the counted jobs use 25,000 rows.

## Timing

The clock ran from the paste or key press until the screen last changed. We took a screenshot every 300 ms and stopped at the first screenshot of a screen that then stayed unchanged for 3 seconds. Those 3 seconds are not counted. One screenshot took up to 51 ms, so a time can be up to about 351 ms too long. The end of a job is what is visible on screen. Each app gets a tenth of a second per job without a deduction, and a job counts only if at least one app needed a second or more with any one round left out.

Close call: taking the largest possible timing error, about 351 ms, off GridCraft’s times alone would still leave Univer Sheets a grade, but a lower one: 27.9, a D. Taking 351 ms off Univer Sheets’ times instead would leave recalculating under a second, so it would not count and there would be no speed grade. GridCraft slowest paste round was 838 ms against its fastest of 587 ms, and its slowest fill round was 1,049 ms against its fastest of 650 ms. We stopped an earlier run because its rule for the end of a job was faulty. We never looked at its times.

## Rounds (ms)

Paste 25,000 rows: Univer Sheets 1963, 1995, 1970, 1967; GridCraft 838, 587, 616, 742.
Fill one formula down 25,000 rows: Univer Sheets 1425, 1395, 1431, 1405; GridCraft 651, 650, 652, 1049.
Recalculate 25,000 rows after one changed value: Univer Sheets 1151, 1168, 1157, 1119; GridCraft 737, 661, 655, 654.

Median times: paste 1,968.5 ms in Univer Sheets and 679 ms in GridCraft; fill down 1,415 ms and 651.5 ms; recalculate 1,154 ms and 658 ms.
