# Moving through a report in Typora and StackEdit

December 21, 2026 · M2 Pro · macOS 26.5.2 on AC power. Typora 1.14.18 ran as the native Mac trial. StackEdit 5 ran in Safari 26.5.2 with the default split view. The loaded script filename, `app.4a860d498cf8c210e5e8.js`, matched the Store pin. We did not retain an independent hash of its contents.

We opened the same synthetic 17,967-character report with 302 paragraphs. After a warmup we alternated the starting application. Times use a monotonic clock and foreground keyboard input.

- **Jump to the last line.** From Command-Down to the first sampled frame with the last line at rest, confirmed by a second matching frame. Scroll animation and screen capture affect this measurement.
- **Copy the entire report.** From Command-A through an 80 ms pause, Command-C and an exact text match on the clipboard.

We excluded both sides of a pair for page-outs, incorrect clipboard text or disk activity reaching 20 MB/s or 1,000 transfers/s. The disk cutoffs were added after observing spikes. These small samples are shown without a speed grade.

## Recreate the report

Run this Python snippet to generate the input. Keep the five spaces before END and omit the final newline. The resulting 17,967 bytes have SHA-256 `acdee4652744f90cc1c77d1de836eaaee0b86e2fed78644a1eb6056b5e7e53eb`.

```python
lines = ["Field report 162"] + [
    f"Sector {i:03} recorded {i+31} samples during the morning survey."
    for i in range(1, 301)
]
for j in range(6):
    i = 155 + j * 12
    lines[i] = f"Sector {i} recorded qv162x{j}z during the morning survey."
lines.append("FINAL STATION 162     END OF REPORT")
report = "\n\n".join(lines).encode("ascii")
```

## All attempts in milliseconds

Column zero is the warmup. The two tasks have separate attempt numbers.

| Jump      | 0       | 1       | 2       | 3       | 4       | 5       | 6       | 7       | 8       |
| --------- | ------- | ------- | ------- | ------- | ------- | ------- | ------- | ------- | ------- |
| Typora    | 444.427 | 425.358 | 436.646 | 443.215 | 427.422 | 448.117 | 447.635 | 421.270 | 425.243 |
| StackEdit | 20.682  | 19.981  | 21.728  | 16.738  | 20.172  | 22.133  | 21.701  | 21.017  | 42.148  |

Pairs 1, 4, 5, 7 and 8 qualified. Medians were 425.358 ms for Typora and 21.017 ms for StackEdit.

| Copy      | 0       | 1       | 2       | 3       | 4       | 5       | 6       | 7       | 8       | 9       | 10      | 11      | 12      |
| --------- | ------- | ------- | ------- | ------- | ------- | ------- | ------- | ------- | ------- | ------- | ------- | ------- | ------- |
| Typora    | 206.001 | 197.133 | Failed  | Failed  | 202.374 | 209.858 | 203.793 | 213.954 | 207.996 | 212.085 | 204.518 | 208.595 | 210.007 |
| StackEdit | 125.780 | 118.197 | 128.858 | 124.450 | 123.854 | 116.767 | 122.597 | 120.215 | 126.066 | 121.345 | 121.298 | 127.937 | 127.432 |

Pairs 4, 7 and 10 qualified. Typora returned 17,666 characters on attempts 2 and 3. We observed the incorrect payloads after 210.052 and 205.014 ms, respectively, and recorded no successful completion times for those attempts. Medians were 204.518 ms for Typora and 121.298 ms for StackEdit.
