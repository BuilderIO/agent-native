# Excel for Mac and GridCraft’s web edition

December 27, 2026

We used Excel for Mac 16.118 and GridCraft’s web edition 0.20.0 on one Mac with an M4 Max and macOS 27.2. GridCraft ran locally in a visible Chrome 159 window with its own profile. Both apps opened fresh copies of the same workbook, with 120,000 rows, 12 columns and about 600,000 formulas. We alternated which app went first and checked the result after each job.

- **Recalculate:** we typed 1.1 over an exchange rate of 1. The clock started with Return.
- **Paste:** we copied 60,000 rows and 12 columns, then chose a cell on another sheet. The clock started with Return.
- **Sort:** we sorted by product, then newest date, then ID, with headers on. The clock started with the click on OK.

Each job ended with the last large change in the cells, once they had stayed still for 15 seconds. Keys and clicks started every timed job in both apps. In GridCraft, a script selected the rows to copy or sort before the clock started.

Milliseconds in round order

| App             | Task                               | Times                        | Median | Range / median |
| --------------- | ---------------------------------- | ---------------------------- | ------ | -------------- |
| Microsoft Excel | Recalculate 120,000 rows           | 404, 456, 392, 456, 391      | 404    | 16.1%          |
| Microsoft Excel | Paste 60,000 rows                  | 1187, 663, 658, 656, 672     | 663    | 80.1%          |
| Microsoft Excel | Sort 120,000 rows by three columns | 10183, 10252, 10186          | 10186  | 0.7%           |
| GridCraft       | Recalculate 120,000 rows           | 2667, 2713, 2928, 2647, 2625 | 2667   | 11.4%          |
| GridCraft       | Paste 60,000 rows                  | 3065, 3137, 3156, 3122, 3089 | 3122   | 2.9%           |
| GridCraft       | Sort 120,000 rows by three columns | 7144, 6771, 6839             | 6839   | 5.5%           |

Excel scores 87.99, a B, and GridCraft 35.88, a D.

## Checks

- With the rate at 1.1, both apps gave a total margin of 180363362.14.
- After every paste, the last row held ID 160000.
- After every sort, the first row was ID 173642 and the last was ID 133487 in both apps.

## Pasting with Command-V in GridCraft

Pasting the same 60,000 rows with Command-V filled 13,053 rows and stopped, both times we tried. After 60 seconds no more had arrived. GridCraft showed no error, and its status bar still said “Select destination and press Enter or choose Paste”. Return pasted every row, so the timed test uses Return in both apps.

We then copied the same rows from a text file in TextEdit on another Mac and pressed Command-V in a new, empty GridCraft workbook. It stopped at row 13,053 again, with no error. That row was cut off partway: one amount read 875 instead of 8751.96, and the four cells after it were empty. The first 1,048,576 characters of the copied text end at that same point, so GridCraft seems to cut a paste off there.

On December 28, 2026 we repeated this in GridCraft inside Agent-Native Desktop 0.2.2395, the first public version with the fix. We copied the same text from TextEdit and pressed Command-V in cell A1 of a new workbook. All 60,000 rows arrived: 720,000 filled cells, row 60,000 matched the source, H13053 read 8751.96, and column E added up to 12,023,823. We didn’t time this paste, and we haven’t checked a copy of GridCraft running in a browser with the fix.

## What to know about the times

- Excel’s first paste took 1187 ms and the other four 656 to 672 ms. We kept it.
- Excel’s first paste attempts in rounds 1 and 3 failed because our setup missed a click or a key, so nothing was pasted. We fixed the setup and repeated the job. GridCraft hadn’t started that job yet.
- Other work was running on this Mac. It was busiest before the fourth paste in both apps and GridCraft’s fifth recalculation, and those times match the other rounds.
- After GridCraft’s sort settled on screen, the app used up to half a second more of processor time. We stop the clock at the last large change on screen in both apps. Ending every job in both apps when the processor goes quiet would give Excel 89.99, still a B, and GridCraft 36.43, still a D.
- Excel’s B applies to these three jobs against GridCraft’s web edition. It has a C in [our test with LibreOffice Calc](../excel/speed.md), which covers five jobs and GridCraft’s Mac app.
