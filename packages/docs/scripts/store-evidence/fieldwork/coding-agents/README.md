# Codex CLI, Claude Code and OpenCode speed test

December 25, 2026. We timed three jobs in a terminal with scripted replies in Codex CLI 0.180.0, Claude Code 2.1.355 and OpenCode 2.6.7, one after the other on the same Mac mini with an M4 chip, 10 cores and 16 GB, running macOS 26.6.2.

- **Reading and editing:** each app read 40 TypeScript files in full, added “and contributors” to one copyright line in each and ran `git diff --stat` to sum up the changes. We took the first 40 matching files in name order under `src/vs/editor/contrib`, each over 5,000 and under 40,000 bytes, with one matching copyright notice.
- **Reading:** each app read 200 other TypeScript files in full, one at a time. We took the first 200 matching files under `src/vs/workbench/contrib`, each over 6,000 and under 20,000 bytes, with one matching copyright notice.
- **Searching:** each app searched for the same 100 phrases in five batches of 20. We checked the results against 1,066 expected matches by file, line number and text.

The VS Code copy has 21,743 tracked files. The Git copy is version 2.98.0 and has 4,881 files. These batches are larger than most individual coding requests. A server on that same Mac sent scripted replies. We subtracted the time each app spent waiting for those replies. The test measures the apps’ own work, not how fast or how good a model’s answers are.

Each round used a fresh profile and a fresh copy of the project. We turned off Claude Code’s automatic download of its plugin list, because every round began with a fresh profile. Three rounds per app, no round thrown out, [all 27 counted times in milliseconds](runs.csv). The clock ran from pressing Return to the end of the last reply. We checked the files after the clock stopped. We didn’t time starting the apps or typing the prompt.

Median times:

| Job                                 | Codex CLI    | Claude Code  | OpenCode     |
| ----------------------------------- | ------------ | ------------ | ------------ |
| Read and edit 40 VS Code files      | 4.2 seconds  | 4.2 seconds  | 13.1 seconds |
| Read 200 VS Code files              | 11.1 seconds | 11.1 seconds | 30.1 seconds |
| Search Git’s source for 100 phrases | 4.5 seconds  | 4.8 seconds  | 4.9 seconds  |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

Scores: Codex CLI A (100), Claude Code A (99), OpenCode D (48.53, shown rounded). Codex CLI and Claude Code are too close to name a winner. OpenCode was slower at reading and editing, not at searching; searching was close across all three. We timed Codex CLI after the other two and worked out all three grades again. That moved Claude Code from 100 to 99.
