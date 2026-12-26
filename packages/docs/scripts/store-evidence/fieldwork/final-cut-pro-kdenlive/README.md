# Final Cut Pro and Kdenlive speed test · December 25 and 26, 2026

## Result

| App                  | Score | Letter | Leaving out one round |
| -------------------- | ----- | ------ | --------------------- |
| Final Cut Pro 13.0.1 | 96.3  | A      | 96.2 to 96.3          |
| Kdenlive 26.12.0     | 86.9  | B      | 86.3 to 87.8          |

All three jobs counted. The [raw times](runs.csv) are in milliseconds.

## Seconds per round

| Job                                  | App           | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 | Median |
| ------------------------------------ | ------------- | ------- | ------- | ------- | ------- | ------- | ------ |
| Open a 10-minute project             | Final Cut Pro | 4.87    | 4.49    | 6.79    | 5.43    | 4.67    | 4.87   |
|                                      | Kdenlive      | 5.13    | 5.12    | 5.01    |         |         | 5.12   |
| Jump to 8 points in a 10-minute edit | Final Cut Pro | 3.38    | 3.41    | 3.41    | 3.41    | 3.41    | 3.41   |
|                                      | Kdenlive      | 2.22    | 2.25    | 2.24    |         |         | 2.24   |
| Export 1 minute of 1080p video       | Final Cut Pro | 9.32    | 8.45    | 9.34    | 9.56    | 9.32    | 9.32   |
|                                      | Kdenlive      | 13.89   | 13.94   | 14.05   |         |         | 13.94  |

## How the score works

For each job, an app gets full credit up to the fastest median plus a tenth of a second. The eight jumps count as eight steps, so they get eight tenths. A slower app's time is divided by that limit. The score is 100 divided by the geometric mean of the three results.

## What each job is

- **Open:** from the first command until the finished ten-minute edit has stopped changing on screen. The app was already running with another project.
- **Eight jumps:** one click each at 1:30, 7:30, 3:30, 9:30, 2:30, 8:30, 4:30 and 6:30 on the timeline. Each wait ends at the first frame of the final picture. Both apps showed the same eight frames in every round.
- **Export:** a separate one-minute edit in H.264, 1080p at 25 frames a second. The clock runs until the last change to the finished file. We checked every file.

## What to know about the comparison

- Both apps ran on the same MacBook Pro model (M5 Pro, 18 cores, 48 GB of memory, macOS 27.2), but on different days: Final Cut Pro on December 25, Kdenlive on December 26.
- Kdenlive ran on mains power. The power source for Final Cut Pro wasn't recorded.
- Final Cut Pro's project opening varied most, from 4.5 to 6.8 seconds.
- The letters stay the same without any one round.
- Final Cut Pro's picture was larger during the jumps, 597 by 336 points against 420 by 236 in Kdenlive.
- Final Cut Pro used its faster single-pass H.264 setting, which picks the data rate itself. Kdenlive used Apple's hardware encoder at an average of 20 Mb/s. We didn't compare picture quality.
- An earlier set from December 24 isn't used, because we couldn't prove when the project had finished opening.
- An independent reading of Kdenlive's three rounds found no differences.
