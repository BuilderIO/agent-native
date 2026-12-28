# Conductor and T3 Code

December 27, 2026

We used Conductor 0.107.2 and T3 Code (Beta) 0.1.17 on one Mac with an M4, 16 GB of memory, macOS 27.0.1 and a 1920 × 1080 screen. Conductor was signed in to a free account. We skipped its agent setup, and no timed job used an agent. T3 Code went first in rounds 1, 3 and 5, and Conductor in rounds 2 and 4.

The screen was recorded at 60 frames a second. Each clock started just before the one timed key press or click and stopped at the last frame that changed more than 400 pixels in the app window, followed by five seconds with no such change.

- **Show a 22 MB file in the terminal.** Start: Return on an already typed `cat lines.txt` in a new, cleared terminal. Finish: the last of 1,000,000 lines and a new prompt. The file is exactly 22,000,000 bytes and was the same in both apps. Both used zsh on the same Mac and user, and we changed no shell settings. We didn’t compare each app’s terminal environment or scrollback settings. T3 Code’s terminal is a wide panel at the bottom and Conductor’s is a narrower one at the side.
- **Reopen the app.** Start: a click on the Dock icon with both apps quit. Finish: the empty new chat of the newest project. In T3 Code this includes the branch name.
- **Clone a 21,501-file project.** Start: Return on “Create & Clone” in T3 Code and a click on “Clone repo” in Conductor. Finish: the new project’s empty new chat. In T3 Code this includes the branch name. Each app cloned a separate, identical copy from a Git server on the same Mac.

The finish rule was set before counting. Each round added one more cloned project to each app. T3 Code’s reopen times varied by 30%, so every job got rounds 4 and 5. One run is not counted: the script typed into the chat box because a terminal had been left open. We fixed that step and ran it again without changing the clock or the finish rule. Adding a project folder and opening the list of changes took less than a second in both apps, so neither counts.

Each job has one timed action in both apps. Typing and other clicks happen before the clock starts.

Milliseconds in round order

| App       | Task                              | Times                        |
| --------- | --------------------------------- | ---------------------------- |
| Conductor | Show a 22 MB file in the terminal | 4146, 4132, 4115, 4148, 4205 |
| Conductor | Reopen the app                    | 912, 919, 916, 949, 918      |
| Conductor | Clone a 21,501-file project       | 1490, 1427, 1416, 1397, 1405 |
| T3 Code   | Show a 22 MB file in the terminal | 461, 467, 455, 434, 445      |
| T3 Code   | Reopen the app                    | 1331, 1815, 1654, 1828, 1585 |
| T3 Code   | Clone a 21,501-file project       | 1814, 1649, 1805, 1619, 1649 |

## Emdash on the same page

Emdash wasn’t timed against Conductor. Its times come from the [separate T3 Code and Emdash test](../t3-code-emdash/README.md), and the two tests’ times are never combined. Only the grade is linked, through T3 Code, which ran in both: Emdash’s score in that test, divided by T3 Code’s score in that test, times T3 Code’s score here (70.9 ÷ 100 × 82.7 = 58.7). This assumes Emdash and T3 Code would differ by as much on these jobs, which we didn’t measure.
