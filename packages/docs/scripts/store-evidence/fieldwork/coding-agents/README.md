# Claude Code and OpenCode, timed on the same scripted jobs

December 23, 2026 · Apple M2 Pro, 16 GB of memory, macOS 26.5.2 · Claude Code 2.1.355 and OpenCode 2.6.7, both in a terminal

No AI model ran, so these times say nothing about a model’s speed or the quality of its code. A small program on the same Mac stood in for the model and gave both apps the same scripted replies. Nothing outside the Mac could be reached.

## The jobs

| Job                                    | What was asked                                                                                              | Claude Code, median (range) | OpenCode, median (range) |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------: | -----------------------: |
| Read 40 files and change them          | In a copy of VS Code’s source code, read 40 files, edit all 40 and summarize the change, one step per reply |          3.97 s (3.81–4.15) |    17.99 s (17.86–18.02) |
| Read 200 files                         | In the same project, read 200 files, one per reply                                                          |       10.19 s (10.05–10.61) |    39.75 s (39.69–39.78) |
| Search a large project for 100 phrases | In a copy of Git’s source code, find every line that uses each phrase, 20 searches per reply                |          7.45 s (7.42–7.49) |       5.74 s (5.71–6.02) |

[Every run](runs.csv). Each job had three rounds, after a warm-up that doesn’t count. The app that went first changed every round.

## How each run worked

1. Give the app a new, separate home folder with updates off and a fresh copy of the project. OpenCode kept its undo snapshots on, as it comes.
2. Press Return on the request and start the clock.
3. Stop when the last reply is on screen.
4. Check the work. Each edited file had to match the requested edit exactly, with nothing else in the project changed. Every search had to return the right files, lines and text. For the reading job, we checked that every step was answered and that nothing in the project changed, but not the text each read returned.

Every run passed its check.

**Our own delays are left out.** Each scripted reply waited half a second. That added about 41 seconds to the first job, 101 to the second and 3 to the third, the same in both apps, and we subtracted it. The table of runs shows the times before and after.

**Each app searched in its own way.** OpenCode has a search tool. This version of Claude Code lists none among the tools it offers a model, with or without our test settings, so it ran its own copy of ripgrep in a shell, once per search. Starting the shell is part of its time.

## The grade

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

| App         | Score | Leaving out any one round | With our delays left in |
| ----------- | ----: | ------------------------: | ----------------------: |
| Claude Code | 92, A |                  92 to 93 |                   95, A |
| OpenCode    | 39, D |                        39 |                   85, B |

The last column includes our half-second waits. They make the two totals look closer, even though the difference in seconds stays about the same.

## Jobs we left out

We skip a job if it takes every app less than a second. That left out two we had planned: starting the app (0.18 seconds in Claude Code, 0.34 in OpenCode) and reopening a long conversation (0.21 and 0.49). One of OpenCode’s five reopenings took 2.27 seconds, and we don’t know why.

Reading 200 files was the planned replacement. We added the search job after timing the first jobs and before timing any search.

We dropped the first round of starting the app, because other work on the Mac was much heavier during one app’s run. That left four valid rounds instead of the planned five. Both medians stay below a second whichever round we leave out.
