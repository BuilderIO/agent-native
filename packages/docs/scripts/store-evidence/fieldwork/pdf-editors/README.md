# Four PDF apps with one 600-page book

December 28, 2026

We timed PdfCraft 0.23.2 (web edition in Chrome 159.0.8154.113), ONLYOFFICE Desktop Editors 10.0.0, Stirling PDF 3.6.3 and Preview 11.0 on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. The book is three copies of NASA’s 200-page _Earth at Night_ in one 45 MB file. NASA doesn’t endorse this test. Each app started fresh with a shorter PDF already open. The order changed each round.

| Milliseconds, in round order (**median**) | PdfCraft                    | ONLYOFFICE                  | Stirling PDF                | Preview                     |
| ----------------------------------------- | --------------------------- | --------------------------- | --------------------------- | --------------------------- |
| Open the book                             | 1787, 1802, 1786 (**1787**) | 2417, 2447, 2436 (**2436**) | 2298, 2231, 2252 (**2252**) | 2847, 2817, 2832 (**2832**) |
| Jump to eight pages                       | 1503, 1485, 1516 (**1503**) | 859, 856, 884 (**859**)     | 3550, 3580, 3636 (**3580**) | 3651, 3733, 3702 (**3702**) |
| Delete page 444 and save a copy           | 1996, 2003, 2001 (**2001**) | 1815, 1804, 1764 (**1804**) | 2934, 2892, 2932 (**2932**) | 5178, 5178, 5211 (**5178**) |
| Score                                     | 98.36                       | 91.84                       | 63.18                       | 47.88                       |
| Grade                                     | A                           | A                           | C                           | D                           |

Each job counts equally. We divided each median by the quickest median plus 0.1 seconds per action, used 1 for anything lower, and divided 100 by the geometric mean of the three. The eight jumps count as eight actions. Every job took at least one app over a second. No time varied by more than 15% within an app, and leaving out any one round changes no letter.

## What stops the clock

1. **Open.** The waits for the file window, the folder and the finished first page. Stirling PDF also needs a click on its + button.
2. **Eight jumps.** To pages 90, 450, 210, 570, 150, 510, 270 and 390, from pressing Return until the page is finished and still. We added the eight waits.
3. **Delete and save.** Every response from the first click to the save window, plus the wait from the last click until the new file is complete. We checked all 599 remaining pages in every saved file.

Typing and our own pauses don’t count.

## Two ways to count

For the grades, the page area had to be finished and still. We fixed that rule before these rounds. Here is the same recording counted until the whole window is still, with toolbars and side panels.

| Whole window               | PdfCraft         | ONLYOFFICE       | Stirling PDF     | Preview          |
| -------------------------- | ---------------- | ---------------- | ---------------- | ---------------- |
| Open, rounds 1 to 3        | 1787, 1802, 1786 | 2917, 2947, 2936 | 2298, 2231, 2252 | 2680, 2534, 2549 |
| Eight jumps, rounds 1 to 3 | 1503, 1485, 1516 | 1793, 1770, 1750 | 7198, 7181, 7221 | 3833, 3866, 3850 |
| Score                      | 98.36            | 86.30            | 55.84            | 54.61            |
| Grade                      | A                | B                | C                | C                |

ONLYOFFICE drops to a B and Preview rises to a C. The page clock allows fewer changed pixels than the window clock, 10 instead of 60. That’s why Preview’s page finished later than its window when opening.

With one allowance of 0.1 seconds for all eight jumps, PdfCraft would get a B (84.68) and the other three would keep their grades.

## What to know

- We counted deleting and saving in rounds between 8:12 and 8:58 a.m. We repeated opening and jumping between 9:40 and 10:13 a.m. with the page clock, using the same files, window size and zoom. An earlier set of opening and jumping times, taken before we had the page clock, isn’t used.
- Preview reopened the book at the last page we had viewed. The other three opened on page 1. In a check that doesn’t count, Preview opened a fresh copy on page 1 in 2970 ms. Preview would still get a D.
- Preview’s wait to save is real. The file wasn’t complete until about 4.2 seconds after we clicked Save.
- On December 26 we timed ONLYOFFICE and PdfCraft with a different copy of the book. ONLYOFFICE took 4.59 seconds to delete the page and save, against 1.80 here. We saved that older 124 MB file once more today. It was complete 1.5 seconds after the click, so its size doesn’t explain the difference. We don’t know what does. [The earlier test](../onlyoffice-pdfcraft/README.md) no longer counts toward a grade.
- The [Acrobat comparison](../acrobat-pdfcraft/README.md) used other jobs. Don’t compare its grades with these.
