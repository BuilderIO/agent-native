# Viewing the USWDS Design Kit Beta on December 27, 2026

We compared the signed-out [Figma Community preview](https://www.figma.com/community/file/1440921849343185329/uswds-design-kit-beta) with the [local CC0 file](https://github.com/uswds/uswds-for-designers/blob/d607f4d1c14e19f8ed1df2283b9f9290c0853f0b/figma/uswds-design-kit-beta.fig) in FigCraft Web 0.20.0. Both showed the same 59-page Beta 0.3 design in Chrome 159 on an M4 Mac with 16 GB of memory and macOS 27.3. Figma went first in rounds one, three and five. FigCraft went first in rounds two and four. We ran the first three rounds in the morning and the last two that afternoon on the same Mac. We measured the connection speed only in the morning.

Opening included the network and preview in Figma, and local loading, file drop and dismissal of the import report in FigCraft. The viewport was 1320 × 803. The canvas sizes and automatic fits differed. We used four matching pages and left out component pages with missing text. We cycled through Typography, Spacing, Color and Start here five times. We zoomed to the blue, indigo and violet swatches and back five times, from 4% to 31% in Figma and about 2% to 25% in FigCraft. We added the waits from each input to the matching frame, excluding pauses between actions.

| App      | Job                        | Round 1 (ms) | Round 2 (ms) | Round 3 (ms) | Round 4 (ms) | Round 5 (ms) |
| -------- | -------------------------- | -----------: | -----------: | -----------: | -----------: | -----------: |
| Figma    | Open the 59-page design    |     4950.628 |     4680.678 |     4799.159 |     5600.653 |     6045.976 |
| Figma    | Switch pages 20 times      |     2217.786 |     2245.747 |     2185.594 |     1834.646 |     1846.374 |
| Figma    | Zoom in and out five times |     1383.678 |     1363.997 |     1329.276 |     1407.656 |     1350.963 |
| FigCraft | Open the 59-page design    |     1880.720 |     1933.258 |     1915.771 |     1924.094 |     1932.564 |
| FigCraft | Switch pages 20 times      |      905.295 |      597.639 |      927.474 |      915.606 |      889.739 |
| FigCraft | Zoom in and out five times |     1774.930 |     1704.302 |     1748.181 |     1768.455 |     1701.774 |

FigCraft’s page switching varied by 36% of its median. We kept every round. This test covers viewing only. With one opening, 20 page changes and 10 zoom actions per round, Figma scored 74.22 (C) and FigCraft 100 (A). Leaving out any one round gives Figma 72.61 to 74.60, still a C.
