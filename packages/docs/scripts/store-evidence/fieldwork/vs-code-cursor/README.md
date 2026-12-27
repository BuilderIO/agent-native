# VS Code and Cursor

December 27, 2026

We used Microsoft’s VS Code 1.151.1 and Cursor, now called Grok Build 3.36.4, signed out with fresh profiles on an M4 Mac mini with 16 GB of memory and macOS 26.6.2. We used made-up text files of 27, 49 and 42 MB. The same extension in each editor ran each command directly and timed it through saving. We checked all 30 saved files. This test leaves out startup, opening files, typing, AI and projects with many files. We alternated which app went first. We planned three rounds and added two after Cursor’s uppercase times varied by more than 15%. We give no letters for this test because Zed sorted much faster than VS Code on December 24 and hasn’t finished these jobs. That earlier test used different files and tasks, so the times aren’t directly comparable.

Milliseconds in round order

| App     | Task                                             | Times                                       |
| ------- | ------------------------------------------------ | ------------------------------------------- |
| VS Code | Sort 800,000 lines and save                      | 2622.24, 2642.28, 2717.41, 2583.56, 2607.72 |
| VS Code | Change 49 MB of text to uppercase and save       | 1143.98, 1158.69, 1137.97, 1118.82, 1123.49 |
| VS Code | Trim trailing spaces on 1,200,000 lines and save | 1254.82, 1258.68, 1312.55, 1285.42, 1290.25 |
| Cursor  | Sort 800,000 lines and save                      | 2335.41, 2452.59, 2458.08, 2557.34, 2468.96 |
| Cursor  | Change 49 MB of text to uppercase and save       | 958.85, 999.4, 1193.47, 1167.21, 1177.34    |
| Cursor  | Trim trailing spaces on 1,200,000 lines and save | 1429.44, 1419.25, 1426.01, 1414.71, 1458.54 |
