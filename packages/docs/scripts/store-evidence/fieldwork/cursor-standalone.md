# Cursor and standalone code-server

December 27, 2026

**Cursor finished all three large edits sooner.** Changing a whole file to uppercase took about half as long in Cursor. This comparison uses standalone code-server. The VS Code (OSS) grade in the table covers the version inside Agent-Native.

Cursor ran as the signed-out Grok Build 3.36.4 desktop app on an M4 Mac with macOS 26.6.2. We ran code-server 4.150.0 (Code 1.150.0) directly on the Mac with Chrome running without a visible window. Both started with fresh profiles. An extension timed each command through saving the file. We selected the text beforehand and checked every saved file afterward. We added two rounds because Cursor’s uppercase times varied by more than 15%.

| App         | Job                                        | Milliseconds in round order                 |
| ----------- | ------------------------------------------ | ------------------------------------------- |
| Cursor      | Sort 800,000 lines and save                | 2480.99, 2428.03, 2325.01, 2448.97, 2404.44 |
| Cursor      | Change 49 MB of text to uppercase and save | 1139.17, 1158.74, 904.01, 1196.78, 910.99   |
| Cursor      | Remove duplicate lines and save            | 3179.23, 3240.2, 3252.01, 3137.76, 3261.69  |
| code-server | Sort 800,000 lines and save                | 3252.72, 3367.23, 3353.88, 3359.18, 3386.18 |
| code-server | Change 49 MB of text to uppercase and save | 2240.89, 2260.09, 2261.78, 2258.57, 2285.19 |
| code-server | Remove duplicate lines and save            | 3765.34, 3809.43, 3783.24, 3851.11, 3855.45 |

The duplicate removal job used 2.72 million lines. All 30 saved files matched the expected hashes. Cursor scored 100 (A) and standalone code-server 71.26 (C) in this pair only.

Code-server went first in rounds 1, 3 and 4. Cursor went first in rounds 2 and 5. We excluded attempts 3 and 6 because background processor use differed by 14.00 and 12.73 percentage points, above the 10-point limit. Chrome counted as background work. The repeated third round kept code-server first. The range of Cursor’s uppercase times was 25.7% of the median.
