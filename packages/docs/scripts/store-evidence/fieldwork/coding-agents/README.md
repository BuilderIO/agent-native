# Claude Code and OpenCode speed test

December 25, 2026. We timed three jobs in a terminal with scripted replies in Claude Code 2.1.355 and OpenCode 2.6.7, one after the other on the same Mac mini with an M4 chip, 10 cores and 16 GB, running macOS 26.6.2. Codex CLI was not timed yet.

Each app read and edited 40 files from VS Code, read 200 others, and searched Git’s source code for 100 phrases in batches of 20. Each round used a fresh profile and a fresh copy of the project. We turned off Claude Code’s automatic download of its plugin list, because every round began with a fresh profile. Three rounds per app, no round thrown out, [all 18 counted times in milliseconds](runs.csv). Times below are after subtracting the scripted reply waits. The clock ran from pressing Return to the end of the last reply. We checked the files after the clock stopped.

Median times:

| Job                    | Claude Code  | OpenCode     |
| ---------------------- | ------------ | ------------ |
| Read and edit 40 files | 4.2 seconds  | 13.1 seconds |
| Read 200 files         | 11.1 seconds | 30.1 seconds |
| Search for 100 phrases | 4.8 seconds  | 4.9 seconds  |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

Scores: Claude Code A (100), OpenCode D (49.47, shown rounded). They compare these two apps only. Search was practically a tie.

Our test tools and other programs each used under two percent of the Mac’s processor in every job. Median shares, in percent:

| Job                    | Test tools, Claude Code | Test tools, OpenCode | Other programs, Claude Code | Other programs, OpenCode |
| ---------------------- | ----------------------: | -------------------: | --------------------------: | -----------------------: |
| Read and edit 40 files |                   0.395 |                0.264 |                       0.941 |                    0.780 |
| Read 200 files         |                   0.459 |                0.345 |                       0.799 |                    0.634 |
| Search for 100 phrases |                   0.195 |                0.259 |                       1.674 |                    0.651 |

Faults in our own checking tools (a version check, and one bad example given to the reader who checked the screens without seeing the times) changed no result.
