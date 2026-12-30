# Excel, LibreOffice Calc, GenOffice Sheets and GridCraft on a Mac

December 28, 2026

We timed three jobs in four apps on one MacBook Pro with an M4 Max, 48 GB of memory and macOS 27.2.

- Excel 16.118
- LibreOffice Calc 26.8.4.1
- GenOffice Sheets 0.15.893
- GridCraft’s web edition 0.20.0, as its makers publish it, in Chrome 159.0.8154.113 with a fresh profile for each run

The workbook has 120,000 rows and about 600,000 formulas. We used real clicks and keys.

We chose three jobs that all four apps can finish. [Our earlier test](speed.md) also covered recalculating, filtering, sorting and refreshing a PivotTable. GenOffice Sheets didn’t recalculate this workbook and refused to sort it or refresh its PivotTable, so it couldn’t be compared on those jobs. The grades here don’t cover them.

- **Open:** from the click on Open to the last large change in the cells.
- **Paste:** from Command-V into a new sheet to the last large change in the cells. We pasted 10,000 rows and 12 columns, copied to the clipboard as tab-separated plain text from outside the apps. Calc shows an import window first. Its time covers the wait for that window and the wait after the click on OK.
- **Save a copy:** the wait for the save window, plus the wait from the click on Save to the finished file. Calc’s time includes the wait for its file format question.

The time we spent choosing a name or answering a window doesn’t count.

We pasted 10,000 rows because GridCraft’s web edition 0.20.0 cuts a Command-V paste off after 1,048,576 characters. Agent-Native Desktop 0.2.2395 and later fixes that.

## Times

Milliseconds in rounds 1, 2 and 3

| App              | Job               | Times            | Median | Range / median |
| ---------------- | ----------------- | ---------------- | ------ | -------------- |
| Microsoft Excel  | Open              | 2679, 2781, 2804 | 2781   | 4.5%           |
| Microsoft Excel  | Paste 10,000 rows | 197, 232, 204    | 204    | 17.2%          |
| Microsoft Excel  | Save a copy       | 2352, 2096, 2510 | 2352   | 17.6%          |
| LibreOffice Calc | Open              | 6703, 6403, 7132 | 6703   | 10.9%          |
| LibreOffice Calc | Paste 10,000 rows | 4135, 5080, 4310 | 4310   | 21.9%          |
| LibreOffice Calc | Save a copy       | 7279, 8660, 8067 | 8067   | 17.1%          |
| GridCraft        | Open              | 8231, 8428, 8199 | 8231   | 2.8%           |
| GridCraft        | Paste 10,000 rows | 265, 360, 276    | 276    | 34.4%          |
| GridCraft        | Save a copy       | 6790, 6985, 6993 | 6985   | 2.9%           |
| GenOffice Sheets | Open              | 1309, 1380, 1255 | 1309   | 9.5%           |
| GenOffice Sheets | Paste 10,000 rows | 3770, 3910, 3872 | 3872   | 3.6%           |
| GenOffice Sheets | Save a copy       | 3329, 2859, 2820 | 2859   | 17.8%          |

Excel scores 79.7, a B. GenOffice Sheets scores 40.7, GridCraft 39.2 and LibreOffice Calc 16.5, each a D.

## Separate Calc check

The grade uses the M4 Max with 48 GB of memory in the table above. On a Mac with an M4 and 16 GB of memory running macOS 26.6.2, we repeated the three jobs in LibreOffice Calc 26.8.4.1. These times are in milliseconds and do not enter the grade.

| Job               | Round 1 | Round 2 | Round 3 | Median |
| ----------------- | ------- | ------- | ------- | ------ |
| Open              | 2964    | 2934    | 2932    | 2934   |
| Paste 10,000 rows | 310     | 330     | 314     | 314    |
| Save a copy       | 3350    | 3338    | 3347    | 3347   |

## Order

1. Excel, GridCraft, Calc, GenOffice Sheets
2. GridCraft, GenOffice Sheets, Excel, Calc
3. GenOffice Sheets, Calc, GridCraft, Excel, then Calc’s Open again

