# Google Sheets and GridCraft

December 27, 2026

We used the same Excel workbook in both apps in Chrome 159.0.8154.113 on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. The workbook has 120,000 rows and 12 columns of invented sales, with formulas in five of the columns, and is 20.9 MB. Google Sheets worked online and opened it as an Excel file, without converting it. GridCraft web 0.20.0 ran from a copy on that Mac. Every job started from a fresh copy of the workbook.

Milliseconds in round order

| App           | Task                                | Times                         |
| ------------- | ----------------------------------- | ----------------------------- |
| Google Sheets | Recalculate after changing one rate | 5569, 6154, 12406, 7274, 5838 |
| Google Sheets | Paste 60,000 rows                   | 2051, 2026, 2078              |
| Google Sheets | Sort by three columns               | 2339, 2246, 2261              |
| GridCraft     | Recalculate after changing one rate | 2084, 2126, 2118, 2089, 2114  |
| GridCraft     | Paste 60,000 rows                   | 2995, 3260, 2980              |
| GridCraft     | Sort by three columns               | 5381, 5729, 5493              |

## How we timed it

- Recalculating changed one exchange rate from 1 to 1.1. Pasting put 60,000 copied rows into a new sheet. Sorting put all 120,000 rows in order by product, then newest date, then ID.
- We used clicks and keys in Google Sheets. A script gave GridCraft its commands directly, so its times leave out menus.
- Every time ends at the last large change in the cells. The quiet wait we used to confirm that isn't in the time.
- We checked the results on screen in Google Sheets. In GridCraft we read the cells back, then saved and reopened the workbook.
- Google Sheets went first in rounds 1, 3 and 4. GridCraft went first in rounds 2 and 5.
- After round 3 the connection measured 804 Mbps down and 740 up.

## What to know

- Google Sheets' first three recalculations ranged from 5.6 to 12.4 seconds, so we added two rounds for that job in both apps. We don't know why one took 12.4 seconds. Its result was correct.
- In round 2, Google Sheets sorted by the wrong columns because our setup had failed. We left that time out and repeated the sort on a fresh copy.
- We planned to time a filter as well. It failed twice in practice, before any counted round, so we timed pasting instead.
- We first tried a workbook with 30,000 rows. GridCraft finished in under a second, so we used the larger one.
