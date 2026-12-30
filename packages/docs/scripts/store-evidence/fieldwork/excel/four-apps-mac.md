# Excel, LibreOffice Calc, GenOffice Sheets and GridCraft on a Mac

December 30, 2026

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

A job ends at the last change in the timed area where at least eight 32 × 32 tiles move by more than 8 of 255 in red, green or blue, followed by 10 seconds without one. Window waits end at the last change of at least four tiles before 1.5 quiet seconds. A cursor blink, scrollbar fade or tooltip doesn’t count. The finished file is found by its size and time stamp. Times that start with a click include the 40 ms the mouse button was held down: every Open, Calc’s Paste and every Save. GridCraft and Calc click twice to save, so their Save includes 80 ms.

We pasted 10,000 rows because GridCraft’s web edition 0.20.0 cuts a Command-V paste off after 1,048,576 characters. Agent-Native Desktop 0.2.2395 and later fixes that.

## Times

Milliseconds in rounds 1, 2 and 3

| App              | Job               | Times            | Median | Range / median |
| ---------------- | ----------------- | ---------------- | ------ | -------------- |
| Microsoft Excel  | Open              | 2688, 2660, 2739 | 2688   | 2.9%           |
| Microsoft Excel  | Paste 10,000 rows | 200, 194, 186    | 194    | 7.2%           |
| Microsoft Excel  | Save a copy       | 2104, 2218, 2059 | 2104   | 7.6%           |
| LibreOffice Calc | Open              | 3999, 3809, 4823 | 3999   | 25.4%          |
| LibreOffice Calc | Paste 10,000 rows | 426, 424, 410    | 424    | 3.8%           |
| LibreOffice Calc | Save a copy       | 3734, 3836, 3362 | 3734   | 12.7%          |
| GridCraft        | Open              | 7950, 7795, 7895 | 7895   | 2.0%           |
| GridCraft        | Paste 10,000 rows | 250, 243, 250    | 250    | 2.8%           |
| GridCraft        | Save a copy       | 5624, 5514, 5638 | 5624   | 2.2%           |
| GenOffice Sheets | Open              | 1349, 1364, 1353 | 1353   | 1.1%           |
| GenOffice Sheets | Paste 10,000 rows | 3802, 3794, 3816 | 3802   | 0.6%           |
| GenOffice Sheets | Save a copy       | 2801, 2645, 2576 | 2645   | 8.5%           |

Excel scores 81.5, a B. LibreOffice Calc scores 53.0, a C. GridCraft scores 41.6 and GenOffice Sheets 40.1, each a D.

## Order

1. Excel, GridCraft, Calc, GenOffice Sheets
2. GridCraft, GenOffice Sheets, Excel, Calc
3. GenOffice Sheets, Calc, GridCraft, Excel

## Other work on this Mac

Before each job we waited until at least 60% of the processor was idle and other programs used at most 30%. A job counts when other programs’ average share during it is under 40% for all four apps and the apps are at most 20 points apart. If not, only the apps out of line repeat it. These are the shares during the jobs we counted.

| Job               | Round | Excel | GridCraft | Calc | GenOffice Sheets |
| ----------------- | ----- | ----- | --------- | ---- | ---------------- |
| Open              | 1     | 10%   | 16%       | 14%  | 16%              |
| Open              | 2     | 9%    | 6%        | 7%   | 14%              |
| Open              | 3     | 23%   | 24%       | 21%  | 9%               |
| Paste 10,000 rows | 1     | 16%   | 14%       | 19%  | 20%              |
| Paste 10,000 rows | 2     | 12%   | 7%        | 9%   | 7%               |
| Paste 10,000 rows | 3     | 10%   | 9%        | 11%  | 6%               |
| Save a copy       | 1     | 15%   | 23%       | 17%  | 25%              |
| Save a copy       | 2     | 14%   | 16%       | 11%  | 12%              |
| Save a copy       | 3     | 16%   | 22%       | 9%   | 12%              |

## Repeats

GenOffice Sheets’ Paste in round 2 and GridCraft’s Paste and Save in round 3 come from repeats, because the load was out of line the first time. No round was dropped or chosen for its time.

## Checks

- Every saved copy from the runs we used passed the same checks of filled cells, formulas and pasted cells as on December 28.
- We looked at every visible result cell: none changed after the counted end.
- Excel showed a bar asking to open recovered workbooks in every round, after we had force-quit it in a practice run. We didn’t click it. It left fewer rows visible.
- Excel opens the workbook in a window wider than the area we captured. In one extra run of the whole window, the area outside the capture stopped changing at the same moment as the area inside it. On December 28, a copy stored at the smaller size opened in 2691 ms, against 2621 ms for the original, in the middle of three tries each.

## Calc repeated with Excel

The same morning we ran five more rounds of Calc, four of them with Excel as a control. These times don’t enter the grade. From the release of the mouse button, Calc’s medians were 4056 ms to open, 391 ms to paste and 3908 ms to save, and Excel’s were 2701, 207 and 2046 ms.

## First test, December 28

The same three jobs on the same Mac and app versions. The end of a job was read as the last large change on screen, without the rule above, and times started when the button was released. These times no longer enter the grade. Calc’s were much slower than on December 30, and we don’t know why.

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

### Separate Calc check

The December 28 times above come from the M4 Max with 48 GB of memory. On a Mac with an M4 and 16 GB of memory running macOS 26.6.2, we repeated the three jobs in LibreOffice Calc 26.8.4.1. These times are in milliseconds and do not enter the grade.

| Job               | Round 1 | Round 2 | Round 3 | Median |
| ----------------- | ------- | ------- | ------- | ------ |
| Open              | 2964    | 2934    | 2932    | 2934   |
| Paste 10,000 rows | 310     | 330     | 314     | 314    |
| Save a copy       | 3350    | 3338    | 3347    | 3347   |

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
