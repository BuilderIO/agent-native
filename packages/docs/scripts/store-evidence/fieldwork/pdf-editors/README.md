# Four PDF apps with one 600-page book

December 30, 2026

We timed PdfCraft 0.23.2 (web edition in Chrome 159.0.8154.113), ONLYOFFICE Desktop Editors 10.0.0, Stirling PDF 3.6.3 and Preview 11.0 on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. The book is three copies of NASA’s 200-page _Earth at Night_ in one 45 MB file. NASA doesn’t endorse this test. Each app started fresh with a shorter PDF already open. The order changed each round.

| Milliseconds, in round order (**median**) | PdfCraft                    | ONLYOFFICE                  | Stirling PDF                | Preview                     |
| ----------------------------------------- | --------------------------- | --------------------------- | --------------------------- | --------------------------- |
| Open the book                             | 1359, 1329, 1340 (**1340**) | 2280, 2274, 2271 (**2274**) | 1682, 1662, 1674 (**1674**) | 1856, 1872, 1881 (**1872**) |
| Jump to eight pages                       | 1093, 1129, 1112 (**1112**) | 788, 759, 760 (**760**)     | 3650, 3721, 3759 (**3721**) | 3349, 3328, 3454 (**3349**) |
| Delete page 444 and save a copy           | 2435, 2435, 2445 (**2435**) | 1981, 1981, 1986 (**1981**) | 4790, 4983, 4774 (**4790**) | 9865, 9755, 9721 (**9755**) |
| Score                                     | 94.90                       | 85.87                       | 53.91                       | 42.44                       |
| Grade                                     | A                           | B                           | C                           | D                           |

Each job counts equally. We divided each median by the quickest median plus 0.1 seconds per action, used 1 for anything lower, and divided 100 by the geometric mean of the three. The eight jumps count as eight actions. No time varied by more than 5% within an app.

## What stops the clock

1. **Open.** The waits for the file window, the folder and the finished first page, with the whole window still.
2. **Eight jumps.** To pages 90, 450, 210, 570, 150, 510, 270 and 390, from pressing Return until the page is finished and the whole window is still. We added the eight waits.
3. **Delete and save.** Every response from the first click to the save window, plus the wait from the last click until the new file is complete and the screen is finished, whichever is later. We checked all 599 remaining pages in every saved file.

Typing and our own pauses don’t count.

## What counts as a change

Opening and jumping stop when the whole window is finished and still. Saving stops at the later of the new file being complete and the screen being finished. We count with the pixel cut-off at 25. We ignored fading scrollbars in Stirling PDF and Preview, and ONLYOFFICE’s focus ring.

Our first written cut-off was 24. A line that shifted by one pixel measured 25, and we chose to ignore it after seeing the times. This lowers the score of our own app, PdfCraft.

| Other ways to count             | PdfCraft   | ONLYOFFICE   | Stirling PDF | Preview      |
| ------------------------------- | ---------- | ------------ | ------------ | ------------ |
| Cut-off 24                      | 100.00 (A) | 81.71 (B)    | 57.76 (C)    | 45.52 (D)    |
| Counting the fading focus ring  |            |              | 61.82        | 48.72        |
| Leaving out one round at a time | 94.9       | 85.8 to 86.0 | 53.5 to 54.3 | 42.2 to 42.6 |

## What to know

- Preview reopened the book at the last page we had viewed. The other three opened on page 1.
- Preview’s first round was redone because the recording stopped before showing the end of the save: the file was complete at 9.10 seconds, and the recording stopped at 12.2 seconds with the old title still on screen. That first try measured 1.89 seconds to open and at least 9.72 seconds to delete and save. Its eight jumps, 3.09 seconds, were measured over the page area only, so they can’t be compared. Using that try instead keeps Preview’s D (42.4 to 42.5), every letter and the order.
- One other redo was set aside without a score because macOS photo analysis was still busy when it started. The third round ran with a macOS photo analysis process paused.
- The [Acrobat comparison](../acrobat-pdfcraft/README.md) used other jobs. Don’t compare its grades with these.
