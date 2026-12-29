# Browser recording on December 27, 2026

## Both services online, December 27, 2026

We chose this setup for Loom’s grade before timing it. Clips is ours. Its editing grade still comes from the Cap comparison. Both online services ran in signed-in Chrome 159 tabs on one M4 Mac with 16 GB of memory and macOS 27.3. Upload measured 650 Mbps and download 834 Mbps. Loom started an automatic trial. We used only free-plan features.

After practice we alternated the first app, starting with Loom. We recorded the same animated report without audio or camera. We timed Share to active recording including the countdown, Stop to the first moving frame including upload, processing and pressing Play, then opening the saved link in a fresh tab to playback. The 11.5 seconds of recording between actions were outside the timers. All ten videos played both times at 1500 × 966.

| Job              | Loom (ms)                                                  | Hosted Clips (ms)                                           |
| ---------------- | ---------------------------------------------------------- | ----------------------------------------------------------- |
| Start            | 4925.395292,4830.609,4925.513458,4929.358542,4943.913417   | 4963.816458,4460.878458,4463.150542,4471.926167,5957.063917 |
| Stop to playback | 5928.437458,4983.998583,6273.629583,5286.03725,5687.383458 | 6776.729,7418.494334,7545.478458,6367.028875,6915.5185      |
| Reopen           | 1752.145,1769.49425,1821.853041,1816.472584,1678.914709    | 4049.699458,5637.668792,3516.96075,3568.804167,3067.915667  |

The first three rounds gave Loom 97.49 and Clips 72.12. We added two rounds because the times varied. Using all five gives Loom 97.55 and Clips 75.97. The range divided by the median was 22.7% for Loom stopping and 33.5%, 17.0% and 72.0% for Clips starting, stopping and reopening. Clips reopened in 3.1 to 5.6 seconds. Dropping each round in turn gives Clips 73.6 to 77.1, spanning C and B.

## Local Clips and online Loom, December 27, 2026

Clips is ours. Its server and storage ran on the same Mac, avoiding an internet round trip. Loom ran online. Both recorded a synthetic animated report in a 1500 × 966 browser tab without a camera or microphone. The Mac had an M4, 16 GB of memory, macOS 26.6.2 and Chrome 159. The connection measured 790.5 Mbps up and 764.5 Mbps down.

We excluded practice. Loom went first, then Clips, then Loom. We waited 11.5 seconds after recording started before returning to stop. Starting includes Loom’s countdown. Stopping includes saving, processing and pressing Play when ready. We reopened each recording in a new tab in the same session.

| Job                         | Loom (ms)                             | Clips (ms)                            |
| --------------------------- | ------------------------------------- | ------------------------------------- |
| Start recording             | 4917.395125, 4968.708791, 4958.16375  | 3442.420792, 3448.122458, 3451.110167 |
| Stop and play the recording | 4989.273042, 5469.090917, 5372.211542 | 2141.054333, 2126.578167, 2127.770459 |
| Reopen the recording        | 1852.166375, 1817.405041, 1822.230625 | 764.509709, 797.393625, 703.039583    |

In round three Clips started playback before reporting the duration. An untimed check confirmed 11.751 seconds at 1500 × 966. The recording grades are separate from the editing test against Cap.
