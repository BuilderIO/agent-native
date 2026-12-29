# Excel, GridCraft and LibreOffice Calc: speed

December 22, 2026 · M4 Max, macOS 27.2 · Excel 16.118, GridCraft 0.20.0 and LibreOffice 26.8.3. The workbook has 120,000 rows and about 600,000 formulas. Scripts gave every command. The times leave out how long a command takes to reach each app.

## Scores

| App              | Score | Grade |
| ---------------- | ----- | ----- |
| Microsoft Excel  | 58.4  | C     |
| GridCraft        | 29.0  | D     |
| LibreOffice Calc | 77.0  | B     |

**Since December 28, 2026, the Excel guide’s speed grades come from [a newer test of four apps](four-apps-mac.md).** The scores here are kept as a record.

Five jobs counted toward the grade in this test: recalculating, filtering, sorting, refreshing a PivotTable and saving. For each job we take the middle result of at least three runs and compare it with the fastest app’s. We skip jobs that take every app less than a second and give full credit to any app within a tenth of a second of the fastest, counting only the extra wait beyond that. We average the five ratios with a geometric mean, and the score is 100 divided by that. So a low score means slower than the fastest app here, not slow to use. We also timed starting each app and opening the workbook, but those times don’t count toward the grade, because each app opened at its own window size. For the other five jobs, all windows were the same size. Until December 23, the opening times did count. Leaving them out changed Excel’s score from 63.9 to 58.4, GridCraft’s from 34.3 to 29.0 and LibreOffice Calc’s from 75.7 to 77.0. No letter changed. Scripts gave every command: to Excel through AppleScript from another program, to LibreOffice Calc through a macro running inside it, and to GridCraft through its own control port. Each route has its own delay, so we timed a command that only selects a cell and subtracted it: 0.07 seconds for Excel, 0.05 for LibreOffice Calc and 0.04 for GridCraft. For saving, we subtracted the time until that command returned: 0.03 seconds for Excel and almost nothing for the other two. We also changed the rate by typing it. In every app, the median was within 12% of the script’s. We didn’t check the other jobs that way.

The rule about a tenth of a second and one second was written without seeing any results, but we chose it after these runs. Without it, Excel would get a D and LibreOffice Calc a C. GridCraft would still get a D. The scores would be 47.4 for Excel, 21.5 for GridCraft and 70.2 for LibreOffice Calc.

## Where each job starts and ends

Every app was closed before it was timed starting up and opening the workbook. That job ends when the first screen of cells is complete and the app can answer a question about the last row. The PivotTable ends when the finished table is on screen. We used saved pictures for both, because Excel’s scrollbar and macOS notifications kept changing the screen after the work was done. The comparison ignores differences too faint to see, the strip where Excel’s scrollbar appears and the part of the screen where notifications appear. Recalculating, filtering and sorting end at the last change in the cells. Saving ends when the command has returned and the file has stopped changing. Starting and opening has four runs and the PivotTable three, all in the evening. The other jobs have five: four in the afternoon and one in the evening. Some times varied a lot. Excel recalculated in 0.48 seconds at best and 0.85 at worst. LibreOffice Calc gets its B by about two points, and no grade changes when we leave out any single round. We tested one very large workbook on one Mac, so smaller files may show little difference. Excel ran with AutoSave off and Adobe’s Acrobat add-in loaded, and we didn’t measure whether the add-in slows it down. We tested file compatibility with a newer LibreOffice, 26.8.4.

## Every run we kept, in seconds

The delay of each app's commands is already taken off.

| App              | Job                                 | Round 11 | Round 12 | Round 13 | Round 14 | Round 15 | Median |
| ---------------- | ----------------------------------- | -------- | -------- | -------- | -------- | -------- | ------ |
| Microsoft Excel  | Recalculate after changing one rate | 0.506    | 0.508    | 0.851    | 0.484    | 0.628    | 0.508  |
| Microsoft Excel  | Filter to one region                | 0.577    | 0.569    | 0.553    | 0.587    | 0.544    | 0.569  |
| Microsoft Excel  | Sort by three columns               | 9.765    | 9.643    | 9.568    | 9.682    | 8.906    | 9.643  |
| Microsoft Excel  | Save the workbook                   | 1.102    | 1.120    | 1.111    | 1.523    | 1.054    | 1.111  |
| GridCraft        | Recalculate after changing one rate | 1.699    | 1.708    | 1.624    | 1.657    | 1.564    | 1.657  |
| GridCraft        | Filter to one region                | 1.892    | 1.804    | 1.820    | 1.819    | 1.725    | 1.819  |
| GridCraft        | Sort by three columns               | 2.722    | 2.703    | 2.682    | 2.716    | 2.531    | 2.703  |
| GridCraft        | Save the workbook                   | 2.193    | 2.252    | 2.202    | 2.261    | 2.115    | 2.202  |
| LibreOffice Calc | Recalculate after changing one rate | 0.224    | 0.206    | 0.252    | 0.236    | 0.227    | 0.227  |
| LibreOffice Calc | Filter to one region                | 0.092    | 0.111    | 0.115    | 0.106    | 0.128    | 0.111  |
| LibreOffice Calc | Sort by three columns               | 2.672    | 2.765    | 2.641    | 2.649    | 1.958    | 2.649  |
| LibreOffice Calc | Save the workbook                   | 3.160    | 3.247    | 3.279    | 3.116    | 3.352    | 3.247  |

