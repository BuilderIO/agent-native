# Viewing the USWDS Design Kit Beta on December 27, 2026

We compared the signed-out [Figma Community preview](https://www.figma.com/community/file/1440921849343185329/uswds-design-kit-beta) with the [local CC0 file](https://github.com/uswds/uswds-for-designers/blob/d607f4d1c14e19f8ed1df2283b9f9290c0853f0b/figma/uswds-design-kit-beta.fig) in FigCraft Web 0.20.0. Both showed the same 59-page Beta 0.3 design in Chrome 159 on an M4 Mac with 16 GB of memory and macOS 27.3. Figma went first in rounds one and three. FigCraft went first in round two.

Opening included the network and preview in Figma, and local loading, file drop and dismissal of the import report in FigCraft. The viewport was 1320 × 803. The canvas sizes and automatic fits differed. We used four matching pages and left out component pages with missing text. We cycled through Typography, Spacing, Color and Start here five times. We zoomed to the blue, indigo and violet swatches and back five times, from 4% to 31% in Figma and about 2% to 25% in FigCraft. We added the waits from each input to the matching frame, excluding pauses between actions.

| App      | Job                        | Round 1 (ms) | Round 2 (ms) | Round 3 (ms) |
| -------- | -------------------------- | -----------: | -----------: | -----------: |
| Figma    | Open the 59-page design    |     4950.628 |     4680.678 |     4799.159 |
| Figma    | Switch pages 20 times      |     2217.786 |     2245.747 |     2185.594 |
| Figma    | Zoom in and out five times |     1383.678 |     1363.997 |     1329.276 |
| FigCraft | Open the 59-page design    |     1880.720 |     1933.258 |     1915.771 |
| FigCraft | Switch pages 20 times      |      905.295 |      597.639 |      927.474 |
| FigCraft | Zoom in and out five times |     1774.930 |     1704.302 |     1748.181 |

FigCraft’s page switching varied by 36% of its median. We kept every round. This test covers viewing only. FigCraft’s main grade comes from the separate editing test.
