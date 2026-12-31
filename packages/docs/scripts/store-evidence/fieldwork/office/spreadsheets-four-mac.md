# Google Sheets, GridCraft, Univer Sheets and LibreOffice Calc on a Mac

December 30 and 31, 2026

Google Sheets online, GridCraft web 0.20.0, Univer Sheets 1.7.0 (the free edition) and LibreOffice Calc 26.8.4.1 on one MacBook Pro (Mac14,10) with an M2 Pro, 16 GB of memory and macOS 26.5.2. The web apps ran in Chrome 159.0.8154.113. All held the 120,000-row workbook from the [Google Sheets test](../google-sheets-gridcraft/README.md) (SHA-256 def0fc019adfbe6c546b2c57ef064fe0f9a74dc4bc1f3462bdf48014f566f3f1), with a fresh copy for each job. The free Univer Sheets can't open Excel files, so it held the same values and formulas, loaded before timing.

GridCraft was its official web download: `gridcraft-web-0.20.0.zip`, SHA-256 `0ae1cc078775c692fcdb1f034367024d56f41cd143d9e47086f1b63796f07e4e`.

TODO_BUILD_CHECK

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
- The pasted formula columns showed #VALUE! in all four apps. GridCraft's pasted date column showed ##### because it was narrow.
- LibreOffice Calc's sort time depends on the clipboard. After copying from a web page it took about 6 seconds in four tries that aren't in the grade. Two extra LibreOffice Calc sorts were skipped.
