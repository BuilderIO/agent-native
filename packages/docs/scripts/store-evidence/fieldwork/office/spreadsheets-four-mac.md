# Google Sheets, GridCraft, Univer Sheets and LibreOffice Calc on a Mac

December 30 and 31, 2026

Google Sheets online, GridCraft web 0.20.0, Univer Sheets 1.7.0 (the free edition) and LibreOffice Calc 26.8.4.1 on one MacBook Pro (Mac14,10) with an M2 Pro, 16 GB of memory and macOS 26.5.2. The web apps ran in Chrome 159.0.8154.113. All held the 120,000-row workbook from the [Google Sheets test](../google-sheets-gridcraft/README.md) (SHA-256 def0fc019adfbe6c546b2c57ef064fe0f9a74dc4bc1f3462bdf48014f566f3f1), with a fresh copy for each job. The free Univer Sheets can't open Excel files, so it held the same values and formulas, loaded before timing.

GridCraft was its official web download: `gridcraft-web-0.20.0.zip`, SHA-256 `0ae1cc078775c692fcdb1f034367024d56f41cd143d9e47086f1b63796f07e4e`.

## GridCraft build check

GridCraft in the grade is its own web download. The build our Store installs was compared with it in a separate check on the same Mac, December 31, 2026. It compares GridCraft only with itself and changes no time in the grade.

The Store build was `gridcraft.zip` from Agent-Native Desktop 0.2.2697, SHA-256 `98094507b488a38d0a6d97b157b5370b04c281ea31e36f4f02fa4720e33263f1`, also version 0.20.0. Its engine file differs from the web download's (SHA-256 `010f8015cae08441beecdcebde35c5b8abee10f5f160f3df261a33c866d4e02e` against `251cd50d84806735db1844ce1ae24ace470121871a2b848578a8a2846d2d78e3`, about 54 MB against 39 MB). Desktop 0.2.2703 served the same `gridcraft.zip`.

Five rounds, same workbook, jobs and way of timing as above. The web download went first in rounds 1, 3 and 5, the Store build in rounds 2 and 4. Milliseconds in round order.

| Build        | Task                                | Times                        | Middle |
| ------------ | ----------------------------------- | ---------------------------- | ------ |
| Web download | Recalculate after changing one rate | 2782, 2773, 2790, 2824, 3078 | 2790   |
| Store build  | Recalculate after changing one rate | 2779, 2828, 2809, 2797, 2942 | 2809   |
| Web download | Paste 60,000 rows                   | 3732, 3671, 3983, 3927, 3830 | 3830   |
| Store build  | Paste 60,000 rows                   | 3932, 3885, 3862, 3881, 3809 | 3881   |
| Web download | Sort by three columns               | 6834, 6601, 6734, 6648, 6947 | 6734   |
| Store build  | Sort by three columns               | 6638, 6981, 6629, 6640, 6492 | 6638   |

- By middle time the Store build was 0.7% slower at recalculating, 1.3% slower at pasting and 1.4% sooner at sorting. Single rounds differed by up to 6.5% either way. The rule, set beforehand, was 5% by middle time.
- All 30 recordings counted. No typed keys were missed. Two AI readers agreed on every one.
- Using the Store times for GridCraft in the grade changes no score, grade or order.
- All five pastes in the web download showed ##### in the date column. All five in the Store build showed the dates.
- Both builds waited 12 seconds after loading before the workbook was opened, because the Store build was not ready after 3 seconds and opening did nothing. Loading isn't timed.
- Before every job, for both builds, the site's saved data was cleared, because the Store build brought back the last job's unsaved workbook on reload.
- Handoff was off on the Mac.
- We deleted the practice sort recordings and some test recordings made while setting up. They had gone wrong and showed a file list or a browser find bar with text from other work. No counted recording was deleted.
- Another Mac on our network downloaded files at 01:24:06 to 01:24:45 (510 MB), 01:25:09 to 01:26:34 (1.01 GB), 01:30:13 to 01:31:05 (up to 20 MB) and 01:51:17 to 01:51:34 (510 MB). The counted rounds ran from 01:33 to 02:10, so only the last fell inside them.

## Times in the grade

Milliseconds in round order. Recalculation is rounds 2 to 5, paste and sort are rounds 1 to 5.

