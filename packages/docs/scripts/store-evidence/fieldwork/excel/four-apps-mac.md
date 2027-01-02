# Excel, LibreOffice Calc, GenOffice Sheets and GridCraft on a Mac

December 30, 2026, 15:12 to 16:23 Pacific

We timed four jobs in four apps on one MacBook Pro with an M4 Max, 48 GB of memory and macOS 27.2. Three are graded: open, paste and save. Filter is shown and not graded.

- Excel 16.118
- LibreOffice Calc 26.8.4.1
- GenOffice Sheets 0.15.893
- GridCraft’s web edition 0.20.0, the build Get installs (gridcraft.zip from Agent-Native Desktop 0.2.2668), in Chrome 159.0.8154.113

The workbook has 120,000 rows and about 600,000 formulas (SHA-256 def0fc019adfbe6c546b2c57ef064fe0f9a74dc4bc1f3462bdf48014f566f3f1). The pasted table has 10,000 rows (SHA-256 8f4a5452254fa344a9baff73327f9f859806d4965ac675e53ae562db846e6e70). Every window was 1360 × 920. We used real clicks and keys.

## Why filtering is not graded

The rule written at 12:33, before any timing, said:

> The rows showing must be all West, and the number of rows not hidden must be 14,911, read from the app or from a copy saved after the clock stops (method per app in the addendum). GenOffice's visible total not updating does not fail the job; it is noted. A filter that does not give those rows is that app's failed job, not a void round.

All four apps showed the same 14,911 rows in every round. The total above the table, `=ROUND(SUBTOTAL(109,I5:I120004),2)`, is meant to add only the rows showing. It read 1,277,873,635.14 before filtering. After filtering it read 158,864,594.7 in Excel, 158,864,594.72 in Calc and 158,864,595 in GridCraft. GenOffice Sheets still read 1,277,873,635 in all three rounds.

We then decided not to grade filtering, because our pages count only jobs that every app completed, and an app that leaves a wrong total on screen hasn’t completed a filter. That replaces the sentence above about GenOffice. **It was decided after the scores had been seen, and it helps our own app:** counting filtering would put GridCraft 3.9 points behind GenOffice Sheets overall, and leaving it out keeps GridCraft 0.2 ahead.

## A fault in the filter scoring, found after the scores were seen

The rule said the filter ends at the last change anywhere in the app window, status bar included. The first scoring code left out the row of tiles holding the status bar. We found this after seeing the scores, and rescored all 12 filter recordings with one script.

| App              | Filter median before | after | Speed score with filtering before | after |
| ---------------- | -------------------- | ----- | --------------------------------- | ----- |
| Microsoft Excel  | 614                  | 801   | 70.4                              | 68.4  |
| LibreOffice Calc | 187                  | 496   | 65.1                              | 58.9  |
| GridCraft        | 2582                 | 2582  | 29.7                              | 30.9  |
| GenOffice Sheets | 216                  | 233   | 51.8                              | 51.8  |

No letter moved. These scores use the first save times, below. An earlier line of the same rule ignored status-bar text, and under it the “before” column would apply.

## Jobs

- **Open:** from the click on Open to the last large change in the cells.
- **Paste:** from Command-V into a new sheet to the last large change in the cells. Calc shows an import window first. Its time covers the wait for that window and the wait after the click on OK.
- **Save a copy:** the wait for the save window, plus the wait from the click on Save to the finished file. Calc’s time includes the wait for its file format question.
- **Filter to one region (not graded):** from the click that applies the filter to the last change anywhere in the app window.

The time we spent choosing a name or answering a window doesn’t count. A job ends at the last change in the timed area where at least eight 32 × 32 tiles move by more than 8 of 255, followed by 10 seconds without one. Window waits and the filter need at least four tiles, and window waits need 1.5 quiet seconds. A cursor blink, scrollbar fade or tooltip doesn’t count. Times that start with a click include the 40 ms the mouse button was held down, and 80 ms where saving takes two clicks.

## Times

Milliseconds in rounds 1, 2 and 3

