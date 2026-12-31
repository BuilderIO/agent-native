# LibreOffice Calc and GridCraft on a Mac

December 28, 2026

LibreOffice Calc 26.8.4.1 and GridCraft web 0.20.0 in Chrome 159.0.8154.113 on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2, at 1920 × 1080. Both held the 120,000-row workbook from the [Google Sheets test](../google-sheets-gridcraft/README.md) (SHA-256 def0fc019adfbe6c546b2c57ef064fe0f9a74dc4bc1f3462bdf48014f566f3f1), with a fresh copy for each job. Google Sheets wasn't run here.

Milliseconds in round order

| App              | Task                                | Times               |
| ---------------- | ----------------------------------- | ------------------- |
| LibreOffice Calc | Recalculate after changing one rate | 315, 271, 262       |
| LibreOffice Calc | Paste 60,000 rows                   | 520, 526, 544       |
| LibreOffice Calc | Sort by three columns               | 14770, 15240, 15121 |
| GridCraft        | Recalculate after changing one rate | 2120, 2135, 2130    |
| GridCraft        | Paste 60,000 rows                   | 3014, 3283, 3097    |
| GridCraft        | Sort by three columns               | 5540, 5845, 5807    |

- A script drove both apps, so times leave out menus. Each time starts with the command and ends at the last large change in the cells. Three quiet seconds after it aren't counted.
- LibreOffice Calc's end came from window pictures about 30 ms apart, GridCraft's from Chrome's screencast. The Calc window was 1920 × 961 and GridCraft's page 1340 × 1040.
- One untimed practice per app. Calc went first in rounds 1 and 3, GridCraft in round 2.
- All 18 counted runs passed their cell checks. GridCraft also passed save and reopen.
- The first GridCraft practice ran all three jobs on one copy. It was replaced by a practice with one job per launch before counting.
- Two newer tests on two other setups found that Calc also sorts sooner than GridCraft. This test is being replaced.
- Our [older Excel test](../excel/speed.md) had LibreOffice Calc sort in 2.6 seconds, against about 15 here. It used another workbook, LibreOffice 26.8.3 and a faster Mac (M4 Max). We haven't tested which of these makes the difference, so don't compare the two times. The Excel guide's grades no longer use the older test.
