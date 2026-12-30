# Inkscape and VectorCraft on Linux

On December 26, 2026, we compared Inkscape 1.4.3 with the web edition of VectorCraft 0.25.3 on one Linux machine with 16 virtual CPUs and an NVIDIA L4. Inkscape used Ubuntu 26.04 packages. VectorCraft ran from a local server in Chrome for Testing 159.0.8154.112. We checked that its canvas used the L4. Both apps used the same 1600 × 900 display, one at a time.

Only Inkscape gets its grade from these results. VectorCraft, SVG-Edit and Illustrator keep their [Mac results](README.md). SVG-Edit 7.5.0 opened the map on Linux, but the browser blocked the file picker when we chose Save as SVG, so we left it out of this comparison.

## What we timed

Each turn started with the app running and a fresh copy of the same 34,974,677-byte map used on the Mac. The three rounds started with Inkscape, VectorCraft and Inkscape, respectively. Each app did all three jobs in this order.

1. Open the map from the File menu, wait for the whole drawing to appear, select one red patch and clear the selection.
2. Save the unchanged drawing as a new SVG from the File menu, including the SVG options in VectorCraft. Inkscape showed a file chooser. VectorCraft downloaded the file automatically. The clock stopped at the last change to the file, checked against two seconds without a change.
3. Drag a rectangle around the 4,562 red patches on the upper left island, change their fill to black, clear the selection, select one changed patch and clear it again.

We added up the time from each input to the last visible change in the area we watched, except for the final file write. This includes the work of sending the inputs and checking the screen. It leaves out the pauses between steps, the extra wait to confirm each result and the time spent saving screenshots. We checked the pictures and the shapes in the saved SVGs before reading the times.

## Results

Times below are in milliseconds. We use the middle of the three times for each job. For each job we divide the app’s median by the fastest median plus 100 milliseconds, using 1 if the ratio is smaller. The score is 100 divided by the geometric mean of those three ratios.

| App         | Job     |      Round 1 |      Round 2 |      Round 3 |       Median |
| ----------- | ------- | -----------: | -----------: | -----------: | -----------: |
| Inkscape    | Open    | 12535.877933 | 13082.205656 | 12587.430235 | 12587.430235 |
| Inkscape    | Save    |  5009.942260 |  5006.147716 |  4927.591598 |  5006.147716 |
| Inkscape    | Recolor | 23663.779179 | 23939.894848 | 23756.255984 | 23756.255984 |
| VectorCraft | Open    |  6688.368758 |  6605.428688 |  6695.673299 |  6688.368758 |
| VectorCraft | Save    |  2813.677065 |  3969.682186 |  3527.754658 |  3527.754658 |
| VectorCraft | Recolor |  4770.959037 |  4720.574868 |  4453.352846 |  4720.574868 |

Inkscape scored 43.0 (D). VectorCraft was fastest on each job and set the Linux reference at 100. Its saves varied from 2.8 to 4.0 seconds. All three rounds count. Leaving out each round in turn gave Inkscape 41.4 to 43.1, with the same letter and order each time.
