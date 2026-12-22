# Finding a row in Dia and Zen for Mac

These timings compare Dia and Zen only. We did not time Arc or use these results to grade it.

December 21, 2026 · M4 Max · Dia 1.62.2 (93918) and Zen 1.26b (126.12.10) for Mac. On a local 4,000-row page, we typed the final digit of FN-13862 into Find. Separately, we closed Find on row 3,862 and pressed Command-Up. We timed each keypress through the second matching screenshot, including scrolling and capture time. Six Find pairs and four return pairs passed.

Both signed desktop apps ran on the same Mac. Zen used the official release for the Store tag, without the optional compact sidebar patch. The earlier Zen pinned-tab test used another version and a different task.

## Reproducing the page

Use an offline HTML table with 4,000 rows. Row n contains its number, the string FN- followed by 10000 + n, and a short synthetic row label. Append FN-1386A in the second cell of row 2. Set the table to 620 px wide, with 16 px Menlo text on 24 px lines. The original HTML had SHA-256 `a11bc7a0124412f92af160b246c8eafc26fa7eaaf8945b8a8ab8cdb8b6744683`.

1. Start at the top with the first hit for fn-1386 visible on row 2. Type 2 to isolate FN-13862 on row 3,862. Verify the highlight.
2. Restore row 3,862, close Find and focus the page. Press Command-Up and verify the top row.

## Checking the result

We used 1,402 × 1,078 point windows. For each browser we compared the same 320 × 936 point area of page content with that browser’s calibration, accounting for sidebar width. The monotonic clock stopped at the second consecutive pixel match. We checked the image again 280 ms later. We rejected a changed start, a wrong endpoint or a wait over 1,600 ms.

We excluded an interrupted initial warmup, warmed up each task once and alternated which browser went first, reversing the order for the second task. We required normal memory pressure, at least 50% CPU idle and unchanged pageout, swap-in and swap-out counters across each pair. Return rounds 3 and 5 each recorded eight swap-ins, so we removed both browsers’ observations from each. All six Find rounds and return rounds 1, 2, 4 and 6 passed.

## Accepted times in milliseconds

| Browser | Action                             | Paired rounds in order                         |
| ------- | ---------------------------------- | ---------------------------------------------- |
| Dia     | Find row 3,862 with the last digit | 79.922, 55.500, 58.805, 69.790, 79.272, 66.067 |
| Dia     | Return to the first row            | 188.595, 187.134, 198.139, 187.853             |
| Zen     | Find row 3,862 with the last digit | 55.399, 77.184, 55.223, 62.898, 68.509, 63.876 |
| Zen     | Return to the first row            | 195.561, 203.260, 324.233, 197.917             |

Zen highlighted the match in 63 ms and Dia in 68 ms. Returning to the first row took 188 ms in Dia and 201 ms in Zen. Both median gaps were shorter than one frame at 60 Hz.