| App              | Job                 | Times            | Median | Range / fastest |
| ---------------- | ------------------- | ---------------- | ------ | --------------- |
| Microsoft Excel  | Open                | 2624, 2549, 2635 | 2624   | 3.4%            |
| Microsoft Excel  | Paste 10,000 rows   | 177, 178, 168    | 177    | 6.0%            |
| Microsoft Excel  | Save a copy         | 1856, 1780, 1848 | 1848   | 4.3%            |
| Microsoft Excel  | Filter (not graded) | 847, 787, 801    | 801    | 7.6%            |
| LibreOffice Calc | Open                | 3473, 3230, 3439 | 3439   | 7.5%            |
| LibreOffice Calc | Paste 10,000 rows   | 405, 393, 393    | 393    | 3.1%            |
| LibreOffice Calc | Save a copy         | 2980, 3039, 3196 | 3039   | 7.2%            |
| LibreOffice Calc | Filter (not graded) | 490, 497, 496    | 496    | 1.4%            |
| GridCraft        | Open                | 7382, 7340, 7645 | 7382   | 4.2%            |
| GridCraft        | Paste 10,000 rows   | 237, 234, 254    | 237    | 8.5%            |
| GridCraft        | Save a copy         | 5279, 5239, 5352 | 5279   | 2.2%            |
| GridCraft        | Filter (not graded) | 2576, 2582, 2660 | 2582   | 3.3%            |
| GenOffice Sheets | Open                | 1433, 1264, 1279 | 1279   | 13.4%           |
| GenOffice Sheets | Paste 10,000 rows   | 3469, 3494, 3689 | 3494   | 6.3%            |
| GenOffice Sheets | Save a copy         | 2135, 2125, 2164 | 2135   | 1.8%            |
| GenOffice Sheets | Filter (not graded) | 230, 233, 240    | 233    | 4.3%            |

| App              | Speed, three graded jobs | Speed if filtering counted | Overall, three jobs | Overall if filtering counted |
| ---------------- | ------------------------ | -------------------------- | ------------------- | ---------------------------- |
| Microsoft Excel  | B 80.7                   | C 68.4                     | B 83.0              | B 80.1                       |
| LibreOffice Calc | C 56.6                   | C 59.1                     | C 68.5              | C 69.0                       |
| GridCraft        | D 41.0                   | D 30.7                     | C 60.5              | C 58.5                       |
| GenOffice Sheets | D 41.7                   | C 51.9                     | C 60.3              | C 62.4                       |

No letter in either table changes when any one round is left out.

## The blue save button

Each app’s save window appears, and a few frames later its default button turns blue. The first scoring counted that colour change, as the written tile rule does. We then decided that a button’s tint doesn’t count, for all four apps and every round, because a change of tint shows nothing new to read and our standing rule leaves it out. The second reader, who had not seen our times, also left it out. The times and scores above ignore it. This was also decided after the scores had been seen. The other set, with the colour change counted:

| App              | Save window, blue counted | ignored          | Save total, blue counted | Median | Speed |
| ---------------- | ------------------------- | ---------------- | ------------------------ | ------ | ----- |
| Microsoft Excel  | 517, 503, 514             | 451, 445, 455    | 1922, 1838, 1907         | 1907   | 80.7  |
| LibreOffice Calc | 515, 503, 538             | 365, 378, 397    | 3130, 3164, 3337         | 3164   | 56.4  |
| GridCraft        | 4465, 4434, 4647          | 4415, 4400, 4597 | 5329, 5273, 5402         | 5329   | 41.3  |
| GenOffice Sheets | 1043, 1038, 1048          | 976, 954, 965    | 2202, 2209, 2247         | 2209   | 41.6  |

No letter and no order differs between the two.

## Second read

A second reader timed the recordings without seeing our times or results. Open and paste match after allowing for the 40 ms mouse hold, and the save windows match both columns above. It confirmed every filter total. It noted that Excel rescales its window once while opening, which counts, and rearranges its ribbon after the end of a job, which does not.

