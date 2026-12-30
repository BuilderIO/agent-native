# Opening, reloading and searching a 3,000-task project

On December 26, 2026, we ran Super Productivity 20.3.2 and Vikunja 2.9.1 on one Mac with 16 GB of memory and macOS 26.6.2. We used the same headless Chrome 159.0.8154.113 at 1440 × 900, a fresh profile per job and local copies of both apps. Both servers were already running. Super Productivity worked from browser storage. Vikunja used its own server and SQLite on that Mac, including the wait for each response. A remote server may give different results. Todoist’s limit of 300 open tasks per project ruled it out.

We checked all 3,000 made-up tasks after each job, including titles, dates, completion state and the 40 tagged tasks. Super Productivity drew all 3,000 rows. Vikunja showed 50 at a time. For opening and reloading, we checked the first six titles and the visible list. We timed switching into the project from the home view and reloading it from an open list.

We typed numbers key by key in both apps because inserting the entire number at once left Vikunja’s list one search behind. The issue came from how our test entered text. Ordinary keystrokes returned the right task. We selected the field contents and typed six keys 50 ms apart. For each of T-0004, T-0079, T-0154, T-0229, T-0304, T-0379, T-0454 and T-0529, we counted from the last key until the only result showed the exact title and could be clicked without scrolling. Both apps showed one match each time. We added the eight waits, excluding typing and pauses between searches.

## Correction, Dec 30, 2026

The timer ended opening and reloading at the last picture that differed from the one before, however faintly. We now use one end rule for every speed test: the clock stops when the result is complete and readable on screen. Scroll bar fades, cursor blinks and pop-up hints don’t count, and neither do changes of 8 or less out of 255 in a colour channel. A second reader recomputed the ends from the saved pictures without seeing our results and got the same times. Only Super Productivity changed. Published before: opening 1232.6 and 1218.5 ms in rounds one and two, reloading 1968.5, 2017.8 and 1828.1 ms. Super Productivity still earns an A and Vikunja a C. On this test alone Vikunja scored 70.1 before and 64.3 now; its page grade comes from the Todoist test and does not change. The score tables, gaps and end checks below describe the timing as first published.

## Counted times in milliseconds

Super Productivity went first in rounds 1 and 3. Vikunja went first in round 2. Practice was separate.

| App                | Job            |  Round 1 |  Round 2 |  Round 3 |   Median |
| ------------------ | -------------- | -------: | -------: | -------: | -------: |
| Super Productivity | Open           |     1175 |     1170 |   1215.6 |     1175 |
| Super Productivity | Reload         |   1553.6 |   1569.3 |   1455.9 |   1553.6 |
| Super Productivity | Eight searches | 1829.483 | 1861.184 | 1842.354 | 1842.354 |
| Vikunja            | Open           |   2798.4 |   2698.8 |     2828 |   2798.4 |
| Vikunja            | Reload         |   2870.7 |     2829 |   2817.4 |     2829 |
| Vikunja            | Eight searches | 1802.317 | 1781.708 | 1866.938 | 1802.317 |

## How we checked the end

The timer used the first correct picture that stayed unchanged for two seconds, plus two responsive browser frames. The two seconds of confirmation did not count. When comparing pictures of opening and reloading, we ignored the same 22 pixels in both apps where Vikunja’s text cursor blinked. The original pictures stayed intact. Search pictures started below the input field. We checked the typed value separately.

We requested each picture as soon as the previous one returned. The largest interval near the end of opening in Super Productivity reached 11.54% and 12.24% in rounds 2 and 3. Intervals for individual searches ranged from 15.65% to 48.41% of a single wait. For search we added the eight intervals.

| App                | Job            | Round 1 gap (ms) | Round 2 gap (ms) | Round 3 gap (ms) |
| ------------------ | -------------- | ---------------: | ---------------: | ---------------: |
| Super Productivity | Open           |          122.987 |          140.559 |          148.838 |
| Super Productivity | Reload         |           59.470 |           60.960 |           68.433 |
| Super Productivity | Eight searches |          417.914 |          454.347 |          407.269 |
| Vikunja            | Open           |           71.423 |           88.320 |           83.923 |
| Vikunja            | Reload         |          131.826 |           75.474 |           81.485 |
| Vikunja            | Eight searches |          408.649 |          399.474 |          391.802 |