| App              | Task                                | Times                             |
| ---------------- | ----------------------------------- | --------------------------------- |
| Google Sheets    | Recalculate after changing one rate | 5396, 5877, 6859, 5991            |
| Google Sheets    | Paste 60,000 rows                   | 9926, 9257, 9117, 10533, 9331     |
| Google Sheets    | Sort by three columns               | 8719, 7449, 9122, 6935, 8116      |
| GridCraft        | Recalculate after changing one rate | 2817, 2772, 2806, 3149            |
| GridCraft        | Paste 60,000 rows                   | 3894, 3728, 4223, 4254, 4033      |
| GridCraft        | Sort by three columns               | 6819, 6734, 6785, 6770, 7402      |
| Univer Sheets    | Recalculate after changing one rate | 20212, 21748, 20335, 20361        |
| Univer Sheets    | Paste 60,000 rows                   | 67364, 68280, 67549, 66349, 67443 |
| Univer Sheets    | Sort by three columns               | 31159, 31091, 32666, 31338, 30997 |
| LibreOffice Calc | Recalculate after changing one rate | 1087, 1024, 1013, 1041            |
| LibreOffice Calc | Paste 60,000 rows                   | 1107, 1101, 1107, 1102, 1122      |
| LibreOffice Calc | Sort by three columns               | 3709, 3772, 3778, 3815, 3916      |

Round 1's recalculation is left out for all four: Google Sheets 6392, Univer Sheets 20270, LibreOffice Calc 1034. GridCraft missed typed keys and the rate became 11 instead of 1.1.

## How we timed it

- Real clicks and keys in all four apps. Recalculating changed one exchange rate from 1 to 1.1. Pasting put 60,000 copied rows (A5:L60004) into a new sheet. Sorting put all 120,000 rows in order by product A to Z, then date newest first, then ID ascending.
- Columns A to L stayed on screen. Zoom was 75% in Google Sheets, 100% in GridCraft and Univer Sheets, and 60% in LibreOffice Calc.
- Each clock ran until the screen was finished. Two AI readers chose each end from the screen pictures, without seeing times or scores, and agreed on every recording. A "Saving…" or "Saved" message never held the clock.
- The clipboard held one short line of plain text before each job.
- The order of the apps changed from round to round. We used the middle time.

## Repeats

- Large files were copied over our network while rounds 2, 4 and 5 ran, so those rounds were run again, and round 4 a third time. The repeats were decided after the results of rounds 1 to 3 had been seen, and what to repeat was chosen from clock times only. The counted set is rounds 1 and 3 as first run, the first repeats of rounds 2 and 5, and the second repeat of round 4.
- One Google Sheets paste was repeated because the Mac got too busy.
- In round 4's first run, GridCraft's recalculation stayed at rate 1: it missed typed keys. That round had already been repeated, and the missed keys were found only when the original was read.
- Using the first runs instead changes no grade, and neither does leaving out any one round.

## Every Google Sheets recording

Seconds. A star marks a counted time.

| Round      | Recalculate     | Paste   | Sort   | Other traffic during the run                |
| ---------- | --------------- | ------- | ------ | ------------------------------------------- |
| 1          | 6.39 (left out) | 9.93\*  | 8.72\* | none known; small traffic possible          |
| 2 original | 6.02            | 10.27   | 8.93   | large copies (all three)                    |
| 2 repeat   | 5.40\*          | 9.26\*  | 7.45\* | none known                                  |
| 3          | 5.88\*          | 9.12\*  | 9.12\* | none known; small traffic possible          |
| 4 original | 6.06            | 9.28    | 9.26   | large copies during the sort                |
| 4 repeat 1 | 6.38            | 9.53    | 6.80   | none known                                  |
| 4 repeat 2 | 6.86\*          | 10.53\* | 6.94\* | none known                                  |
| 5 original | 5.53            | 9.82    | 7.15   | small traffic; large copies during the sort |
| 5 repeat   | 5.99\*          | 9.33\*  | 8.12\* | none known                                  |

## What to know

- Free disk space was 11 to 14 GB in rounds 1 to 3 and 14 to 16 GB in the later runs that count.
- The Agent-Native desktop app was open during every round. The Mac's search indexing was paused while we timed.
- When pasting and sorting, Google Sheets showed the rows first and finished the formulas and totals later.
- The pasted formula columns showed #VALUE! in all four apps. In the version we timed, GridCraft's pasted date column showed ##### because the column was too narrow. The version our Store installs now shows the dates.
- LibreOffice Calc's sort time depends on the clipboard. After copying from a web page it took about 6 seconds in four tries that aren't in the grade. Two extra LibreOffice Calc sorts were skipped.
