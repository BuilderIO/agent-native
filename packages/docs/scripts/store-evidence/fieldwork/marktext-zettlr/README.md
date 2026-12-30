# MarkText and Zettlr on Linux

On December 26, 2026 we cut a 1,828,228-byte Markdown book down to its last line and saved it, and exported the same book as HTML and PDF, in MarkText 0.24.0 and Zettlr 4.11.1. This test compares only those two apps on Linux. Typora was not in it, and these grades never mix with any Mac test of Zettlr against Typora.

## What we checked

Both apps got the same file: public-domain text of two novels by Herman Melville, Moby-Dick and Typee, in one Markdown file (1,828,228 bytes, SHA-256 `73b0f9b202456429c5534d02f57983e657bf49515735f179588a52e605c85692`) with a title and two sentences of our own added, the same file used in the Mac test kit this one follows.

For the cut job we checked the saved file holds only the book's last line, "End". For each export we compared the file's contents with the book, not only its size: every letter in order, with the same correction the Mac kit uses for chapter numerals that become list numbering in HTML. In Zettlr's HTML the numeral "II." appears as an ordered list starting at 2 with Roman numbering, so a plain letter scan looks short by two letters; the letters are there, spelled by the numbering, and nothing is dropped. PDFs were checked by extracting their text and applying the same comparison.

We judged every end picture and every output file for a round before opening its time. A round is void only if another window covered the app or took its input, an end file is wrong, or another program was visibly using the machine. Notification and window log entries only get logged.

## How we timed it

Both apps ran on one Linux computer (Ubuntu 24.04, 8 virtual CPUs, 16 GB of memory, 1920x1000 Xorg display), one at a time in a fresh process, with real X11 key presses and clicks. The machine had been freshly started before practice. Zettlr 4.11.1 (SHA-256 `226a949f4451732c65bdc527aabed02bb5ba7c522dd921c119102d786dd7c4c6`) ran its official Linux build and used the Pandoc 3.14 it comes with (`resources/pandoc`). MarkText 0.24.0 (SHA-256 `3a2dfa5f7ef081733fefd63c57dfea8407100e2d1f32413a94c3e3d7118b25db`) is an unsigned build that wanted the system library `libsecret-1.so.0`; we supplied that one library from Ubuntu packages, extracted locally. Neither app had an account or sign-in.

We started both apps with the same switches. Two of them can affect speed: `--no-sandbox`, which turns off Chromium's sandbox, and `--disable-gpu`, which turns off graphics acceleration. The others chose the X11 display, set the window size and opened a local port for our timer. We didn't time either app without these switches, so times on a normal Linux desktop may differ. The switches come from the script that started both apps in every counted round. We didn't save a list of running processes during those rounds.

Practice rounds came first, in both apps for all three jobs, and the rules were frozen before them. Counted rounds: three per app per job, the starting app alternating by round (Zettlr first in round 1, MarkText first in round 2, Zettlr first in round 3). The middle time counts. Each job gets a tenth of a second without a deduction in scoring, and a job counts only if at least one app needed a second or more, also with any single round left out. All three jobs count.

- **Cut and save.** The clock starts at the Ctrl+X key press, with everything but the final "End" line selected. Ctrl+S follows after a fixed 230 ms pause, the same pause in both apps and the same treatment as the Mac kit this follows: the pause is in the published times, and the scores below also show both apps without it. The clock ends at the first check where the saved file holds only "End".
- **Export as HTML.** Zettlr: its HTML export profile, from the Export button click. MarkText: its HTML export, from the Save button in the save dialog after its untimed export options.
- **Export as PDF.** Zettlr: its Simple PDF profile (its bundled Pandoc and Chromium rendering, no LaTeX installed), from the Export button click. MarkText: its PDF export, from the Save button.

For both exports the clock returns only after the finished file (complete suffix present) has not changed for one second. That second is ours, not the app's, so exactly 1000 ms is taken off every recorded export time before scoring and before this page. The raw recorded times in the run records are the numbers in the table below plus 1000 ms. Our timer also first looked for the file 0.3 seconds after the click, so a shorter export would still show at least that; MarkText's HTML time may therefore be shorter than shown, and is an upper limit. Even at 50 ms for that export Zettlr would score about 22 and MarkText's score would not change; both stay D.

For each job we gave full credit through 100 ms above the faster median. We divided each median by that limit, treating ratios below one as one. Each score is 100 divided by the geometric mean of the three ratios. A is 90 or more, B is 75 or more, C is 50 or more, else D.

## Results in milliseconds

| App      | Job                          | Round 1 | Round 2 | Round 3 | Median |
| -------- | ---------------------------- | ------: | ------: | ------: | -----: |
| Zettlr   | Cut the book and save        |     303 |     303 |     303 |    303 |
| Zettlr   | Export as HTML               |    4564 |    4563 |    4664 |   4564 |
| Zettlr   | Export as PDF                |    5715 |    5715 |    5716 |   5715 |
| MarkText | Cut the book and save        |    3550 |    3454 |    3569 |   3550 |
| MarkText | Export as HTML (upper limit) |     456 |     456 |     456 |    456 |
| MarkText | Export as PDF                |    1810 |    1760 |    1810 |   1810 |

| Rounds included                           | Zettlr | MarkText |
| ----------------------------------------- | -----: | -------: |
| All three                                 |  34.40 |    48.42 |
| Without round 1                           |  34.13 |    48.60 |
| Without round 2                           |  34.28 |    48.38 |
| Without round 3                           |  34.25 |    48.64 |
| All three, no 230 ms pause in the cut job |  34.40 |    37.35 |

Both apps grade D. No letter changes when any one round is left out, and no letter changes when the 230 ms pause is taken out of the cut job in both apps (the cut medians without it are 73 ms for Zettlr and 3320 ms for MarkText).

Zettlr cut and saved fastest by a wide margin. MarkText exported HTML and PDF much faster. The identical times in some rounds come from the polling steps of the clock (20 ms for the cut checks and 50 ms for exports, with the one-second stability wait taken off as described above) on the same file and machine; no round was repeated or dropped for its value.

## Limits

This test covers one long plain-text Markdown book with no pictures, tables or formulas, on one Linux machine, in the two named versions. Zettlr's PDF path here is its Simple profile with bundled Pandoc and Chromium, not a LaTeX build. MarkText needed the one extra system library named above to start at all. Both apps ran without Chromium's sandbox and without graphics acceleration, so a normal Linux desktop may give different times. Faster machines, other versions, picture-heavy books or LaTeX PDFs may give different results.