## Other work on this Mac

Other programs were running. We measured how much of the whole processor they used during each job. A job counts when that is under 40% for all four apps and the apps are at most 20 points apart. If not, only the apps out of line repeat it. Our usual limit is 10 points, so this one is looser. Open and Paste in round 1 were 15 points apart. No mix of single rounds changes any app’s letter.

We settled this rule after seeing the first round’s times, but it looks only at the load and never at a time.

| Job               | Round | Excel | GridCraft | Calc | GenOffice Sheets |
| ----------------- | ----- | ----- | --------- | ---- | ---------------- |
| Open              | 1     | 25%   | 34%       | 30%  | 19%              |
| Open              | 2     | 29%   | 38%       | 30%  | 32%              |
| Open              | 3     | 26%   | 33%       | 27%  | 23%              |
| Paste 10,000 rows | 1     | 26%   | 36%       | 21%  | 22%              |
| Paste 10,000 rows | 2     | 32%   | 37%       | 38%  | 33%              |
| Paste 10,000 rows | 3     | 29%   | 31%       | 35%  | 38%              |
| Save a copy       | 1     | 34%   | 31%       | 25%  | 31%              |
| Save a copy       | 2     | 30%   | 34%       | 31%  | 30%              |
| Save a copy       | 3     | 37%   | 36%       | 33%  | 33%              |

## The GridCraft build that Get installs

Get installs Agent-Native’s own build of GridCraft’s web edition 0.20.0, not the makers’ file we timed above. It changes how GridCraft saves and pastes, so we timed both builds on the same day, with the same workbook, jobs and steps. We used another Mac with an M4 chip, 16 GB of memory and macOS 27.2, and Chrome 159.0.8154.113.

Before the first round we decided that two builds match if their medians are within 10% or 100 ms of each other. All three jobs match.

Milliseconds in rounds 1, 2 and 3

| Job               | Makers’ build    | Median | Build that Get installs | Median | Difference |
| ----------------- | ---------------- | ------ | ----------------------- | ------ | ---------- |
| Open              | 6900, 6884, 6958 | 6900   | 6916, 6967, 6968        | 6967   | +1.0%      |
| Paste 10,000 rows | 231, 240, 242    | 240    | 240, 235, 232           | 235    | -2.1%      |
| Save a copy       | 4634, 4772, 4884 | 4772   | 4624, 4835, 4612        | 4624   | -3.1%      |

The makers’ build went first in rounds 1 and 3. Other programs used 15% to 16% of the processor. All six saved copies passed the checks below.

- Makers’ file: gridcraft-web-0.20.0.zip, SHA-256 0ae1cc078775c692fcdb1f034367024d56f41cd143d9e47086f1b63796f07e4e
- The file Get installs: [gridcraft.zip from Agent-Native Desktop 0.2.2425](https://github.com/BuilderIO/agent-native-desktop-releases/releases/download/v0.2.2425/gridcraft.zip), SHA-256 29feabaf9b0d1421a78b38df4682bf12133730f2f3712d6ca6e2276dc06e5c9d

## Repeats

- Round 1’s times come from repeated runs, because the load was too high in earlier ones. Open and Paste come from one repeat and Save from another.
- Calc’s first Open in round 3 ran at 51% load, so we repeated it. The next two repeats opened the workbook in 6811 and 6542 ms, but failed later in the run and left no saved copy to check. We don’t know why they failed. We used the next complete run, 7132 ms. Either of the other times would give Calc the same grade.

## Checks

- Every saved copy from the runs we used has 1,440,025 filled cells and 600,005 formulas in the main sheet, plus all 120,000 pasted cells.
- Excel follows the window size stored in the file, so it opened the workbook in a 1728 × 1084 window. The other apps used 1360 × 920. We opened a copy stored at the smaller size three times. The middle time was 2691 ms, against 2621 ms for the original, so we kept the original.
