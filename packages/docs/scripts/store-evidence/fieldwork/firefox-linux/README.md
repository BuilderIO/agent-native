# Firefox on Linux

Firefox earned an A in our separate Linux test. Its median times were within 51 milliseconds of Zen’s on all three jobs. We show the Linux times for Brave, Zen and Chromium for context. Chrome, Brave and Zen keep their Mac grades.

December 26, 2026 · We ran Firefox 162.0.2, Brave 1.101.68, Zen 1.28b and Debian’s Chromium 156.0.8078.159 on one Linux machine (Ubuntu 24.04.5, 16 virtual CPUs, 64 GB of memory). Each browser went first once in four rounds per job. We timed the same three jobs on a local page in fresh profiles. The browsers drew in software without a graphics card. That can affect each browser differently, so the Linux times can’t be compared with the Mac times. Firefox drew the thumbnails in 663 to 814 milliseconds. Its grade stayed the same when we left out any one round.

## Median time in milliseconds

| Browser         |  Manual | Stock table | Thumbnails |
| --------------- | ------: | ----------: | ---------: |
| Firefox         | 1,404.5 |     1,932.5 |      713.5 |
| Brave           | 2,688.1 |    3,090.95 |   4,405.65 |
| Zen             |   1,354 |       1,975 |      669.5 |
| Debian Chromium | 3,596.7 |    4,017.35 |    4,408.8 |

[All 48 times](runs.csv) are from one session on a c4d-standard-16 virtual machine with an AMD EPYC 9B45 processor. The virtual display used Xvfb at 1600 by 1000 pixels. Each browser had a 1440 by 900 window with the same 760 by 440 panel at 100% zoom. No graphics card was available. Browser versions, fonts and drawing code can affect these results.

## What we timed

We used the same made-up data in each browser. The page loaded and verified the input before it started its clock. These times exclude browser launch, downloads and switching tabs.

1. Display a manual with 36,000 entries and scroll to the last one, Plot 36000, Radish.
2. Search 2.4 million stock records for branch 3 with fewer than 24 units. Sort by stock value, then lot number, and draw the 71,993 matching rows. Check the order, total and first and last rows.
3. Decode 3,072 PNGs, draw a sheet of thumbnails, scroll to the bottom and check the center of every thumbnail.

The page stopped its clock after checking the result, setting the completion label and waiting for two animation frames. We checked the pictures at that point and again after 2.1 seconds. The later wait and the pictures were outside the timing. The clock measures the browser’s rendering cycle, not the instant a physical screen lights up.

## Order and scoring

After one untimed practice, we ran four rounds of each job, starting with Firefox, Brave, Zen and Chromium in that order and moving the first browser to the end each round. We checked all 48 end pictures before reading the times. All rounds counted.

At least one median reached a second for each job, including when we omitted each round in turn. For each job, a time within 100 milliseconds of the fastest median earns full credit. For longer waits we divide the browser’s median by the fastest median plus 100 milliseconds. The score is 100 divided by the geometric mean of the three ratios, with each ratio at least one. Firefox scored 100. Brave, Zen and Chromium appear here for their times only. The [Mac test](../browsers/README.md) supplies the grades for Google Chrome, Brave and Zen.
