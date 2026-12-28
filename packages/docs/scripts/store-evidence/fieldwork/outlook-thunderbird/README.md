# Outlook, Thunderbird and MailCraft on a Mac, December 28, 2026

Outlook 16.118 (16.118.26121439), Thunderbird 162.0 and the MailCraft 0.19.0 Mac desktop app (universal unsigned disk image) on one Mac mini (Mac14,3, 16 GB, macOS 26.6.2). All three used made-up mail on our local IMAP server: Inbox 6001, Archive 2000, Sent 300. We checked all three counts in MailCraft and Thunderbird. In Outlook we checked Inbox and Sent; Archive showed 1990 unread and we did not read its total. Outlook and MailCraft connected through a local TLS proxy, Thunderbird without one. We sent no mail.

App order, the same for each job: round 1 Thunderbird, MailCraft, Outlook; round 2 MailCraft, Outlook, Thunderbird; round 3 Outlook, Thunderbird, MailCraft. We used the middle of three times in milliseconds.

| Job                            | Microsoft Outlook | Thunderbird      | MailCraft     | Actions per round |
| ------------------------------ | ----------------- | ---------------- | ------------- | ----------------- |
| Start and show the inbox       | 1025, 993, 997    | 1395, 5025, 1445 | 487, 485, 509 | 1                 |
| Search Archive three times     | 1765, 1849, 1860  | 1082, 1038, 1042 | 155, 190, 176 | 3                 |
| Open seven messages in Archive | 3020, 3035, 2960  | 914, 896, 996    | 798, 809, 842 | 7                 |

Start: all three apps quit and their processes gone, an 8 second wait, then open. The clock stopped at the first frame from which the inbox list stayed unchanged. In Thunderbird's second round the rows were first readable at 4825 ms and a reply count arrived at 5025 ms. The rows-only times in rounds 1 and 3 were 1195 and 1229 ms.

Search: all three quit, one app launched alone, a 10 second wait, then searches for the notes numbered 1042, 1237 and 1389, pasted with Archive selected. Thunderbird used the Quick Filter bar, MailCraft its top search box, and Outlook its search box with Current Folder, followed by Return. The clock ran from the paste, or Return, to the first recorded frame that matched the settled result list.

Open seven: all three left running. We timed each click until the reading pane stopped changing and added the seven waits. Each app opened the first seven rows in its own Archive order, so the messages differed between apps. They had already been opened in practice.

A fourth job, opening an attachment, took under a second in every app (Outlook 656, 645, 648; Thunderbird 165, 132, 115; MailCraft 774, 737, 746), so it does not count toward the grade.

Each action gets a 100 ms allowance. MailCraft scored 100 (A), Thunderbird 57.04 (C) and Outlook 42.31 (D). Omitting one round at a time gave Thunderbird 43.33 to 56.94 and Outlook 42.25 to 43.00. We did not log background apps for each round. A remote mail server could change these results.

We replaced an earlier search set that ran against an older version of our test server, which did not answer some of Outlook's requests.