We gave full credit within 100 ms of the faster median on opening and reloading and 800 ms across eight searches. We divided each median by the faster median plus that allowance, with a minimum ratio of one. The score is 100 divided by the geometric mean of the three ratios. Each job needed a median of at least one second in at least one app. We repeated the calculation after subtracting each app’s own intervals in turn, then left out each round in turn and recalculated all medians and allowances.

| Vikunja score                      | All rounds | Without 1 | Without 2 | Without 3 |
| ---------------------------------- | ---------: | --------: | --------: | --------: |
| Recorded                           |     70.102 |    69.898 |    69.154 |    70.755 |
| Subtract Super Productivity’s gaps |     66.863 |    66.514 |    65.982 |    67.666 |
| Subtract Vikunja’s gaps            |     71.476 |    71.307 |    70.697 |    72.341 |

Super Productivity scored 100 in all twelve calculations. All three jobs qualified each time.

## Could the list be read sooner?

An independent reader checked 20 shuffled sequences from round one without seeing times or the timer’s choices. The reader agreed with the timer on 18 sequences, including all 16 searches. In two sequences the titles were readable while the list was still changing.

A second reader examined all 12 opening and reloading sequences in a new random order. We asked for the first picture where all visible titles were present in order, readable and uncovered and stayed that way. Slight sharpening, fading or a hint covering no title did not count. We fixed those choices before looking up their times and added the same two responsive frames. The searches stayed unchanged.

| Earlier end                | Round 1 (ms) | Round 2 (ms) | Round 3 (ms) | Adjacent gaps (ms), in order |
| -------------------------- | -----------: | -----------: | -----------: | ---------------------------- |
| Super Productivity, open   |        950.6 |        929.6 |          968 | 874.748, 907.441, 888.653    |
| Super Productivity, reload |       1437.8 |       1484.6 |       1325.3 | 65.286, 33.668, 51.240       |
| Vikunja, open              |       2798.4 |       2698.8 |         2828 | 71.423, 88.320, 83.923       |
| Vikunja, reload            |       2819.3 |       2799.7 |       2817.4 | 131.826, 75.474, 81.485      |

| Vikunja score at the earlier end   | All rounds | Without 1 | Without 2 | Without 3 |
| ---------------------------------- | ---------: | --------: | --------: | --------: |
| Readable titles                    |     58.956 |    58.807 |    58.279 |    59.465 |
| Subtract Super Productivity’s gaps |     32.025 |    30.513 |    31.709 |    30.783 |
| Subtract Vikunja’s gaps            |     60.136 |    59.995 |    59.587 |    60.810 |

Super Productivity scored 100 and all three jobs qualified in each check. The first pictures left a large interval during which Super Productivity’s titles could have appeared. Subtracting that whole interval puts Vikunja below 50 points. That calculation tests how much the uncertainty could matter. It does not establish when the titles first appeared between pictures.

## Checking the first picture

The earlier readable end alone gave Vikunja 59 points instead of 70, still a C. Only subtracting the entire opening gap as well could change the letter. That assumes Super Productivity showed the list in 22 to 79 ms. We checked that assumption separately.

In the three recorded openings, the page reported no animation frame between 150 and 600 ms after the click. We then opened the same project three more times in Super Productivity without taking pictures. We checked when the first six titles were laid out in order inside the window and when Chrome next painted the page. We subtracted all the time spent by the code checking the titles. The check required each adjusted paint time to be at least 600 ms and no more than 10% above the longest earlier opening time of 968 ms.

| Diagnostic opening | Titles laid out (ms) | First paint after layout (ms) | Time checking titles (ms) | Adjusted paint (ms) |
| ------------------ | -------------------: | ----------------------------: | ------------------------: | ------------------: |
| 1                  |                789.1 |                       831.406 |                       8.3 |             823.106 |
| 2                  |                781.3 |                       824.332 |                       8.5 |             815.832 |
| 3                  |                790.3 |                       833.560 |                       8.4 |             825.160 |

All three met both limits. The page was still preparing the list during the long gap, so subtracting the whole gap would remove real work. None of these extra openings counted toward the grades. We kept the original timing rule and measured times. Super Productivity earned an A and Vikunja a C.
