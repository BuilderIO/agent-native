# ONLYOFFICE and PdfCraft speed test

_A [December 28 test with four apps](../pdf-editors/README.md) replaces this one, and only that test counts toward a grade._

**PdfCraft saved the edited book about 2.6 seconds sooner.** ONLYOFFICE was quicker when we skipped around the book, saving a little over half a second across eight page jumps.

We ran this test on December 26, 2026. The [Acrobat comparison](../acrobat-pdfcraft/README.md) used different jobs. Its grades apply only to that comparison.

| Median wait over three rounds      | ONLYOFFICE | PdfCraft |
| ---------------------------------- | ---------: | -------: |
| Open a 600-page PDF                |     2.39 s |   1.70 s |
| Jump to eight pages                |     0.69 s |   1.25 s |
| Delete page 444 and save a new PDF |     4.59 s |   1.99 s |
| Speed grade for these jobs         |  C (70.05) |  A (100) |

[All 18 times in milliseconds](runs.csv)

Each job counts equally. We divided each median by the quicker median plus 0.1 seconds per action. The eight page jumps get 0.8 seconds in total, so both apps get full credit there. Opening and saving each get 0.1 seconds. We used 1 for any ratio below 1, then divided 100 by the geometric mean of the three ratios.

For every job, at least one app took a second or more at the median. That held when we left out each round in turn, and neither grade changed.

With one 0.1-second allowance for all eight jumps, PdfCraft would earn a B (85.89) and ONLYOFFICE would keep its C. We set the allowance per jump before timing.

## What we timed

We used a 600-page PDF made from three copies of NASA’s 200-page _Earth at Night_. Both editors started each turn fresh with NASA’s 31-page _Expanding Our View_ already open. NASA doesn’t endorse this test. We ran all three jobs in one session per editor. ONLYOFFICE went first in rounds one and three, PdfCraft in round two.

1. **Open a second book.** We counted the waits for the file chooser, folder navigation and the first readable page with the correct page count.
2. **Look up eight pages.** Starting on page 1 with a whole page visible, we jumped to pages 90, 450, 210, 570, 150, 510, 270 and 390. We added the waits from pressing Return to seeing each finished page.
3. **Remove page 444 and save a new copy.** We went to the page before starting the clock. We used Delete Page and Save As in ONLYOFFICE, and the trash icon in Organize Pages and Save Pages in PdfCraft. We included the waits for the save dialogs and ended at the last write to the completed file.

We chose the single-page edit before timing. With pages 444–499 selected in ONLYOFFICE, the Mac Delete key and Command+X left all 600 pages. The toolbar removed one. Our timer couldn’t open the thumbnail shortcut menu on this Mac. That menu worked in a separate Linux check.

## How we checked the results

Both windows measured 1760 × 929 on the same Mac with an Apple M4, 16 GB of memory and macOS 26.6.2. ONLYOFFICE Desktop Editors 10.0.0 ran signed out with network access. Its helper made HTTPS connections to destinations we didn’t identify. We didn’t inspect the traffic contents. PdfCraft 0.23.2 ran from a local copy in a visible Chrome 159 window. Chrome settings and the page’s security policy restricted it to the local site. We monitored both apps for new connections.

The timer counted app responses and left out typing, deliberate pauses and time spent confirming results. For a visible change, it picked the first frame that continued to match the final view. The two seconds used to confirm that view didn’t add to the time. The timer checked the active app and window. A window that appeared and disappeared between checks without taking focus could have escaped detection.

We reopened every saved file and checked all 599 pages against pages 1–443 and 445–600 in order. We compared page proportions, normalized text and a grayscale rendering of each page. The checker rejected the unchanged original, a 544-page sequence and a sequence missing page 445 instead of 444. Matching copies of the same page in the repeated book look identical to this check.

We discarded two starts of round one before reading their times. The timer stopped at the final Return in a save dialog, so we practised clicking Save in both apps and used that route throughout. On the next attempt Chrome’s changing memory label broke the window check. We restarted both apps before every subsequent turn and repeated Chrome practice with a fresh window. Neither discarded attempt contributes to the results.

A second AI reader checked 96 sequences of screen crops and six file-size histories in shuffled order without the times or app labels. All 102 choices matched the timer. For 24 folder navigation steps, the reader could see only the edge of the dialog appearing or disappearing. On two openings, the cover was visible before a narrow strip finished changing. We used the first frame that stayed consistent with the final view throughout.

Before each job we waited for 30 seconds without a new external connection, with a three-minute limit. Every job met that condition. We recorded no new outside connections during the timed steps.
