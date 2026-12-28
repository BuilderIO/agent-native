# Navigating a 32-page PDF

December 21, 2026 · M4 Max · Acrobat Pro 26.003.22210 and PdfCraft 0.23.2 for Mac. We opened the same local PDF at Fit Page. Each shortcut had six verified pairs. We alternated which app went first after warmup and timed input through the second matching screen capture.

The synthetic field guide had 32 pages with a distinct station number on each. Both windows measured 1,402 × 1,078 points. From page 1 press End to reach 32. Separately, start on page 32 and press Page Up to reach 31. Check a 170 × 152 point area containing the station number. We recalibrated before the run after a toolbar collapsed during setup. We kept all measured pairs, including a 363 ms jump in PdfCraft.

The two signed desktop apps used the same input (SHA-256 `59c2aaa35125f7083210389fd14a4217ec3e31879e99577a559dbf67489655b7`). Each action had one excluded warmup pair and six alternating measured pairs. We dropped both results in a pair if memory pressure left normal or paging or swap counters changed. Each app had its own reference images. We required a matching start, two consecutive matching target captures and a further match at least 280 ms later. Times include input, drawing and capture. These narrow checks carry no speed grade.

## Accepted observations in milliseconds

| Mac app       | Task                           | Paired rounds in order                          |
| ------------- | ------------------------------ | ----------------------------------------------- |
| Adobe Acrobat | Jump from page 1 to page 32    | 51.000, 61.081, 53.614, 65.333, 60.043, 49.038  |
| Adobe Acrobat | Return from page 32 to page 31 | 65.624, 75.838, 51.653, 56.954, 54.188, 59.995  |
| PdfCraft      | Jump from page 1 to page 32    | 67.753, 363.221, 80.192, 73.421, 79.726, 69.986 |
| PdfCraft      | Return from page 32 to page 31 | 51.714, 39.357, 39.157, 40.358, 51.672, 40.268  |

Acrobat Pro reached the last page sooner in all six pairs. PdfCraft was quicker in all six when moving back one page. These results cover navigation in an open document only.
