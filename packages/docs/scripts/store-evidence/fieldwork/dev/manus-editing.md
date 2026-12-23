# Editing an unsent prompt on Mac

On December 21, 2026 we used an M4 Max running macOS 27.2. We verified the signed native Mac applications Manus Studio 2.1.11 (2.1.11.88) and OpenClaw 2026.12.13 (2612001390). OpenClaw used its bundled local runtime with no model or channels configured. Neither app sent the prompt.

## Reproduce the edit

Start with a blank composer and enter the following line.

```text
Make a table with region and count. Sort largest first. Input data: East 47, West 53
```

1. Select only the final `53`. Replace it with `61`.
2. In a separate trial, prepare the same replacement, then press Command-Z to restore `53`.

Reset the draft before each action. Time from input dispatch through the second consecutive screenshot matching the expected text region. Check again after 280 ms. The crop omits the caret and part of the last digit, so we also verified the full text through macOS Accessibility. All 28 actions passed the text checks.

## Accepted times in milliseconds

| Task               | Round | Manus Studio |  OpenClaw |
| ------------------ | ----: | -----------: | --------: |
| Replace 53 with 61 |     1 |    52.376167 | 42.887125 |
| Replace 53 with 61 |     4 |    40.218417 | 52.977167 |
| Replace 53 with 61 |     5 |    31.242834 | 36.779459 |
| Undo the change    |     1 |    34.458416 | 37.241625 |
| Undo the change    |     5 |      28.0945 |  41.62725 |
| Undo the change    |     6 |    38.376375 |  27.85625 |

Each task had one warmup pair followed by six rounds with alternating app order. We discarded both sides when CPU idle fell below 50%, memory pressure rose above normal, or pageouts or swap counters changed. We excluded edit rounds 2, 3 and 6 and undo rounds 2, 3 and 4. We kept earlier calibration runs out of this series.

Replacing two digits took a median of 40 ms in Manus and 43 ms in OpenClaw. Undo took 34 ms and 37 ms respectively. With only three pairs per task and less than 3 ms between medians, we couldn’t distinguish a meaningful speed difference. Screen capture contributes to these times. We did not grade agent performance.