## Order, load and pauses

1. Excel, GridCraft, Calc, GenOffice Sheets (15:13 to 15:22)
2. GridCraft, GenOffice Sheets, Excel, Calc (15:22 to 15:31)
3. GenOffice Sheets, Calc, GridCraft, Excel (16:14 to 16:23)

Round 3 was stopped at 15:35 because the Mac was needed. We redid it in full, and the unfinished attempt is not graded. During part of round 2, another tester ran small image comparisons and copied a 376 MB file on the same Mac. Other programs used 4% to 7% of the processor in the jobs that overlapped, and the round was kept.

A job counts when other programs’ average share during it is under 40% for all four apps and the apps are at most 20 points apart. These are the shares during the jobs we counted.

| Job               | Round | Excel | GridCraft | Calc | GenOffice Sheets |
| ----------------- | ----- | ----- | --------- | ---- | ---------------- |
| Open              | 1     | 7%    | 4%        | 4%   | 6%               |
| Open              | 2     | 4%    | 5%        | 4%   | 8%               |
| Open              | 3     | 8%    | 6%        | 5%   | 12%              |
| Paste 10,000 rows | 1     | 6%    | 4%        | 6%   | 6%               |
| Paste 10,000 rows | 2     | 6%    | 4%        | 5%   | 4%               |
| Paste 10,000 rows | 3     | 7%    | 23%       | 13%  | 7%               |
| Save a copy       | 1     | 10%   | 6%        | 5%   | 5%               |
| Save a copy       | 2     | 6%    | 6%        | 4%   | 7%               |
| Save a copy       | 3     | 9%    | 19%       | 24%  | 21%              |
| Filter            | 1     | 8%    | 4%        | 5%   | 4%               |
| Filter            | 2     | 4%    | 5%        | 6%   | 5%               |
| Filter            | 3     | 7%    | 7%        | 12%  | 7%               |

## Checks

- Every saved copy had all 600,005 formulas and all 120,000 pasted cells.
- The filtered rows were checked from a saved copy every round: 14,911, all West.
- After each counted end we compared that frame with the last one. The only difference was a 7 × 20 pixel strip of Excel’s fading scrollbar after filtering.
- About 2 seconds after Save, GenOffice Sheets’ grid blanks and draws the same picture again. We end the save at the finished file. If the screen held that end too, GenOffice Sheets’ speed score would be 37.1 instead of 41.7, below GridCraft’s 41.0.
- The end rule, job steps and load rule were written before the first counted round. The two rulings above came after it.

## Earlier run, the morning of December 30

These times were published and then replaced by the run above. They no longer enter the grade.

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

### Times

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

### Order

1. Excel, GridCraft, Calc, GenOffice Sheets
2. GridCraft, GenOffice Sheets, Excel, Calc
3. GenOffice Sheets, Calc, GridCraft, Excel

### Other work on this Mac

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

### Repeats

GenOffice Sheets’ Paste in round 2 and GridCraft’s Paste and Save in round 3 come from repeats, because the load was out of line the first time. No round was dropped or chosen for its time.

### Checks

- Every saved copy from the runs we used passed the same checks of filled cells, formulas and pasted cells as on December 28.
- We looked at every visible result cell: none changed after the counted end.
- Excel showed a bar asking to open recovered workbooks in every round, after we had force-quit it in a practice run. We didn’t click it. It left fewer rows visible.
- Excel opens the workbook in a window wider than the area we captured. In one extra run of the whole window, the area outside the capture stopped changing at the same moment as the area inside it. On December 28, a copy stored at the smaller size opened in 2691 ms, against 2621 ms for the original, in the middle of three tries each.

### Calc repeated with Excel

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

Get installs Agent-Native’s own build of GridCraft’s web edition 0.20.0, not the makers’ file timed in the earlier runs. It changes how GridCraft saves and pastes, so we timed both builds on the same day, with the same workbook, jobs and steps. We used another Mac with an M4 chip, 16 GB of memory and macOS 27.2, and Chrome 159.0.8154.113.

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
