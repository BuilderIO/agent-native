# Obsidian, Apple Notes, AFFiNE and Memos with one long note

December 28, 2026

On December 28, 2026, we timed Apple Notes 4.13, Obsidian 1.16.2, AFFiNE 0.27.4 and Memos 26.11.3 on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. Memos ran in Chrome 159 from a server on the same Mac. Each app got the same made-up Markdown guide of about 176,000 words. We pasted it into a blank note, opened the saved note from the list, searched for a word in the last line, and cut the whole note. We rotated which app went first and used the middle time of five rounds, or three for cutting. Searching took less than a second in all four apps, so it doesn’t count toward the grades. The first tenth of a second behind the fastest app costs no points.

A job ends when its result is on screen and stays still. Apple Notes, Obsidian and AFFiNE save on their own. For Memos we added the time from the click on Save, and left out our own pause before it. For AFFiNE’s minutes-long jobs we checked pictures of the window about once a second, so those times can be off by up to a second. We chose the cutting job after the other three, because searching turned out too quick to count. Apple Notes, Obsidian and Memos all cut the note in about a tenth of a second.

The cut text was complete in every app. AFFiNE’s plain-text copy leaves out tables, but its formatted copy has them, and they came back when we pasted it into a new AFFiNE page. AFFiNE was online without a sign-in. Obsidian’s search was sometimes three times as quick as at other times, and we don’t know why. We raised Memos’ limit for one memo to fit the guide.

| App         |  Score | Grade |
| ----------- | -----: | ----- |
| Obsidian    | 100.00 | A     |
| Memos       |  72.25 | C     |
| Apple Notes |  69.87 | C     |
| AFFiNE      |   0.25 | D     |

Pasting, opening and cutting count equally. We divided each median by the quickest median plus 0.1 seconds, used 1 for anything lower, and divided 100 by the geometric mean of the three. Leaving out any one round changes no letter.

Milliseconds, in round order

| Job                                | App         | Times                                          |  Median |
| ---------------------------------- | ----------- | ---------------------------------------------- | ------: |
| Paste about 176,000 words and save | Apple Notes | 1133.9, 1157.3, 1164.7, 1152.2, 1147.7         |  1152.2 |
| Paste about 176,000 words and save | Obsidian    | 298.2, 301.5, 290.7, 284.2, 293                |     293 |
| Paste about 176,000 words and save | AFFiNE      | 275069.9, 278975.9, 277613.1, 277369, 275883.8 |  277369 |
| Paste about 176,000 words and save | Memos       | 699.8, 690.2, 696.1, 668.8, 705.4              |   696.1 |
| Open the saved note                | Apple Notes | 365.6, 362.6, 382.5, 351.1, 371.7              |   365.6 |
| Open the saved note                | Obsidian    | 311.4, 325.2, 309.7, 310.1, 328.8              |   311.4 |
| Open the saved note                | AFFiNE      | 17444.3, 17748.1, 17504.1, 17546.5, 17538.5    | 17538.5 |
| Open the saved note                | Memos       | 618.7, 615.8, 622.7, 604.8, 613.9              |   615.8 |
| Cut the whole note                 | Apple Notes | 77.7, 92.7, 91.5                               |    91.5 |
| Cut the whole note                 | Obsidian    | 97.3, 95.7, 80.6                               |    95.7 |
| Cut the whole note                 | AFFiNE      | 431026, 432117, 437541                         |  432117 |
| Cut the whole note                 | Memos       | 101.4, 114, 108.2                              |   108.2 |
| Find a word in the last line       | Apple Notes | 190.3, 158.7, 147.5, 137.6, 153.2              |   153.2 |
| Find a word in the last line       | Obsidian    | 575.2, 579.1, 174.9, 163.6, 579.6              |   575.2 |
| Find a word in the last line       | AFFiNE      | 652.8, 651.7, 663.5, 657, 650.7                |   652.8 |
| Find a word in the last line       | Memos       | 62.3, 59.1, 60, 62.8, 95.7                     |    62.3 |

- One Memos save (round 4) first read 9,356 ms, because a time label changed long after the memo was saved. We read the same recording again with a slightly looser picture match and got 386 ms. The other four saves gave the same times with either setting.
- We ran five rounds because search times varied by more than 15%. AFFiNE’s cutting times varied by 1.5%. Those of Apple Notes and Obsidian varied by about 16% and 17%, but every one is within the tenth of a second that costs no points, so the scores don’t change.
- AFFiNE cut 32 tables and all 176,269 words in every round. We first checked its plain-text copy, which has no tables, then changed that check to its formatted copy. We wrote the change down before rounds 2 and 3.
- AFFiNE stayed open while Obsidian was timed in round 1. Obsidian’s times that round match its others.
- A permission window from another app was on screen in every round. We didn’t touch it.
- The guide is 955,327 bytes. Another word counter gives 181,537 words, because it counts the Markdown symbols.
- This is a different Mac from [our earlier test](README.md), so don’t mix the two sets of times.
