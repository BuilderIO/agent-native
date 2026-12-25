# Codex CLI, Claude Code and OpenCode speed test

December 25, 2026. We timed three jobs in a terminal with scripted replies in Codex CLI 0.180.0, Claude Code 2.1.355 and OpenCode 2.6.7, one after the other on the same Mac mini with an M4 chip, 10 cores and 16 GB, running macOS 26.6.2.

Each app read and edited 40 files from VS Code, read 200 others, and searched Git’s source code for 100 phrases in batches of 20. Each round used a fresh profile and a fresh copy of the project. We turned off Claude Code’s automatic download of its plugin list, because every round began with a fresh profile. Three rounds per app, no round thrown out, [all 27 counted times in milliseconds](runs.csv). Times are after subtracting the scripted reply waits. The clock ran from pressing Return to the end of the last reply. We checked the files after the clock stopped. We didn’t time starting the apps or typing the prompt.

Median times:

| Job                    | Codex CLI    | Claude Code  | OpenCode     |
| ---------------------- | ------------ | ------------ | ------------ |
| Read and edit 40 files | 4.2 seconds  | 4.2 seconds  | 13.1 seconds |
| Read 200 files         | 11.1 seconds | 11.1 seconds | 30.1 seconds |
| Search for 100 phrases | 4.5 seconds  | 4.8 seconds  | 4.9 seconds  |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

Scores: Codex CLI A (100), Claude Code A (99), OpenCode D (48.53, shown rounded). Codex CLI and Claude Code are too close to call the fastest. OpenCode was slower at reading and editing, not at searching; searching was close across all three. We timed Codex CLI after the other two and worked out all three grades again. That moved Claude Code from 100 to 99.
