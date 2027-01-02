# Compositor and PhotoCraft on a Mac

## December 30, 2026: one Mac mini, five rounds

The page uses this run. Compositor 2.2.1 (build 96) ran as a Mac app and PhotoCraft 0.24.6 inside Agent-Native Desktop 0.2.2685, both installed with Get, on one Mac mini (M4, 16 GB of memory, macOS 26.6.2, 1920 × 1080). The rule was written before the first counted round. Each time adds the waits from each click or key press to the last screen change, or for the last step of an export or save, to the complete file. Two AI readers set each end from pictures without times or scores. They agreed on 89 of 100 steps, differed by one picture on 10 and by two on 1, which a third reader judged. Where readers differed by one picture we used the reading that is worse for PhotoCraft.

| Editor     | Job                    | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 | Median |
| ---------- | ---------------------- | ------: | ------: | ------: | ------: | ------: | -----: |
| Compositor | Open the 604 MB PSD    |    1946 |    1968 |    1940 |    1977 |    1927 |   1946 |
| Compositor | Export a full-size PNG |    1872 |    1791 |    1826 |    1838 |    1857 |   1838 |
| Compositor | Write a layered PSD    |    4015 |    3989 |    3985 |    3903 |    3938 |   3985 |
| PhotoCraft | Open the 604 MB PSD    |    6551 |    3386 |    3387 |   10262 |    7731 |   6551 |
| PhotoCraft | Export a full-size PNG |    3297 |    3351 |    3292 |    3371 |    3327 |   3327 |
| PhotoCraft | Write a layered PSD    |    4159 |    4146 |    4176 |    4168 |    4159 |   4159 |

Compositor scores A (100.00) and PhotoCraft C (56.32) on this test.

How much the choices matter:

- **The late shift.** In rounds 1, 4 and 5, two divider lines in the Mac’s file window moved by one pixel seconds after it looked ready. We count it. In round 1 the readers split, and the third reader counted one picture less with a written doubt; we chose the later picture after seeing the times, which is also how rounds 4 and 5 were read. Without the shift PhotoCraft’s open times are 3267, 3386, 3387, 3378 and 3364 ms, a median of 3378, and its score is 70.2, still a C.
- **Where opening starts.** Timing only from confirming the file, PhotoCraft scores 66.2, still a C.
- **Compositor’s late changes.** The readers also split on a late change in two Compositor opens. Counting it, PhotoCraft scores 56.6.
- **Export menu.** PhotoCraft’s Export submenu opened while the pointer rested on it, before the clock started. That favors PhotoCraft.
- **Less firm.** Leaving a whole job out can give PhotoCraft a B, or a D without the PSD save.

