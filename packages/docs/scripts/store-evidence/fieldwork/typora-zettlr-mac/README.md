# Typora and Zettlr on a Mac

The pages now grade speed from [the later test of all three editors](three-apps.md). This older two-app test stays here as a record.

On December 26, 2026 we cut a 1,828,228-byte Markdown book down to its last line and saved it, and exported the same book as HTML and PDF, in Typora 1.14.18 and Zettlr 4.11.1. This test compares only those two apps on a Mac. MarkText was not in it, and these grades never mix with the Linux test of MarkText against Zettlr.

## What we checked

Both apps got the same file: public-domain text of two novels by Herman Melville, Moby-Dick and Typee, in one Markdown file (1,828,228 bytes, SHA-256 `73b0f9b202456429c5534d02f57983e657bf49515735f179588a52e605c85692`) with a title and two sentences of our own added, the same file used in our Linux test of MarkText and Zettlr. For the cut job, the same file also had a final line, "End".

For the cut job we checked the saved file holds only that last line, "End". For each export we compared the file's contents with the book, not only its size: every letter in order, with the same correction the test kit uses for chapter numerals that become list numbering in HTML. In Zettlr's HTML the numeral "II." appears as an ordered list starting at 2 with Roman numbering, so a plain letter scan looks short by two letters; the letters are there, spelled by the numbering, and nothing is dropped. PDFs were checked by extracting their text and applying the same comparison.

We checked every output file, and the record of windows and input, for a round before opening its times. A round is void only if another window covered the app or took its input, an end file is wrong, or another program was visibly using the machine.

## How we timed it

Both apps ran on one Mac mini with an Apple M4 chip and 16 GB of memory, running macOS 26.6.2, one at a time in a fresh process, with real key presses and clicks and the same window size in both apps. Neither app had an account or sign-in.

Practice rounds came first, in both apps for all three jobs. The rules were fixed before practice, except one limit we changed later, described under Limits. Counted rounds: six per app per job, with each app going first in three (Typora first in rounds 1 to 3, Zettlr first in rounds 4 to 6). The middle time counts. Each job gets a tenth of a second without a deduction in scoring, and a job counts only if at least one app needed a second or more, also with any single round left out. All three jobs count.

- **Cut and save.** The clock starts at the Command+X key press, with everything but the final "End" line selected. Command+S follows after a fixed 230 ms pause, the same pause in both apps: the pause is in the published times, and the scores below also show both apps without it. The clock ends at the first check where the saved file holds only "End". The pause was checked in every run: the longest and shortest pauses, across both apps, were 2.56 ms apart in the first three rounds and 2.76 ms apart across all six.
- **Export as HTML.** Each app's own HTML export, from the export click.
- **Export as PDF.** Typora's PDF export and Zettlr's Simple PDF profile, from the export click.

For each export the clock stops when the finished file is complete and correct.

For each job we gave full credit through 100 ms above the faster median. We divided each median by that limit, treating ratios below one as one. Each score is 100 divided by the geometric mean of the three ratios. A is 90 or more, B is 75 or more, C is 50 or more, else D.

## Results in milliseconds

| App    | Job                   | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 | Round 6 | Median |
| ------ | --------------------- | ------: | ------: | ------: | ------: | ------: | ------: | -----: |
| Typora | Cut the book and save |    1869 |    1852 |    1857 |    1864 |    1854 |    1853 | 1855.5 |
| Typora | Export as HTML        |    1936 |    1936 |    1959 |    1946 |    1930 |    1951 |   1941 |
| Typora | Export as PDF         |    6204 |    6233 |    6231 |    6206 |    6209 |    6227 |   6218 |
| Zettlr | Cut the book and save |     244 |     240 |     240 |     242 |     237 |     240 |    240 |
| Zettlr | Export as HTML        |    2752 |    2767 |    2758 |    2778 |    2763 |    2764 | 2763.5 |
| Zettlr | Export as PDF         |    3721 |    3713 |    3701 |    3715 |    3734 |    3771 |   3718 |

| Rounds included                         | Typora | Zettlr |
| --------------------------------------- | -----: | -----: |
| All six                                 |  48.28 |  90.39 |
| First three only                        |  48.21 |  90.39 |
| Last three only                         |  48.39 |  90.45 |
| All six, no 230 ms pause in the cut job |   34.7 |   90.4 |

Typora grades D and Zettlr grades A in every set of rounds. No letter changes when any one round is left out (Typora stays between 48.24 and 48.34, Zettlr between 90.31 and 90.47).

Zettlr cut and saved fastest by a wide margin and exported PDF fastest. Typora exported HTML fastest.

## Limits

A steadiness check measures how much this machine's times for the same system jobs vary between two halves of the check. The first check varied by 5.1%, just over our 5% limit; a second check varied by 4.5%. A 5.1% change in one app's times could make Zettlr a B (about 89), and changes that size in opposite directions could make Zettlr a B (87.4) or Typora a C (51.4). The page says this plainly.

In the first three rounds, macOS's notification service was active in the background, and the test logged its entries. A reader who saw only the round records (no times) judged those three rounds under the written rules: no, for all three rounds, only because of those entries (4, 4 and 5 entries, with a "Notice activity" reason on the last job of each round). With the notification entries set aside, the same reader judged all three rounds yes: files, input, windows, connections and load were all in order, and no notice was seen over the apps. The timer looked for one before and after each job, not during it. We decided to count the three rounds before any of us had seen a time. For the last three rounds, such entries would only have been logged; there were none, and a fresh reader judged all three yes.

One limit was raised after practice and before any round of the second set of three, with all times still closed: how far apart the cut job's measured pauses may be. It went from 2 ms to 12 ms, after practice showed 2.28 ms. That is under 1% of the fastest cut time. The new limit of 12 ms is about 5% of it, the share we already allowed for the exports. We had called the 2 ms limit fixed, so this was a change to our own rule. The first three rounds were over the old limit too, at 2.56 ms, but the check that would have shown it stopped earlier at the notification entries. All six rounds are well under 12 ms, and a difference of 2.76 ms changes no letter.

This test covers one long plain-text Markdown book with no pictures, tables or formulas, on one Mac, in the two named versions. Zettlr's PDF path here is its Simple profile, not a LaTeX build. Faster machines, other versions, picture-heavy books or LaTeX PDFs may give different results.
