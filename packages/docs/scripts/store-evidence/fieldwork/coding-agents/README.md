# Claude Code and OpenCode speed test

December 25, 2026. We timed three jobs in a terminal with scripted replies in Claude Code 2.1.355 and OpenCode 2.6.7, one after the other on the same Mac mini with an M4 chip, 10 cores and 16 GB, running macOS 26.6.2. Codex CLI was not timed yet.

Each app read and edited 40 files from VS Code, read 200 others, and searched Git's source code for 100 phrases in batches of 20. Each round used a fresh profile and a fresh copy of the project. Three rounds per app, no round thrown out, [all 18 counted times in milliseconds](runs.csv). Times below are after subtracting the scripted reply waits. Each job had one Return, with a 100 ms allowance, no deduction for window checks, and file and stability checks only after the stop.

Median times:

| Job | Claude Code | OpenCode |
|---|---|---|
| Read and edit 40 files | 4.2 seconds | 13.1 seconds |
| Read 200 files | 11.1 seconds | 30.1 seconds |
| Search for 100 phrases | 4.8 seconds | 4.9 seconds |

Scores: Claude Code A (100), OpenCode D (49.47, shown rounded). Search was practically a tie.

Median background and kit CPU shares per job stayed under two percent for both apps, with no gap between them over ten points:

| Job | Claude Code kit | OpenCode kit | Claude Code other | OpenCode other |
|---|---:|---:|---:|---:|
| Read and edit 40 files | 0.395 | 0.264 | 0.941 | 0.780 |
| Read 200 files | 0.459 | 0.345 | 0.799 | 0.634 |
| Search for 100 phrases | 0.195 | 0.259 | 1.674 | 0.651 |

Faults in our own checking tools (a version check and one bad sample in the blind reading) changed no result.
