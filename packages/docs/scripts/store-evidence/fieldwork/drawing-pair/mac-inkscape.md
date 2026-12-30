# Inkscape and VectorCraft on a Mac

On December 27, 2026, we compared Inkscape 1.4.3 (arm64) with the web edition of VectorCraft 0.25.3 in Chrome 159.0.8154.113 on one M4 Mac with 16 GB of memory and macOS 26.6.2. The map, the three jobs and the start and end rules are those of the [Illustrator page test](README.md).

Inkscape’s grade comes from these results. VectorCraft, SVG-Edit and Illustrator keep the grades from their [earlier Mac test](README.md). The [Linux comparison](linux.md) no longer sets a grade.

## Start and end

Each time counts only the app’s responses, not the pauses between steps or typing file names and paths.

- **Open:** from the first menu click until the map is fitted to the window, one patch has been selected and the selection is cleared. Only the second opening of the test map counts, after a different map.
- **Black:** from letting go of the drag around the island, through changing its fill and deselecting, to selecting one changed patch and clearing it.
- **Save:** from the first click on the save menu, through the options, to the last change to the file.

## Results

Times are in milliseconds, in round order. VectorCraft went first in rounds 1 and 3, Inkscape in round 2.

| App         | Job   | Round 1 | Round 2 | Round 3 | Median |
| ----------- | ----- | ------: | ------: | ------: | -----: |
| Inkscape    | Open  |    4217 |    4261 |    4301 |   4261 |
| Inkscape    | Black |    3833 |    3958 |    3925 |   3925 |
| Inkscape    | Save  |    2504 |    2541 |    2539 |   2539 |
| VectorCraft | Open  |    3530 |    3557 |    3648 |   3557 |
| VectorCraft | Black |    1288 |    1256 |    1240 |   1256 |
| VectorCraft | Save  |    1668 |    1613 |    1550 |   1613 |

Scored against VectorCraft, Inkscape gets 58.5 (C).

## Readings we corrected

- VectorCraft’s opening in round 3 first read 4683 ms. A faint flicker in the file window added about a second, although the window was fully drawn at 542 ms. We count 3648.
- In round 1, VectorCraft’s save first read 8081 ms because of a blinking text cursor, and Inkscape’s read 7171 ms because typing the path fell inside the timed window. Both were read again from the same recordings.

## Saved files

Each app’s three saved SVGs are byte for byte the same, and all hold 19,533 shapes at 8100 × 5400 in the original colors. Our checker accepts VectorCraft’s file as saved. It accepts Inkscape’s once one editor-settings element that Inkscape adds is removed from a copy.
