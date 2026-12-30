# GenOffice Sheets and LibreOffice Calc on a Mac

December 30, 2026. GenOffice Sheets 0.15.893 and LibreOffice Calc 26.8.4.1 on one Mac mini (Mac16,10, M4, 16 GB, macOS 26.6.2, 1920 × 1080). This replaces the [Linux test of December 26](linux-sheets.md), which stays on file. The four-app Mac test uses different jobs and apps, and its grades stay separate.

| Job                            | GenOffice Sheets median | LibreOffice Calc median |
| ------------------------------ | ----------------------: | ----------------------: |
| Open and jump to the last cell |                 4.152 s |                 1.496 s |
| Find all 120 matches           |                 2.531 s |                 1.881 s |
| Save an edited copy            |                 1.590 s |                 1.563 s |
| Score and grade                |                  67.0 C |                   100 A |

Save is a tie: the medians are 27 ms apart. Calc opened the file and finished Find sooner in all three rounds.

## Workbooks

- Open and Save: 120,000 rows and eight columns (SKU, Depot, Bin, Units, Price, Lot, Status, Receipt), no formulas. SHA-256 `f8ff035a412e75d083625211f3cf85be9ed6a9869999c205cb9dc21b3623075d`.
- Find: the same columns with 600,000 rows, `NEEDSREVIEW` in every 5,000th row, 120 matches. SHA-256 `a4e7ece0c84aa9bd3d71f2b7888f325754581d5bc8e12fe16546f0a67f0fecc8`.

GenOffice's disk image SHA-256 was `e89fbe152c5be414b9bd1ae6fd696471f521a69710f8bc0a13c6269049457ae0`. GenOffice ran behind a dead proxy, so it had no network.

## What the clocks include

Each job used a fresh profile, a restored file and a new process with the window maximized. The end rule was fixed before the first round. ScreenCaptureKit saved a full lossless frame on every change, up to 60 a second, on the same clock as the input events. Clocks start at button-down or key-down, including the 30 ms hold.

- Open starts with Open in the file chooser. Cmd+End is sent as soon as the first rows appear. It ends when rows up to 120001 and `END120000` are complete and readable.
- Find starts with the first typed letter of `NEEDSREVIEW` in an empty field and ends with the full result list, the count of 120 and final visible cells. Find All is clicked right after typing in Calc and when the match count appears in GenOffice. The script's 150 ms pause before the click comes off Calc. GenOffice ends on its current-match outline, which the pause does not move.
- Save starts with Save in the save window after D2 changes from 1 to 777777. It ends at the last change to the new file or to the window outside the toolbar, name box, formula bar, status bar and Calc's sidebar icons. Only the time from Calc's format question being drawn to our click comes off. GenOffice's reload after saving counts.

## All counted times in milliseconds

GenOffice went first in rounds 1 and 3, Calc in round 2.

| App and job        | Round 1 | Round 2 | Round 3 |
| ------------------ | ------: | ------: | ------: |
| GenOffice Open     |    4149 |    4152 |    4155 |
| GenOffice Find All |    2531 |    2540 |    2527 |
| GenOffice Save     |    1590 |    1602 |    1587 |
| Calc Open          |    1496 |    1481 |    1500 |
| Calc Find All      |    1881 |    1836 |    1903 |
| Calc Save          |    1571 |    1563 |    1541 |

All six saved copies had 120,001 rows, D2 = 777777 and the last receipt `END120000`, and the originals were unchanged. A blind reader matched the end frames. Leaving out any one round gave GenOffice 66.6 to 67.2.

## Limits

- Round 1 began with macOS's `duetexpertd` using about 90% of one of ten cores. Round 3 has no processor sample.
- The counted area for Calc was narrowed to leave out its sidebar icons after the rule was written and before round 1.
