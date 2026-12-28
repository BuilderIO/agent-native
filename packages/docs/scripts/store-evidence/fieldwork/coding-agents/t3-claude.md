# Claude Code in T3 Code and in a terminal

December 28, 2026. Both clients used the same Claude Code 2.1.355 executable on one M4 Mac mini with 10 cores, 16 GB of memory and macOS 26.6.2. T3 Code was Beta 0.1.17.

Times in milliseconds after subtracting the measured wait for scripted replies.

| Job        | Client   |   Round 1 |   Round 2 |   Round 3 |    Median |
| ---------- | -------- | --------: | --------: | --------: | --------: |
| Edit 40    | T3 Code  |  3016.613 |  3096.842 |  3119.811 |  3096.842 |
| Edit 40    | Terminal |  6089.392 |  6064.268 |  5877.554 |  6064.268 |
| Read 200   | T3 Code  |  7320.840 |  7402.388 |  7426.268 |  7402.388 |
| Read 200   | Terminal | 15521.507 | 15509.041 | 15524.778 | 15521.507 |
| Search 100 | T3 Code  |  4166.833 |  4214.672 |  4154.542 |  4166.833 |
| Search 100 | Terminal |  3948.647 |  3951.161 |  3941.380 |  3948.647 |

We repeated the [terminal test](README.md) with the same public revisions, local simulator and output checks. Each round used clean project copies and profiles. We alternated the client order. All 18 trials passed. We checked the exact edits to 40 VS Code files, full reads of 200 other VS Code files and 1,066 matches for 100 phrases in Git’s source.

Timing started at Return and ended when the final HARBOR-END marker appeared. We checked the terminal screen for the CLI and waited two animation frames in T3 Code’s renderer. We disabled follow-up suggestions in both clients because a suggestion triggered an extra request during setup.

This measures local client work with scripted responses. No live model ran. The original machine monitor was absent. We kept this pair separate from the December 25 terminal grades and the desktop workspace grades.
