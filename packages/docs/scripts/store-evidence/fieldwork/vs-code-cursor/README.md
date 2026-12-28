# VS Code, Cursor, VS Code (OSS) and Zed

**Zed was much faster at all three large-file jobs.** VS Code came second, then Cursor. VS Code (OSS) was the slowest of the four.

December 28, 2026 · We tested Microsoft VS Code 1.151.1, Cursor (now Grok Build) 3.36.4, Zed 1.33.0 and VS Code (OSS), which is code-server 4.150.0 running inside Agent-Native 0.2.2050. All four ran on one M4 Mac mini with 16 GB of memory and macOS 26.6.2, signed out, with made-up text files of 27 and 49 MB. We didn’t measure startup, opening files, typing, AI or projects with many files. Small files may give different results.

We used the same keyboard shortcuts in all four apps and saved straight after each command. The clock ran from just before the shortcut to the last change to the file on disk. Every saved file matched the expected result. The apps took turns going first. VS Code, Cursor and Zed restarted with a fresh profile before each job. VS Code (OSS) kept one server session open, and we opened a new file for each job. It warned that each file was large, and we chose Open Anyway before the clock started. Agent-Native also stayed open, hidden, while we timed the other three.

We repeated round 2 for all four apps because other processes used 11.6% of the processor just before Zed removed duplicate lines, compared with 0.1% to 0.3% for the other apps. Our limit is a 10-point difference between apps on the same job. The script repeated all three jobs, but only duplicate removal exceeded the limit. We kept the original sorting and uppercase times. The excluded duplicate-removal times in milliseconds were 2,501.75 for VS Code, 3,127.18 for Cursor, 3,623.45 for VS Code (OSS) and 342.50 for Zed. These times replace our December 24 and December 27 tests.

## Times in milliseconds

Each cell gives the three counted rounds in order.

| Editor        | Sort 800,000 lines and save | Change 49 MB to uppercase and save | Remove duplicate lines from 5,440,000 lines and save |
| ------------- | --------------------------- | ---------------------------------- | ---------------------------------------------------- |
| VS Code       | 2348.45 / 2348.51 / 2346.24 | 1091.66 / 1059.75 / 1036.25        | 2542.76 / 2507.95 / 2550.23                          |
| Cursor        | 2553.37 / 2549.62 / 2541.63 | 1396.75 / 1382.53 / 1356.09        | 3082.70 / 3129.64 / 3073.55                          |
| VS Code (OSS) | 3070.81 / 3088.81 / 3166.64 | 2053.27 / 2041.50 / 2081.18        | 3578.94 / 3578.34 / 3649.73                          |
| Zed           | 160.58 / 161.41 / 164.39    | 135.34 / 135.12 / 136.05           | 351.76 / 350.49 / 353.15                             |

## Unused times from round 2

The load rule was in place before the counted rounds. The table below lists the repeat for sorting and uppercase and the first attempt for duplicate removal. Using the first attempt would leave all four letter grades unchanged.

| Editor        | Sort (ms) | Uppercase (ms) | Remove duplicates (ms) |
| ------------- | --------- | -------------- | ---------------------- |
| VS Code       | 2328.02   | 1008.76        | 2501.75                |
| Cursor        | 2547.83   | 1338.34        | 3127.18                |
| VS Code (OSS) | 3060.01   | 2084.57        | 3623.45                |
| Zed           | 161.12    | 134.60         | 342.50                 |

## Comparing two files

In a separate, untimed check on a Mac, we used Cursor 3.36.4’s built-in **Compare Active File With…** command twice. Both times it showed the differences between the two files.

## Merge conflicts and extensions

In Cursor 3.36.4 on a Mac, we checked two files while signed out. We could accept either change or both in the file without AI. With `git.mergeEditor` enabled, the built-in `git.openMergeEditor` command showed Incoming and Current side by side above an editable Result. No extension was needed.

Searching the extension catalog prompted us to sign in. Installing by ID worked for Python, Jupyter, Vim, Cline and httpYac. Cursor didn’t find Live Share or Microsoft’s C/C++ extension by ID in that session.
