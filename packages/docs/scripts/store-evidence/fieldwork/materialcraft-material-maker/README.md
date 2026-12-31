# MaterialCraft and Material Maker speed test

December 30, 2026. We timed Material Maker 1.8 (Mac app, Vulkan on the M1 graphics chip) and MaterialCraft web 0.5.0, the edition Get installs (served locally with the Store’s sandbox headers, in Google Chrome 159.0.8154.113 with a new profile for every run), on one Mac mini with an M1 chip, 16 GB of memory, macOS 26.7.1 and a 1920 × 1080 screen.

This replaces the Linux test of December 26, 2026, which stays in this folder’s history.

## Why it was repeated, and when that was decided

The test had to be repeated because the old one had no recordings and its open and edit end points counted any pixel change. It was repeated on a Mac mini M1. We didn’t record why we moved from the Linux machine. The move and the fourth job were both decided before any time from this test existed, but after the old Linux grades and earlier Mac times for the web edition were known. The rules below were written after practice and before the first counted round.

The earlier Mac times for MaterialCraft’s web edition came from another Mac and another test. Compared with the Linux test, they were better for MaterialCraft at editing (6.2 seconds against 8.7) and exporting (17.6 against 37.8), and worse at opening (7.7 against 6.5). Material Maker’s earlier times on a Mac were also quicker than on Linux at opening and exporting, and slower at editing.

## Jobs

Both apps ran the same self-made graph built from two 4096x4096 8-bit PNG pictures through Levels and a Multiply blend to color, height and roughness maps.

- **Open a 4096-pixel material graph (512 px preview):** from clicking Open in the file window until the preview is finished. Material Maker draws only its 3D preview at this point; MaterialCraft draws the flat picture too.
- **Change one Levels output bound at 2048 px preview:** the color picture’s red output maximum goes from 0.90 to 0.00. The clock starts at the key press in MaterialCraft and at the first movement of a drag in Material Maker.
- **Change the Blend mode from Multiply to Screen at 2048 px preview:** from the click on Screen, with the list already open.
- **Export three 4096-pixel maps as 8-bit PNG:** from the final click until the last file is first complete under its final name, in a fresh process with no earlier export. The document stays as each app opens it: 4096 pixels in Material Maker, a 512-pixel preview in MaterialCraft.

The three picture jobs end at the last screen change inside the app’s work area. A later repaint is left out only if it differs from the final picture in no pixel by more than 12 of 255. Tooltips, finished notices, selection and focus marks and cursor blink don’t count. The 30 ms our script holds each click is kept in for both apps.

Each app ran all four jobs five times, taking turns to go first, one app open at a time in a fresh process, and the middle time counts. A job counts only if at least one app needed a second or more. [All 40 counted times in milliseconds](runs.csv)

| Job                            | Material Maker | MaterialCraft |
| ------------------------------ | -------------- | ------------- |
| Open the graph                 | 2.25 seconds   | 3.36 seconds  |
| Change one Levels output bound | 0.12 seconds   | 3.89 seconds  |
| Change the Blend mode          | 0.51 seconds   | 3.86 seconds  |
| Export three maps              | 14.96 seconds  | 19.13 seconds |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the results.

Scores: Material Maker A (100) and MaterialCraft D (26.6). Material Maker was faster at all four jobs. MaterialCraft’s Overall on its review is 51.5, where C starts at 50. Under the Linux test it was 49.9, a D. That change comes from the new test; it doesn’t show that MaterialCraft got faster.

- **Without the Screen job** MaterialCraft’s Speed would be 31.5 and its Overall 52.5.
- **Leaving out any one round** gives MaterialCraft a Speed of 26.5 to 26.7 and an Overall of 51.5 to 51.6.

## Checks

- **One fault in our checker.** The reference picture for MaterialCraft’s export run was saved before we trimmed 2 pixels from the watched area, so the checker flagged all of MaterialCraft’s export runs. We trimmed the reference the same way after the runs and checked again: 0.26% of pixels differed, against the 2% limit set before the first round. No time changed, so it changed no result. The first run of each round counts for both apps, with the same limit.
- **Exports.** 15 export sets (45 maps), including the 10 counted ones, match our own calculation within 1 level of 255.
- **Two AI readers** on different models read the 30 recordings of the picture jobs without times. They chose the same frame for all 30. They got the end rules word for word, plus two lines added to their instructions: a small recorder mark blinks in the bottom-right corner, and compression shimmer isn’t a change.
- **Where the readers and the log differ.** On MaterialCraft’s opening, the screen log ends 16 to 33 ms after the readers, when an old row highlight clears. Our rule for this test leaves selection marks out, though our general end rule counts selection outlines. We use the later log time, which is the worse one for MaterialCraft. The grades are the same either way.
- **Graphics.** Both apps drew on the M1 graphics chip. MaterialCraft calculates its graph on one processor thread (`Engine: CPU (1 threads)`); Material Maker calculates on the graphics chip.
