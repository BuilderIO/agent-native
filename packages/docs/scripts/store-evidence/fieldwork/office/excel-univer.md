# Selecting cells in Excel for Mac and Univer Sheets

December 21, 2026 · Apple M4 Max · macOS 27.2 · [All 24 measurements in milliseconds](excel-univer.json)

| Task                  | Microsoft Excel median | Univer Sheets median | Valid pairs |
| --------------------- | ---------------------: | -------------------: | ----------: |
| Jump from A1 to A28   |             149.146 ms |            39.276 ms |      6 of 6 |
| Select A2 through A31 |             139.972 ms |            36.755 ms |      6 of 6 |

These times cover two keyboard selections on an open sheet, including animation and screen capture. GridCraft did not participate. We left the results out of the performance grade. The [Google Sheets comparison](README.md#selecting-cells) used a different spreadsheet and measurement method.

## Setup

Excel for Mac 16.118 (26121439) opened a CSV. The Store build of Univer Sheets 1.6.3 ran locally in Chrome 159.0.8154.108 with the default Store patch and no optional mods. We checked all eight served assets against the local build. Both windows measured 1,402 × 1,078 points at 100% zoom and took turns in the foreground.

We loaded the same 186 text values in A1 through F31. To recreate the sheet, use the prefix `Field` in row 1 and `Item` in rows 2 through 31. Append the column letter and two-digit row number to each prefix. For example, A1 contains `FieldA01` and A28 contains `ItemA28`. We verified that the CSV and tab-separated input contained identical cells.

## What we timed

- With A1 selected, type A28 into the name box. Start the clock at Enter. Verify that the highlight moves to A28 and the formula bar shows `ItemA28`.
- With A2 selected, start the clock at Command-Shift-Down Arrow. Verify that the selection covers exactly 30 cells through A31.

Both apps received the same macOS keyboard events. We used a monotonic clock and stopped at the second consecutive capture matching the reference grid. We checked the first column, row labels and selection outline, excluding the name box and formula bar. All starting grids, final captures and delayed checks matched their respective references. Setup, address entry and the delayed check fell outside the timer.

We observed a repeated A1 in Univer’s starting name box while the grid and formula bar correctly showed A1 and its value. We replaced the address before pressing Enter. Excel showed either the selection size or the active cell A2 for the extended selection. Univer showed A2:A31. The grid confirmed the same range in both apps.

We excluded one warmup pair per task. Excel went first on odd jump pairs and even range pairs. The arrays follow pair order. We required matching endpoints, normal memory pressure, unchanged page-out and swap counters, focus and successful input. All six measured pairs qualified for both tasks. We removed no times based on speed. Each median averages the third and fourth values after sorting.
