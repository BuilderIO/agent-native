# Warp and iTerm2

Warp got through all three of our huge output tests faster than iTerm2. The gap was widest with 134 million lines of Japanese text: a little over 2 minutes in Warp, about 37 in iTerm2. That matters if you send very large logs through your terminal. We didn’t time typing or starting the apps.

We timed Warp 0.2026.12.16.08.18.00 on December 23 and iTerm2 3.7.10 on December 25, 2026, on the same Mac mini (M4, 16 GB of memory, macOS 26.6.2). Both windows showed 128 columns and 47 rows in the same font and received exactly the same text. Each app did every job three times and the middle time counts. The clock starts with the first block of text and stops when the terminal answers a question sent after the last line. Each app gets a tenth of a second per job without a deduction.

Warp’s times are the ones from its test with Ghostty, and its grade comes from that test. The two comparisons are separate, so iTerm2’s score can’t be compared with Ghostty’s.

The texts are made up by our own script. Each is a block of 8,192 lines, sent again and again. 1 GB is 1,000,000,000 bytes.

| Job                                                   | Lines       | Bytes          | Warp          | iTerm2          |
| ----------------------------------------------------- | ----------- | -------------- | ------------- | --------------- |
| Process 403 million server log lines (31.8 GB)        | 402,653,184 | 31,809,601,536 | 368.5 seconds | 576.7 seconds   |
| Process 67 million colored test result lines (6.8 GB) | 67,108,864  | 6,777,995,264  | 74.6 seconds  | 634.0 seconds   |
| Process 134 million lines of Japanese text (12.9 GB)  | 134,217,728 | 12,884,901,888 | 131.3 seconds | 2,217.1 seconds |

The times are the middle ones of three rounds. [Every counted round](runs.csv)

For each job, we divide an app’s median by the shortest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

| App    | Score in this comparison | Leaving out one round |
| ------ | ------------------------ | --------------------- |
| Warp   | 100, A                   | always 100            |
| iTerm2 | 16.47, D                 | 16.3 to 16.6          |

The answer after the last line doesn’t prove that the picture on screen was finished. These texts are far bigger than everyday output. We didn’t test why iTerm2 took longer.

## Details

- One iTerm2 round was thrown out and repeated in full, because the Mac’s login log couldn’t prove that nobody else had connected during it. We never looked at its times. One Warp round was repeated because of notification activity.
- iTerm2 keeps up to 1,000 lines that scroll off the top. Warp doesn’t in this mode. Both were left at their defaults. We didn’t measure what that costs.
- Warp’s tab sidebar was hidden so that both text areas had the same size.
- Other programs’ load differed by less than one percentage point between the apps.
- We didn’t record how much our own background monitor used. It was the same monitor for both apps. iTerm2’s times would have to be about three times shorter for a better grade.
- Without any one round, iTerm2 gets 16.3 to 16.6, always a D.