The PNG order is the reverse of the earlier December 30 run, where PhotoCraft’s web edition exported sooner. The Mac, the Compositor version and export route, and PhotoCraft’s edition all changed, so we can’t say which caused it. That run, on an M5 Pro Mac, is recorded [with Pixelmator Pro](../pixelmator-compositor/README.md#separate-three-app-check-on-december-30-2026); there PhotoCraft’s web edition still showed “Saving…” 90 seconds after writing the PSD.

## December 26 and 27, 2026: the earlier test

The rest of this file records this test.

On December 26 and 27, 2026 we opened a 604 MB Photoshop document and exported a full-size PNG and a layered PSD in each editor. These measurements compare Compositor 1.9.5 (build 91) as a Mac app with PhotoCraft 0.24.6 for the web in Google Chrome 159.0.8154.113. In this test the scores were Compositor A (100.00) and PhotoCraft C (60.16). We haven’t timed Compositor 2.1.1, the version used for some feature checks on the page. We timed Photoshop in [a separate test with GIMP and PhotoCraft](../photoshop-gimp-photocraft/README.md).

## What we checked

The synthetic uncompressed 8192 × 6144 RGB document had three opaque, full-size 8-bit raster layers named `Tile01`, `Tile02` and `Tile03`. Each held a different pattern, and the top layer hid the other two. We inspected every finished screen picture ourselves before opening the times and clicked `Tile02` after opening the file to confirm the editor responded. We compared every pixel of each exported PNG against the reference image, and for each exported PSD we checked both the flattened preview and the pixels of all three named layers. We accepted no pixel differences.

This tests simple raster layers. It says nothing about keeping text, masks, effects or adjustment layers editable. Files can differ in metadata, profiles or compression even when the decoded pixels match.

## How we timed it

Both apps ran offline on Mac minis of the same model (M4, 10 cores, 16 GB of memory, macOS 26.6.2, 1920 × 1080 display). Openings ran on one Mac mini and exports on another, with the same Mac for both apps within each job. PhotoCraft’s web edition ran locally in Google Chrome 159.0.8154.113. We timed exports in separate sessions on December 26 and alternated the opening order over five rounds on December 27. The middle time counts for each job. We set the Folder window to the same starting state before each PhotoCraft round.

- **Open the 604 MB PSD.** Timed from confirming the file in the picker through the last visible canvas redraw and a click on `Tile02` to confirm the editor responded, including PhotoCraft’s memory confirmation prompt.
- **Export a full-size PNG.** Timed from the export command through the last change to the exported PNG file, excluding typing the file path and the five-second stability check.
- **Write a layered PSD.** Timed from the save command through the last change to the saved PSD file, excluding typing the file path and the five-second stability check.

## Results in milliseconds

| Editor     | Job                    | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 | Median |
| ---------- | ---------------------- | ------: | ------: | ------: | ------: | ------: | -----: |
| Compositor | Open the 604 MB PSD    |  1589.8 |  1549.2 |  1561.9 |  1567.7 |  1553.4 | 1561.9 |
| Compositor | Export a full-size PNG |  1568.8 |  1565.2 |  1512.6 |         |         | 1565.2 |
| Compositor | Write a layered PSD    |  3841.5 |  3878.3 |  3872.0 |         |         | 3872.0 |
| PhotoCraft | Open the 604 MB PSD    |  3632.1 |  3616.9 |  3662.7 |  3662.2 |  3609.7 | 3632.1 |
| PhotoCraft | Export a full-size PNG |  3331.6 |  3342.1 |  3291.5 |         |         | 3331.6 |
| PhotoCraft | Write a layered PSD    |  3988.5 |  4384.8 |  4171.7 |         |         | 4171.7 |

For each job we gave full credit through 100 ms above the faster median. We divided each median by that limit, treating ratios below one as one. Each score is 100 divided by the geometric mean of the three ratios.

## Opening, timed again on December 27

In the December 26 test, a faint trace of the open dialog was still over Compositor's canvas when our timer stopped. We timed opening again in five rounds, alternating which app went first. The timer now stops at the last visible change before two still seconds. We then click `Tile02` and add the time the app takes to answer. The two still seconds aren't counted. We looked at every finished picture: the canvas was complete, `Tile02` was selected and no trace of the dialog was left.

In rounds 3, 4 and 5, a button in Chrome's own toolbar folded up about two seconds after PhotoCraft's memory prompt was complete, and the timer took that for the finish. It isn't part of PhotoCraft, so we used the prompt's last visible change from the saved pictures instead: 671.6, 703.6 and 648.0 ms, not 2637.8, 2587.7 and 2597.9. A change counts as visible above 6 out of 255 in any color channel.

After the click, PhotoCraft blinks an outline around the selected layer. The last blink counts. Without it, PhotoCraft's middle opening time is 3062.1 ms and its score 63.68, still a C.

Compositor opened about a second faster than on December 26 (1561.9 against 2580.0 ms), and we don't know why. With its old time, PhotoCraft would score 70.55, also a C.

PhotoCraft scores 60.16. Leaving out any one of the five opening rounds gives 60.07 to 60.19. Earlier attempts stopped in our own script before giving an opening time.

## December 26 run notes and uncounted attempts

- **PhotoCraft round 1 background-analysis check.** No pre-round background-analysis baseline was recorded immediately before PhotoCraft round 1. Afterward, a read-only query of macOS’s system log (`log show`) across the full round window (`14:04:40` to `14:13:00` PT) showed zero entries for `mediaanalysisd`, `photoanalysisd` or `mediaanalysisd-access` (output SHA-256 `da1b28eff7848fc42698579387fb9881a2bd1ceda8151ba16617a3b63550718b`), so round 1 counted. Rounds 2 and 3 each had fresh pre-round baselines and passed cleanly (`+4 cs` and `+6 cs`).
- **Folder window starting state.** We set the Folder window to the same starting state before each PhotoCraft round (off-clock, using only a temporary copy inside the test folder that was removed before the round began) so macOS’s saved Folder path matched practice without a suggestion bar.
- **Uncounted stopped attempts.** Five earlier PhotoCraft attempts stopped during the untimed warm-up job before any scored job ran (four stopped on the Folder window’s visual check before the starting-state restore was added, and one stopped on an operator prompt mismatch). A sixth uncounted attempt stalled during the untimed warm-up job before step 2 input was sent; its frame log showed step 1 finished and step 2 never started while window polling stayed steady, confirming a script/timer stall rather than PhotoCraft hanging. All uncounted attempts stopped before any scored job ran and remain on record as not counted.
