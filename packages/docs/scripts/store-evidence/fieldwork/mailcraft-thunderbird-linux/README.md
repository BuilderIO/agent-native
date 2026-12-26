# MailCraft and Thunderbird on Linux

December 26, 2026. We timed three jobs in one folder of 100,000 made-up messages in MailCraft 0.19.0 (the desktop app, official Linux AppImage) and Thunderbird 162.0 (official Linux download). Both ran on the same Linux virtual computer with 8 processor cores and Ubuntu 24.04. It had no physical screen, so the apps drew on a virtual one of 1600 by 1000 pixels. We didn’t test MailCraft’s web edition, Outlook, a Mac or Windows.

No account, mail server or add-on was used, and no mail was sent. [All counted times in milliseconds](runs.csv)

## Times and grades

Seconds in rounds 1, 2 and 3, then the median.

| Job                               | MailCraft        | Median | Thunderbird      | Median |
| --------------------------------- | ---------------- | ------ | ---------------- | ------ |
| Open a folder of 100,000 messages | 0.05, 0.05, 0.05 | 0.05   | 2.55, 2.50, 2.50 | 2.50   |
| Sort 100,000 messages by sender   | 0.50, 0.50, 0.50 | 0.50   | 2.55, 2.60, 2.50 | 2.55   |
| Find one sender’s 250 messages    | 0.30, 0.30, 0.30 | 0.30   | 2.65, 2.60, 2.65 | 2.65   |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

Scores: MailCraft A (100) and Thunderbird D (12.9).

## The mail in each app

MailCraft imported the .mbox file into its local mailbox. In Thunderbird, we made an empty feed entry that follows no feed. With Thunderbird closed, we put the same file into that entry’s folder, without its .mbox ending.

Thunderbird’s full search doesn’t cover a folder under a feed entry, so the search there was Quick Filter, which searches the open folder. In MailCraft it was the search box, set to the current folder. Both found exactly 250 messages.

## Timing

The clock starts at the last click, or at the paste for the search. Opening menus and choosing the search box are not in the times. The clock stops when the right result is there and the message list and its heading have stopped changing. We checked 2 seconds of pictures after the result first appeared, and any change in the list during that time moved the end.

Pictures were 0.05 seconds apart. MailCraft’s 0.05 seconds for opening the folder therefore means only that it was ready by the next picture. Moving either app’s times by 0.05 seconds changes no letter.

We added the 2-second check after the first counted recording had already shown its time, 1.3 seconds for opening the folder in Thunderbird. Counting only until the right result first appears, Thunderbird’s medians are 1.15 seconds for opening, 1.15 for sorting and 1.30 for the search. It would then score 17.4, still a D, and MailCraft would keep its A.

## Rounds

The apps took turns, with three counted rounds per job. We repeated the first opening rounds in both apps, because their recordings stopped less than 2 seconds after the end. We also repeated one Thunderbird search, because the earlier filter was still showing when it started. All other rounds count.

Every job still takes Thunderbird more than a second when any one round is left out, so all three jobs count.
