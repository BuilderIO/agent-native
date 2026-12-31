# Conductor, T3 Code and Emdash

December 30, 2026

December 30, 2026 · We used Conductor 0.107.2, T3 Code Beta 0.1.18 and Emdash 1.2.29 on one Mac with an M4, 16 GB of memory and macOS 27.0.1. Nothing was sent to an AI model. Conductor was signed in, T3 Code had no AI provider set up and Emdash used OpenCode 2.6.7.

We recorded the screen at 60 frames a second. Each job ended at the last large change in the window, or when a button that was still missing appeared just after it, as Conductor’s microphone button does. The quiet time after it, six seconds for cloning and five for the other jobs, doesn’t count. The apps took turns going first.

For cloning, we copied a 21,501-file project and added up how long each app took to respond to every click and Return until the new project’s chat was ready for typing. Typing and our own pauses don’t count. Conductor needed four inputs and the others five. We used the middle time of three rounds.

For reopening, we quit the app, waited a minute and timed from a click in the Dock until the cloned project’s chat was ready for typing. We tried this three times in each of three rounds. Conductor reopened the project in about 1 to 2 seconds on some tries and 4 to 6 seconds on others, while T3 Code took 1.7 to 2.8 seconds across its nine tries. For the reopening job only, the times below and the grades use the second try of each round. We don’t know why Conductor’s times vary. We chose those tries after seeing the times, because they are less favorable to our own app. Using every valid reopening try instead, the speed scores are 94.6 rather than 86.2 for T3 Code, 41.5 rather than 34.8 for Emdash and 36.1 rather than 43.6 for Conductor. That would also put Emdash ahead of Conductor on speed, so we don’t call either one faster. We left out two Conductor tries that opened a different project.

T3 Code’s overall score is 89.9, just under the 90 where an A starts. A small highlight in its project search, which appears just after cloning’s first click, was counted against it because it’s our app. Leaving it out would give 90.2. We didn’t count highlights or color changes against the other apps.

For the terminal, we pressed Return on a command that shows a 110 MB file with 5 million lines and timed until the last line appeared. Each app kept its usual terminal size. We used the middle time of three rounds.

The Mac was restarted during the test, and round 2 was run again from the start afterwards. One macOS background task was paused for the last four jobs.

Milliseconds in round order. Reopening lists the second try of each round. The first Emdash reopening time is the least it took: the recording stopped before that try finished.

| App       | Task                               | Times                     |
| --------- | ---------------------------------- | ------------------------- |
| Conductor | Show a 110 MB file in the terminal | 19601.5, 19896.4, 19763.3 |
| Conductor | Reopen the app                     | 1278.5, 1142.3, 2055.9    |
| Conductor | Clone a 21,501-file project        | 1974.2, 1971.2, 2128.5    |
| T3 Code   | Show a 110 MB file in the terminal | 1549.0, 1486.3, 1539.3    |
| T3 Code   | Reopen the app                     | 1821.6, 1706.2, 2687.4    |
| T3 Code   | Clone a 21,501-file project        | 2581.9, 2448.6, 2422.9    |
| Emdash    | Show a 110 MB file in the terminal | 3028.5, 3013.0, 3030.9    |
| Emdash    | Reopen the app                     | 7308.5, 7798.3, 7867.0    |
| Emdash    | Clone a 21,501-file project        | 10116.7, 4399.6, 4708.5   |

All reopening tries, three per round. Tries marked x opened a different project and aren’t used. The try marked \* is a lower bound.

| App       | Round 1                  | Round 2                 | Round 3                |
| --------- | ------------------------ | ----------------------- | ---------------------- |
| Conductor | x6063.5, 1278.5, 4096.9  | x6246.5, 1142.3, 4142.6 | 5714.6, 2055.9, 5603.9 |
| T3 Code   | 2470.8, 1821.6, 1789.4   | 2215.3, 1706.2, 1695.9  | 2719.8, 2687.4, 2843.9 |
| Emdash    | 7788.0, 7308.5\*, 7679.0 | 5178.4, 7798.3, 7741.8  | 5230.1, 7867.0, 7904.3 |

## Second reader

A second reader went through all 78 recorded steps without seeing any times. Sixteen steps are listed here: the 13 where the reader stopped more than one frame before we did, and three more with the same kind of change. Times are milliseconds from the click or key for one cloning step.

We kept our end where a menu or dialog was still moving, fading in or dimming the window behind it. We moved our end where only a button’s shade was still changing.

| App       | Round | Step | What was still changing   | Our first end |   Used |
| --------- | ----: | ---: | ------------------------- | ------------: | -----: |
| Conductor |     1 |    3 | dimming behind the dialog |         190.7 |  190.7 |
| Conductor |     2 |    3 | dimming behind the dialog |         191.0 |  191.0 |
| Conductor |     3 |    3 | dimming behind the dialog |         198.3 |  198.3 |
| Conductor |     1 |    2 | menu fading in            |         193.0 |  193.0 |
| Conductor |     2 |    2 | menu fading in            |         209.6 |  209.6 |
| T3 Code   |     1 |    2 | command menu fading in    |         314.5 |  314.5 |
| T3 Code   |     2 |    2 | command menu fading in    |         294.6 |  294.6 |
| T3 Code   |     3 |    2 | command menu fading in    |         296.9 |  296.9 |
| Emdash    |     1 |    2 | dialog growing into place |         342.4 |  342.4 |
| Emdash    |     2 |    2 | dialog growing into place |         363.4 |  363.4 |
| Emdash    |     1 |    3 | only a button’s shade     |        1760.2 | 1726.9 |
| Emdash    |     2 |    3 | only a button’s shade     |        1744.2 | 1710.9 |
| Emdash    |     3 |    3 | only a button’s shade     |        1670.5 | 1637.1 |
| Emdash    |     1 |    4 | only a button’s shade     |         251.7 |  218.3 |
| Emdash    |     2 |    4 | only a button’s shade     |         297.3 |  213.9 |
| Emdash    |     3 |    4 | only a button’s shade     |         276.1 |  209.5 |

## Separate OpenCode Desktop and Conductor check

On December 28, 2026, we compared OpenCode Desktop 2.6.7 with Conductor 0.107.2 on an M4 Mac with 16 GB of memory and macOS 27.0.1. We used the same 21,501-file project and recorded at 60 frames per second. Conductor went first in rounds one and three, OpenCode in round two. No AI model ran.

Only the terminal task had the same starting and finishing conditions. OpenCode needed an existing session for its terminal, so we created a blank one through the bundled local API before timing. We timed from pressing Return until the last of five million lines and the shell prompt appeared. Both were visible in all six runs.

| Terminal output, 110 MB | Round 1 (ms) | Round 2 (ms) | Round 3 (ms) | Median (ms) |
| ----------------------- | -----------: | -----------: | -----------: | ----------: |
| OpenCode Desktop        |        823.0 |        825.9 |        816.3 |       823.0 |
| Conductor               |     20,487.4 |     20,264.5 |     20,503.9 |    20,487.4 |

Searching the OpenCode command palette for “clone” returned no results. Add project opened a folder chooser. We couldn’t match the clone task, so this check contributes no speed grade and doesn’t change the three-app results above.
