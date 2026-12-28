# Google Chrome, Firefox and Zen on one Mac

December 27, 2026 · We ran Chrome 159.0.8154.113, Firefox 162.0.2 and Zen 1.28b on one Mac mini (M4, 10 cores, 16 GB of memory). Each browser opened the same local test page in a new signed-out profile, in one tab at the front. The page and its three jobs are the same as in our [test of December 23](../browsers/README.md).

## Middle time of three rounds, in milliseconds

| Job                                                    |  Chrome | Firefox | Zen |
| ------------------------------------------------------ | ------: | ------: | --: |
| Open a manual with 36,000 entries and jump to the end  | 1,272.4 |     731 | 726 |
| Search and sort 2.4 million stock records into a table |   1,622 |     948 | 958 |
| Draw 3,072 pictures as one sheet of thumbnails         | 2,162.4 |     537 | 543 |

[All 27 times](runs.csv)

## How we timed it

- One practice round without times, then three rounds. Each browser went first once.
- The page loads and checks its data before the clock starts. The clock stops after the job, a check of the result and two more drawn frames. Starting the browser, loading websites and switching tabs aren't timed.
- The page notes any loss of focus, click, key press or change of window size and stops the round. None happened. Two seconds after each job it checks that nothing has changed.
- Our script controlled the browsers. It didn't contact them while the clock ran. It took a picture after each job. We looked at all 27 pictures, and each shows the finished result.
- Times for one job in one browser differ by at most 2.2%. Other programs used at most 2% of the Mac's processor.

## Scores

For each job we divide a browser's middle time by the fastest middle time plus a tenth of a second, and use 1 if the result is lower. The score is 100 divided by the geometric mean of the three results.

Firefox 100, Zen 100, Chrome 49.8. Chrome is just under the 50 points needed for a C, and stays there without any one of the rounds (49.7 to 49.9). In our test of December 23 it got 50.5, just above the line.

## Limits

- Small local pages on one Mac. Real websites behave differently.
- Firefox and Zen report times in whole milliseconds, Chrome in tenths.
- Zen's window showed 40 more pixels of page height than the others. The part we tested was the same size in all three.
- Earlier the same day another script stopped before it finished a round. Its Firefox times (766, 1,017 and 565) aren't counted.
