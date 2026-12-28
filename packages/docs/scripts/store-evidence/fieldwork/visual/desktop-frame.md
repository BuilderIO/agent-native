# Selecting and moving a layout frame

December 21, 2026 · M4 Max · InDesign 2027 (22.0.1.10) and DesignCraft 0.22.0 for Mac. We matched the displayed size at 56.5% and 100% zoom respectively. We kept all six selection pairs and four movement pairs after excluding two for memory paging. We alternated which app went first after warmup and timed input through the second matching screen capture.

The 500 × 620 point IDML page had nine separate frames in three rows. The center square measured 100 points on a side with a one-point outline. In a 1,402 × 1,078 point window, click 18 points left and 20 points above its center with nothing selected. For a separate move, start with the square selected and press Shift-Right. The outlined left edge went from 199.5 to 209.5 points. The selection shifted right 20 device pixels at 2× scale in both apps. Undo outside timing. We verified the handles in a 152 × 124 point area. Movement rounds 1 and 3 had 9 and 29 page-outs respectively. DesignCraft went first in three of four retained movement pairs. This example cannot establish IDML fidelity on complex projects.

The two signed desktop apps used the same input (SHA-256 `b57a5457ae695d41e9d1795fd9a86e190fef2047731fc60d65dba7b86796dca0`). Each action had one excluded warmup pair and six alternating measured pairs. We dropped both results in a pair if memory pressure left normal or paging or swap counters changed. Each app had its own reference images. We required a matching start, two consecutive matching target captures and a further match at least 280 ms later. Times include input, drawing and capture. These narrow checks carry no speed grade.

## Accepted observations in milliseconds

| Mac app        | Task                           | Paired rounds in order                         |
| -------------- | ------------------------------ | ---------------------------------------------- |
| Adobe InDesign | Select the center frame        | 36.429, 35.750, 38.904, 39.431, 39.099, 37.643 |
| Adobe InDesign | Move the frame 10 points right | 36.752, 33.691, 38.887, 33.563                 |
| DesignCraft    | Select the center frame        | 37.720, 39.169, 36.432, 46.172, 35.888, 37.347 |
| DesignCraft    | Move the frame 10 points right | 34.953, 40.489, 36.270, 36.316                 |

The medians were within 1.1 ms on both tasks. Neither editor had a clear advantage. These results cover one frame in a simple layout.
