# Outlook and Thunderbird on a Mac, December 27, 2026

Both apps used made-up mail on our local IMAP server. We sent no mail. Thunderbird went first in rounds one and three, Outlook in round two. We used the middle of three times in milliseconds.

| Job                            | Microsoft Outlook | Thunderbird      | Actions per round |
| ------------------------------ | ----------------- | ---------------- | ----------------- |
| Start and show the inbox       | 912, 887, 936     | 1139, 1200, 1191 | 1                 |
| Search Archive seven times     | 3658, 3511, 3570  | 2483, 2423, 2434 | 7                 |
| Open seven messages in Archive | 3227, 3076, 3159  | 798, 805, 842    | 7                 |

After a practice start we quit each app fully before every launch. The clock ran from the open command to the first frame with readable senders and subjects. Each search found one known message. Thunderbird’s Quick Filter starts searching as text arrives, so we timed from the paste. In Outlook we started at Return with Current Folder selected. We stopped when the matching row was readable.

Both apps had downloaded Archive before we opened messages. We timed each click until the first frame from which the reading pane stayed unchanged. The apps sorted messages with the same date differently, so we opened different messages of the same size and format. We added the seven waits for each repeated job, excluding gaps. Each action gets a 100 ms allowance.

Outlook scored 74.78 (C) and Thunderbird 94.72 (A). Omitting one round at a time gave Outlook 74.65 to 75.59 and Thunderbird 94.58 to 95.79. Waiting for all motion to stop at startup and during search would give 72.56 and 91.87 respectively.

We excluded earlier attempts where our server returned blank messages and accessibility polling lagged behind the screen. Before counting searches we fixed the server’s handling of search strings and character sets. The fixes did not affect the commands used for startup and opening downloaded messages. We repeated two overlapping search runs. Zettlr stayed open in the background at about 15% CPU use. A remote mail server could change these results.
