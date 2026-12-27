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

One ffmpeg x11grab recording at 30 frames per second covered both apps, one segment per timed job. The clock ran from the paste, key press or last click to the first frame where the cell area (a fixed 560x710 region, right and bottom 8 px masked out) matched its final correct frame within 0.05% changed pixels (luminance difference over 25) and then stayed unchanged for 3 seconds. Toolbars, the formula bar, the status bar, scrollbars, the pointer and the blinking cursor do not count. The whole window becoming still was recorded separately and is not scored. A pointer flash at the start of each segment aligned the action time to the recording clock.

The 0.05% allowance was fixed before round 1 after two untimed checks in both apps: a completely still screen registered 0.000000 changed pixels over 180 frames, and changing one digit (104243 to 104240) registered 0.1525% in Univer Sheets and 0.2583% in Calc, so the allowance sits below one digit and above noise.

## Results (cell-area milliseconds, rounds 1 to 3)

| Job | Univer Sheets | LibreOffice Calc |
|---|---|---|
| Paste | 3063, 3063, 3063 | 1663, 1664, 1663 |
| Fill down | 2364, 2330, 2329 | 1097, 1097, 1096 |
| Recalculate | 2330, 2364, 2364 | 1030, 1030, 1030 |
| Sort by qty | 1264, 1263, 1297 | 1064, 1064, 1064 |
| Filter West | 1196, 1196, 1196 | 1030, 997, 1030 |

Medians: paste 3063 / 1663, fill 2330 / 1097, recalculate 2364 / 1030, sort 1264 / 1064, filter 1196 / 1030. All five jobs had a median of at least one second in both apps, so all five count. Each app gets a tenth of a second per job without a deduction. We picked paste, fill and recalculate knowing Univer Sheets' times for them from the December 26 test. Times are exact frame counts at 30 frames per second, so they land on a 33 ms grid; identical rounds repeat because the same inputs replay deterministically.

## Checks

Before the counted rounds, one untimed run per app and job completed with the right end state, a different end picture from its start picture, and no two jobs sharing an end picture. After the rounds, the 30 end pictures were read blind under code names (30 of 30 showed the correct final state for their job, and the decoded key matched every blind judgement). Key values checked separately: pasted amount sum 2,844,967,384.84; last row amount 107859; fill last row 852.04 at rate 2; recalculate last row 1278.06 at rate 3 with G 1367.3442 and I 1710.0442; sorted first rows have qty 1 in both apps in the same order; West filter keeps 6,445 rows.

An earlier attempt the same day (launch-linux-394) is not counted anywhere: its screenshot timer silently reused stale frames on this recorder setup, and its whole-window end rule stopped at status-bar changes after the cells were done. Its results are kept in the test evidence marked not counted, with that reason.

Host notes: the counted rounds ran with only the test kit's processes on the machine (checked by process list during the rounds). Network egress from the test user was open during the rounds; the kit itself only used the local display and a loopback server, with no downloads in any timed path.
