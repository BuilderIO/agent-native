# Four PDF apps with one 600-page book

December 28, 2026

We timed PdfCraft 0.23.2 (web edition in Chrome 159.0.8154.113), ONLYOFFICE Desktop Editors 10.0.0, Stirling PDF 3.6.3 and Preview 11.0 on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. The book is three copies of NASA’s 200-page _Earth at Night_ in one 45 MB file. NASA doesn’t endorse this test. Each app started fresh with a shorter PDF already open. The order changed each round.

| Milliseconds, in round order (**median**) | PdfCraft                    | ONLYOFFICE                  | Stirling PDF                | Preview                     |
| ----------------------------------------- | --------------------------- | --------------------------- | --------------------------- | --------------------------- |
| Open the book                             | 1787, 1802, 1786 (**1787**) | 2917, 2947, 2936 (**2936**) | 2298, 2231, 2252 (**2252**) | 2847, 2817, 2832 (**2832**) |
| Jump to eight pages                       | 1503, 1485, 1516 (**1503**) | 1793, 1770, 1750 (**1770**) | 7198, 7181, 7221 (**7198**) | 3833, 3866, 3850 (**3850**) |
| Delete page 444 and save a copy           | 1996, 2003, 2001 (**2001**) | 1815, 1804, 1764 (**1804**) | 2934, 2892, 2932 (**2932**) | 5178, 5178, 5211 (**5178**) |
| Score                                     | 98.36                       | 86.30                       | 55.84                       | 52.72                       |
| Grade                                     | A                           | B                           | C                           | C                           |

Each job counts equally. We divided each median by the quickest median plus 0.1 seconds per action, used 1 for anything lower, and divided 100 by the geometric mean of the three. The eight jumps count as eight actions. Every job took at least one app over a second. No time varied by more than 15% within an app, and leaving out any one round changes no letter.

## What stops the clock

1. **Open.** The waits for the file window, the folder and the finished first page, with the whole window still. Stirling PDF also needs a click on its + button.
2. **Eight jumps.** To pages 90, 450, 210, 570, 150, 510, 270 and 390, from pressing Return until the page is finished and the whole window is still. We added the eight waits.
3. **Delete and save.** Every response from the first click to the save window, plus the wait from the last click until the new file is complete. We checked all 599 remaining pages in every saved file.

Typing and our own pauses don’t count.

## Two ways to count

We had two clocks on the same recordings. One watched the page and allowed up to 10 changed pixels. The other watched the whole window, with toolbars and side panels, and allowed up to 60. For the grades, each step ends at the later of the two, because our other tests also wait for the last visible change. The window clock alone would have stopped before Preview’s first page was finished.

We added the page clock after taking an earlier set of opening and jumping times. We then timed both jobs again from scratch, and no time from the earlier set is used. We first planned to grade on the page clock alone. After seeing the times, we changed to the later clock to match our other tests. That moved ONLYOFFICE from an A to a B and Preview from a D to a C.

Here is the result with the page clock alone.

| Page only                  | PdfCraft         | ONLYOFFICE       | Stirling PDF     | Preview          |
| -------------------------- | ---------------- | ---------------- | ---------------- | ---------------- |
| Open, rounds 1 to 3        | 1787, 1802, 1786 | 2417, 2447, 2436 | 2298, 2231, 2252 | 2847, 2817, 2832 |
| Eight jumps, rounds 1 to 3 | 1503, 1485, 1516 | 859, 856, 884    | 3550, 3580, 3636 | 3651, 3733, 3702 |
| Score                      | 98.36            | 91.84            | 63.18            | 47.88            |
| Grade                      | A                | A                | C                | D                |

With one allowance of 0.1 seconds for all eight jumps, the scores would be PdfCraft 98.36 (A), ONLYOFFICE 83.49 (B), Stirling PDF 49.49 (D) and Preview 46.73 (D).

Saving ends when the new file is complete. In ONLYOFFICE and PdfCraft the window kept changing for up to about 0.1 seconds after that. Counting it changes no letter.

## What to know

- We counted deleting and saving in rounds between 8:12 and 8:58 a.m. We repeated opening and jumping between 9:40 and 10:13 a.m. with the page clock, using the same files, window size and zoom.
- Preview reopened the book at the last page we had viewed. The other three opened on page 1. In a check that doesn’t count, Preview opened a fresh copy on page 1 in 2970 ms by the page clock. It would still get a C.
- Preview’s wait to save is real. The file wasn’t complete until about 4.2 seconds after we clicked Save.
- On December 26 we timed ONLYOFFICE and PdfCraft with a different copy of the book. ONLYOFFICE took 4.59 seconds to delete the page and save, against 1.80 here. We saved that older 124 MB file once more today. It was complete 1.5 seconds after the click, so its size doesn’t explain the difference. We don’t know what does. [The earlier test](../onlyoffice-pdfcraft/README.md) no longer counts toward a grade.
- The [Acrobat comparison](../acrobat-pdfcraft/README.md) used other jobs. Don’t compare its grades with these.
