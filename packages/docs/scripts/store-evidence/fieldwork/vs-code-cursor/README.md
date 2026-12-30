# VS Code, Cursor, VS Code (OSS) and Zed

**Zed was much faster at all three large-file jobs.** VS Code came second, then Cursor. VS Code (OSS) was the slowest of the four.

December 30, 2026 · We tested Microsoft VS Code 1.151.1, Cursor (now Grok Build) 3.36.4, Zed 1.33.0 and VS Code (OSS), which is code-server 4.150.0 running inside Agent-Native 0.2.2050. All four ran on one M4 Mac mini with 16 GB of memory and macOS 26.6.2, signed out, with made-up text files of 27 and 49 MB. We didn’t measure startup, opening files, typing, AI or projects with many files. Small files may give different results.

We used the same keyboard shortcuts in all four apps and saved straight after each command. The clock ran from just before the shortcut until the screen showed the finished result and the saved file had stopped changing, whichever came later. Every saved file matched the expected result. The apps took turns going first. VS Code, Cursor and Zed restarted with a fresh profile before each job. VS Code (OSS) kept one server session open, and we opened a new file for each job. It warned that each file was large, and we chose Open Anyway before the clock started. Agent-Native also stayed open, hidden, while we timed the other three. Cursor started with its option that skips the first-run sign-in screen.

These times replace our December 28 test.

## Times in milliseconds

Each cell gives the three counted rounds in order.

| Editor        | Sort 800,000 lines and save | Change 49 MB to uppercase and save | Remove duplicate lines from 5,440,000 lines and save |
| ------------- | --------------------------- | ---------------------------------- | ---------------------------------------------------- |
| VS Code       | 2417.1 / 2317.0 / 2393.3    | 1234.1 / 1091.0 / 1219.0           | 2579.9 / 2515.5 / 2516.7                             |
| Cursor        | 2571.0 / 2623.4 / 2592.8    | 1478.2 / 1444.5 / 1471.7           | 3128.7 / 3206.9 / 3178.1                             |
| VS Code (OSS) | 3200.4 / 3184.3 / 3217.2    | 2154.3 / 2150.4 / 2138.1           | 3839.9 / 3765.5 / 3757.6                             |
| Zed           | 240.8 / 250.5 / 242.7       | 221.6 / 218.1 / 210.3              | 429.0 / 423.0 / 415.6                                |

## Comparing two files

In a separate, untimed check on a Mac, we used Cursor 3.36.4’s built-in **Compare Active File With…** command twice. Both times it showed the differences between the two files.

## Merge conflicts and extensions

In Cursor 3.36.4 on a Mac, we checked two files while signed out. We could accept either change or both in the file without AI. With `git.mergeEditor` enabled, the built-in `git.openMergeEditor` command showed Incoming and Current side by side above an editable Result. No extension was needed.

Searching the extension catalog prompted us to sign in. Installing by ID worked for Python, Jupyter, Vim, Cline and httpYac. Cursor didn’t find Live Share or Microsoft’s C/C++ extension by ID in that session.
