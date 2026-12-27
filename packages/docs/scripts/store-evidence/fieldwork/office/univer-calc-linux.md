# Univer Sheets and LibreOffice Calc on Linux: paste, fill, recalculate, sort and filter

December 27, 2026. Univer Sheets 1.7.0 (the free edition, served locally) and LibreOffice Calc 24.2.7.2, timed on the same Linux computer (launch-linux-401, c4d-standard-16, 16 cores), one app at a time in a visible window, alternating who went first. This is a separate Linux test beside the December 26 Univer/GridCraft test and beside Calc's Mac grade on the guide page; neither existing grade changes.

## Jobs

All jobs use the same made-up 25,000 rows as the December 26 test (columns id, region, product, qty, price, amount; H1 holds the rate 2, then 3). Data moved between apps only as pasted text. The free Univer Sheets cannot open or save Excel files, and no Excel import or export was used in either app.

1. Paste the 25,000 rows as plain text into a blank sheet. Calc's text import window appeared inside this job and was clicked as soon as it was ready, with its tab settings left as they were.
2. Fill `=D2*E2*$H$1` down from row 2 to row 25,001 with Ctrl+D, with the last rows on screen when the job started.
3. Recalculate: change H1 from 2 to 3 with the last rows on screen, until the three chained columns (`F = D*E*$H$1`, `G = F*107/100`, `I = G+D*E`) were right on all rows.
4. Sort the table by qty, ascending, header row excluded.
5. Filter region to West only (6,445 of 25,000 rows).

## Clock

One ffmpeg x11grab recording at 30 frames per second covered both apps, one segment per timed job. Each segment begins with the pointer parked in a 60x60 area at the bottom-right of the screen (x 1480, y 830): it moves in at frame 20 and leaves at frame 33 in all 30 recordings. The clock starts at that leaving frame, detected by at least 20 pixels in the parking area changing by more than 25 luminance levels, the same rule in both apps. It ends at the first frame where the cell area (a fixed 560x710 region, right and bottom 8 px masked out) matched its final correct frame within 0.05% changed pixels (luminance difference over 25) and then stayed unchanged until the recording ended, at least 2 seconds later. Toolbars, the formula bar, the status bar, scrollbars, the pointer and the blinking cursor do not count. The whole window becoming still was recorded separately and is not scored.

The 0.05% allowance was fixed before round 1 after two untimed checks in both apps: a completely still screen registered 0.000000 changed pixels over 180 frames, and changing one digit (104243 to 104240) registered 0.1525% in Univer Sheets and 0.2583% in Calc, so the allowance sits below one digit and above noise.

Correction to the first analysis: the start frame was first detected by a hash change in the top-left corner, which video compression noise (at most 3 luminance levels) triggered at frames 1 to 4, about a second before the pointer actually moved. That put about a second onto every job in both apps, so the first results were withdrawn. The times below were corrected by re-reading the start frame in the same recordings with the parking-spot rule above; no job was re-timed, and the end rule and all three rounds are unchanged. The corrected Univer times for paste, fill and recalculate (about 2.0, 1.27 and 1.33 seconds) also fit the December 26 test (1.97, 1.41 and 1.15 seconds).

## Results (cell-area milliseconds, rounds 1 to 3)

| Job         | Univer Sheets    | LibreOffice Calc |
| ----------- | ---------------- | ---------------- |
| Paste       | 2000, 2000, 2000 | 600, 600, 600    |
| Fill down   | 1300, 1267, 1267 | 100, 100, 100    |
| Recalculate | 1300, 1333, 1333 | 33, 33, 33       |
| Sort by qty | 200, 200, 233    | 67, 67, 67       |
| Filter West | 133, 133, 133    | 67, 33, 67       |

Medians: paste 2000 / 600, fill 1267 / 100, recalculate 1333 / 33, sort 200 / 67, filter 133 / 67. Sorting and filtering took under a second in both apps, so they do not count toward the grade. The grade uses paste, fill and recalculate, with a tenth of a second added to the fastest time in each job and the three job ratios combined as a geometric mean: Univer Sheets 17.665 (D), LibreOffice Calc 100 (A). We picked paste, fill and recalculate knowing Univer Sheets' times for them from the December 26 test. Times are exact frame counts at 30 frames per second, so they land on a 33 ms grid and are exact to about 33 ms; identical rounds repeat because the same inputs replay deterministically.

## Checks

Before the counted rounds, one untimed run per app and job completed with the right end state, a different end picture from its start picture, and no two jobs sharing an end picture. After the rounds, the 30 end pictures were read blind under code names (30 of 30 showed the correct final state for their job, and the decoded key matched every blind judgement). Key values checked separately: pasted amount sum 2,844,967,384.84; last row amount 107859; fill last row 852.04 at rate 2; recalculate last row 1278.06 at rate 3 with G 1367.3442 and I 1710.0442; sorted first rows have qty 1 in both apps in the same order; West filter keeps 6,445 rows.

An earlier attempt the same day (launch-linux-394) is not counted anywhere: its screenshot timer silently reused stale frames on this recorder setup, and its whole-window end rule stopped at status-bar changes after the cells were done. Its results are kept in the test evidence marked not counted, with that reason.

Host notes: the counted rounds ran with only the test kit's processes on the machine (checked by process list during the rounds). Network egress from the test user was open during the rounds; the kit itself only used the local display and a loopback server, with no downloads in any timed path.
