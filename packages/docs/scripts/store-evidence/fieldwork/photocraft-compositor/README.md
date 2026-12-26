# Compositor and PhotoCraft for the web on a Mac

On December 26, 2026 we opened a 604 MB Photoshop document and exported a full-size PNG and a layered PSD in each editor. These measurements compare Compositor 1.9.5 (build 91) as a Mac app with PhotoCraft 0.24.6 for the web in Google Chrome 159.0.8154.113. Both editors get their guide speed grades from this test: Compositor A (100.00) and PhotoCraft C (74.66, just under a B at 75). We haven’t timed Compositor 2.1.1, the version used for some feature checks on the page. We haven’t timed Photoshop yet; in rehearsal, we couldn’t confirm that its window was in front, so the timed rounds haven’t started.

## What we checked

The synthetic uncompressed 8192 × 6144 RGB document had three opaque, full-size 8-bit raster layers named `Tile01`, `Tile02` and `Tile03`. Each held a different pattern, and the top layer hid the other two. We inspected every finished screen picture ourselves before opening the times and clicked `Tile02` after opening the file to confirm the editor responded. We compared every pixel of each exported PNG against the reference image, and for each exported PSD we checked both the flattened preview and the pixels of all three named layers. We accepted no pixel differences.

This tests simple raster layers. It says nothing about keeping text, masks, effects or adjustment layers editable. Files can differ in metadata, profiles or compression even when the decoded pixels match.

## How we timed it

Both apps ran offline on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 26.6.2, 1920 × 1080 display), in separate sessions at different times rather than alternating. PhotoCraft’s web edition ran locally in Google Chrome 159.0.8154.113. After practice, each app ran three counted rounds and the middle time counts for each job. We set the Folder window to the same starting state before each PhotoCraft round.

- **Open the 604 MB PSD.** Timed from confirming the file in the picker through the last visible canvas redraw and a click on `Tile02` to confirm the editor responded, including PhotoCraft’s memory confirmation prompt.
- **Export a full-size PNG.** Timed from the export command through the last change to the exported PNG file, excluding typing the file path and the five-second stability check.
- **Write a layered PSD.** Timed from the save command through the last change to the saved PSD file, excluding typing the file path and the five-second stability check.

## Results in milliseconds

| Editor     | Job                    | Round 1 | Round 2 | Round 3 | Median |
| ---------- | ---------------------- | ------: | ------: | ------: | -----: |
| Compositor | Open the 604 MB PSD    |  2580.0 |  2545.6 |  2584.4 | 2580.0 |
| Compositor | Export a full-size PNG |  1568.8 |  1565.2 |  1512.6 | 1565.2 |
| Compositor | Write a layered PSD    |  3841.5 |  3878.3 |  3872.0 | 3872.0 |
| PhotoCraft | Open the 604 MB PSD    |  3054.8 |  3065.2 |  3073.8 | 3065.2 |
| PhotoCraft | Export a full-size PNG |  3331.6 |  3342.1 |  3291.5 | 3331.6 |
| PhotoCraft | Write a layered PSD    |  3988.5 |  4384.8 |  4171.7 | 4171.7 |

Compositor was faster on all three jobs. The clearest gap was exporting the full-size PNG (1.57 s vs 3.33 s), while opening the 604 MB PSD (2.58 s vs 3.07 s) and writing the layered PSD (3.87 s vs 4.17 s) were closer. Every spread across the three rounds was under 10%.

For each job we gave full credit through 100 ms above the faster median. We divided each median by that limit, treating ratios below one as one. Each score is 100 divided by the geometric mean of the three ratios. PhotoCraft lands at 74.66, just under a B (75), and stays a C if any single round is left out.

| Rounds included | Compositor | PhotoCraft for the web |
| --------------- | ---------: | ---------------------: |
| All three       |     100.00 |                  74.66 |
| 2 and 3         |     100.00 |                  73.60 |
| 1 and 3         |     100.00 |                  74.92 |
| 1 and 2         |     100.00 |                  74.36 |

## Run notes and uncounted attempts

- **PhotoCraft round 1 background-analysis check.** No pre-round background-analysis baseline was recorded immediately before PhotoCraft round 1. Afterward, a read-only query of macOS’s system log (`log show`) across the full round window (`14:04:40` to `14:13:00` PT) showed zero entries for `mediaanalysisd`, `photoanalysisd` or `mediaanalysisd-access` (output SHA-256 `da1b28eff7848fc42698579387fb9881a2bd1ceda8151ba16617a3b63550718b`), so round 1 counted. Rounds 2 and 3 each had fresh pre-round baselines and passed cleanly (`+4 cs` and `+6 cs`).
- **Folder window starting state.** We set the Folder window to the same starting state before each PhotoCraft round (off-clock, using only a temporary copy inside the test folder that was removed before the round began) so macOS’s saved Folder path matched practice without a suggestion bar.
- **Uncounted stopped attempts.** Five earlier PhotoCraft attempts stopped during the untimed warm-up job before any scored job ran (four stopped on the Folder window’s visual check before the starting-state restore was added, and one stopped on an operator prompt mismatch). A sixth uncounted attempt stalled during the untimed warm-up job before step 2 input was sent; its frame log showed step 1 finished and step 2 never started while window polling stayed steady, confirming a script/timer stall rather than PhotoCraft hanging. All uncounted attempts stopped before any scored job ran and remain on record as not counted.
