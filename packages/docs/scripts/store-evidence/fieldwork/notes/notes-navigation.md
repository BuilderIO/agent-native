# Moving through a 100-item note

On December 21, 2026 we compared Apple Notes 4.13 (3146.121.7) for Mac with Memos 26.11.3 on an M2 Pro running macOS 26.5.2 (25F84). We checked the native Notes signature and matched the Memos ARM64 archive and executable to the Store hashes. Memos ran on the same Mac, with its ordinary web interface open in Chrome Canary 156.0.8061.0.

We opened the same 100 synthetic items in two 900 × 850 windows. From the top, we pressed Command-Down to reveal the last item. From the bottom, we pressed Command-Up to return to the first. Timing ran from the shortcut to the first frame showing the requested position. We checked the visible character range in Notes and the scroll boundary in Memos. All 36 actions reached their targets.

We alternated application order. For each direction we omitted one warmup pair and excluded both observations whenever disk or paging activity exceeded the test limits. That removed pairs 1 and 2 going down and pairs 1 and 4 going up. The IDs below preserve acquisition order within each task.

## Accepted times in milliseconds

| Task                     | Pair | Apple Notes |      Memos |
| ------------------------ | ---: | ----------: | ---------: |
| Reveal the last item     |    3 |   41.077167 | 153.827792 |
| Reveal the last item     |    4 |   37.183083 | 169.160208 |
| Reveal the last item     |    5 |   42.544667 |   166.1325 |
| Reveal the last item     |    6 |   41.663959 | 171.392375 |
| Reveal the last item     |    7 |      42.075 |   169.4955 |
| Reveal the last item     |    8 |   41.214125 | 170.519792 |
| Return to the first item |    2 |   40.698375 | 163.836125 |
| Return to the first item |    3 |   35.611333 | 158.949083 |
| Return to the first item |    5 |   37.873041 |   166.1345 |
| Return to the first item |    6 |   44.166334 |   160.7455 |
| Return to the first item |    7 |   35.258125 | 165.728625 |
| Return to the first item |    8 |   31.937292 | 160.568125 |

Apple Notes showed the last item in 41 ms and Memos in 169 ms. Returning to the first item took 37 ms in Apple Notes and 162 ms in Memos. These are medians from six pairs in each direction.

The apps format and scroll the note differently. Memos added a trailing newline. These times include screen capture and apply only to the two open views. We did not use them for an overall speed grade.