Starting and opening is shown here for reference and doesn’t count toward the grade.

| App              | Job                                     | Round 22 | Round 23 | Round 24 | Round 25 | Median |
| ---------------- | --------------------------------------- | -------- | -------- | -------- | -------- | ------ |
| Microsoft Excel  | Start the app and open a large workbook | 4.989    | 4.924    | 4.821    | 4.720    | 4.872  |
| GridCraft        | Start the app and open a large workbook | 6.272    | 6.289    | 6.438    | 6.457    | 6.363  |
| LibreOffice Calc | Start the app and open a large workbook | 7.003    | 7.388    | 7.167    | 7.193    | 7.180  |

| App              | Job                  | Round 21 | Round 23 | Round 25 | Median |
| ---------------- | -------------------- | -------- | -------- | -------- | ------ |
| Microsoft Excel  | Refresh a PivotTable | 0.230    | 0.209    | 0.215    | 0.215  |
| GridCraft        | Refresh a PivotTable | 1.892    | 1.966    | 1.919    | 1.919  |
| LibreOffice Calc | Refresh a PivotTable | 0.433    | 0.421    | 0.444    | 0.433  |

Rounds 11 to 14 ran in the afternoon, between 14:10 and 14:31. Round 15 and the rounds for starting up and the PivotTable ran in the evening, between 20:56 and 22:12. Every round keeps its real number. When we check a grade by leaving out a round, we leave out that number for every job and app that used it.

## The time taken off

We selected a cell that was already visible, 20 times in each app after warm-ups, and took the median.

| App              | Until the screen changed | Until the command returned |
| ---------------- | ------------------------ | -------------------------- |
| Microsoft Excel  | 0.067                    | 0.033                      |
| GridCraft        | 0.036                    | 0.002                      |
| LibreOffice Calc | 0.048                    | 0.002                      |

We take off the first number for every job except saving, and the second for saving. GridCraft's filter needs two commands, so it's taken off twice there. GridCraft slides its selection to the new cell, which takes another 0.1 seconds. We don't take that off, because the timed jobs don't move the selection.

## Typing the number instead

We changed the rate five times by typing it and five times by script, in turn. An edit ended when the new numbers were on screen.

| App              | Typed | Script |
| ---------------- | ----- | ------ |
| Microsoft Excel  | 0.293 | 0.329  |
| GridCraft        | 1.648 | 1.617  |
| LibreOffice Calc | 0.264 | 0.236  |

## What we left out

- **Rounds 1 to 10** don't count. Most were too noisy or unfinished. In rounds 9 and 10, a macOS permission message stopped GridCraft from saving, and we dropped both before reading any times.
- **Starting and opening, and the PivotTable, in rounds 11 to 14** were timed again for all three apps, as a new set numbered 21 to 24. The old end point also counted Excel's fading scrollbar and macOS notifications. Round 15 ran after that new set, and it counts only for the other four jobs.
- **Starting and opening in round 21, and the PivotTable in rounds 22 and 24,** were left out for all three apps, because background work differed too much between them. We decided that before reading the times. That left only two PivotTable rounds, so we added round 25, which counts for both jobs. Our log doesn't say which round it stands for.
- **One round of the cell-selection check** was repeated for all three apps, because the screen recorder didn't start for GridCraft.

We planned at least three rounds, and up to five if any app's slowest run was more than 15% above its fastest. That's why round 15 was added.

## Other work on the Mac

Before starting each app, we waited up to a minute for everything else on the Mac to use less than two processor cores in total. In rounds 11 to 14, the Mac never got that quiet, so each app started after a minute anyway. Background work during the jobs still stayed within the limits we'd set before the rounds. Round 15 started on a quiet Mac.

The quieter round doesn’t change any grade. Using only rounds 11 to 14 for recalculating, filtering, sorting and saving, Excel scores 58.4, GridCraft 28.9 and LibreOffice Calc 77.3. Using only round 15, they score 55.0, 28.9 and 75.8.

We checked background work every two seconds. After each job, the script waited two or three seconds to be sure nothing else changed, and we counted background work until one second after that wait. The script already worked that way before round 11. Without that extra second, filtering in round 13 and the PivotTable in round 21 would have been left out too. The PivotTable would then have only two rounds, too few to count, but every app would keep its grade.

We checked the front app before and after each step, not in between.
