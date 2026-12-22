# Selecting measures in Sibelius First and MuseScore Studio

On December 21, 2026 we opened one MusicXML 3.1 flute part in Sibelius First
2026.11 (26.11.0.13211) and MuseScore Studio 4.7.8 (261202124) on the same
M4 Max Mac. Each window measured 1,728 × 1,084 points. At 50% zoom all six
systems fit on one page. Sibelius wrapped the final eight measures four and
four. MuseScore wrapped them six and two.

## Reproduce the score

Write 32 measures in 4/4 with no sharps or flats. Fill each measure with
four ascending quarter notes, cycling from C4 through B4 and back to C4.
Start the first measure on C4. Advance the starting note by two scale steps
for each new measure, so the next two start on E4 and G4. End the last
measure with a final barline. Check that all 128 notes render before testing.

## Check the selections

1. Select measure 1. Place the pointer in blank staff space in measure 32.
   Start the clock on mouse down and hold for 25 ms. Verify that only
   measure 32 is selected.
2. Start separately with measure 32 selected. Press Command-A with an
   8 ms key hold. Verify that the range spans measures 1 through 32.
   Sibelius First also includes the title in its system selection.

Clear the previous selection with Escape before preparing either starting
state. An initial setup without Escape failed the starting image check
before warmup. We excluded one warmup pair per task and kept all six
subsequent pairs, alternating which app went first.

We stopped at the second consecutive capture matching the expected
selection across the whole score, then checked the image again after
280 ms and verified the range in each app’s status bar. The elapsed times
include input, display and capture latency. Focus, window size, memory
pressure and paging stayed within the test conditions.

## Paired observations in milliseconds

| Task                    | App              | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 | Round 6 | Median |
| ----------------------- | ---------------- | ------: | ------: | ------: | ------: | ------: | ------: | -----: |
| Select the last measure | Sibelius First   |  61.290 |  83.242 | 106.394 |  68.505 |  88.151 |  84.739 | 83.991 |
| Select the last measure | MuseScore Studio | 149.934 |  79.692 |  66.447 |  73.465 |  80.188 |  65.673 | 76.579 |
| Select all 32 measures  | Sibelius First   |  45.031 |  46.857 |  63.349 |  64.271 |  63.340 |  65.589 | 63.345 |
| Select all 32 measures  | MuseScore Studio |  88.592 |  67.720 |  61.966 |  75.285 |  57.367 |  54.772 | 64.843 |

Both median differences are under one 60 Hz frame. These measurements
cover passage selection in the free First edition only. The separate
MuseScore transposition check used a different score and Mac.
