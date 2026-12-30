# Outlook, Thunderbird and MailCraft on a Mac, December 28, 2026

Outlook 16.118 (16.118.26121439), Thunderbird 162.0 and the MailCraft 0.19.0 Mac desktop app (universal unsigned disk image) on one Mac mini (Mac14,3, 16 GB, macOS 26.6.2). All three used made-up mail on our local IMAP server: Inbox 6001, Archive 2000, Sent 300. We checked all three counts in MailCraft and Thunderbird. In Outlook we checked Inbox and Sent; Archive showed 1990 unread and we did not read its total. Outlook and MailCraft connected through a local TLS proxy, Thunderbird without one. We sent no mail.

App order, the same for each job: round 1 Thunderbird, MailCraft, Outlook; round 2 MailCraft, Outlook, Thunderbird; round 3 Outlook, Thunderbird, MailCraft. The start job ran twice more (13:18 to 13:21 Pacific, same inbox and method): round 4 Thunderbird, MailCraft, Outlook; round 5 MailCraft, Outlook, Thunderbird. We used the middle time of all valid rounds, in milliseconds: five for the start, three for the other jobs.

| Job                            | Microsoft Outlook          | Thunderbird                  | MailCraft               | Actions per round |
| ------------------------------ | -------------------------- | ---------------------------- | ----------------------- | ----------------- |
| Start and show the inbox       | 1025, 993, 997, 1011, 1024 | 1395, 5025, 1445, 1371, 1381 | 487, 485, 509, 489, 470 | 1                 |
| Search Archive three times     | 1765, 1849, 1860           | 1082, 1038, 1042             | 155, 190, 176           | 3                 |
| Open seven messages in Archive | 3020, 3035, 2960           | 914, 896, 996                | 798, 809, 842           | 7                 |

Start: all three apps quit and their processes gone, an 8 second wait, then open. The clock stopped at the first frame from which the inbox list stayed unchanged. In Thunderbird's second round the rows were first readable at 4825 ms and a reply count arrived at 5025 ms. The rows-only times in rounds 1 and 3 were 1195 and 1229 ms.

Search: all three quit, one app launched alone, a 10 second wait, then searches for the notes numbered 1042, 1237 and 1389, pasted with Archive selected. Thunderbird used the Quick Filter bar, MailCraft its top search box, and Outlook its search box with Current Folder, followed by Return. The clock ran from the paste, or Return, to the first recorded frame that matched the settled result list.

Open seven: all three left running. We timed each click until the reading pane stopped changing and added the seven waits. Each app opened the first seven rows in its own Archive order, so the messages differed between apps. They had already been opened in practice.

A fourth job, opening an attachment, took under a second in every app (Outlook 656, 645, 648; Thunderbird 165, 132, 115; MailCraft 774, 737, 746), so it does not count toward the grade.

**Correction, December 30:** the open-seven times in the table include our own waits, 20 ms per message. The page takes these 140 ms off every round for all three apps, so its middle times are Thunderbird 774, MailCraft 669 and Outlook 2880 ms. The frames can’t tell whether a message opened when the button went down or came up.

Each action gets a 100 ms allowance. MailCraft scored 100 (A), Thunderbird 57.71 (C) and Outlook 41.42 (D). Omitting one round at a time gave Thunderbird 57.05 to 57.78 and Outlook 41.40 to 41.95. With the first three starts only, the scores were 57.04 and 41.61. We did not log background apps for each round. A remote mail server could change these results.

For rounds 4 and 5 the local test certificate was new, MailCraft's sort had been left ascending and was set back to newest first, Outlook had an extra draft and local folder from later checks, and Zettlr stayed running. Load was 1.9 to 2.9.

We replaced an earlier search set that ran against an older version of our test server, which did not answer some of Outlook's requests.
