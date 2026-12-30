# Browser recording on December 27, 2026

## Both services online, December 30, 2026

These results replace the December 27 run of this comparison. Clips is ours. Its editing grade still comes from the Cap comparison. Both online services ran in signed-in Chrome 159.0.8154.113 on one M4 Mac with 16 GB of memory and macOS 27.3, in a 1500 × 960 window. Upload measured 797 Mbps and download 724 Mbps. Loom was on the free plan during its trial, and we used only free-plan features. Clips ran on clips.agent-native.com (client build manifest-dfb34cf3.js). The automatic redirect to the beta site, which applies only to @builder.io accounts, was turned off.

We recorded the same animated report, about 12 seconds long, without audio or camera. We timed Share to active recording, Stop to the first moving frame of the saved recording on its recording page, including upload, processing and pressing Play, then opening the saved link in a fresh tab to playback. Stop was a click in both apps. Both apps count down before recording, and both start times include it. Before each timed recording and each reopening we closed that app’s tabs and opened a new one, without restarting Chrome. We ran three rounds: Loom first, then Clips first, then Loom first. The first try at round two was voided because a setup step failed, and we redid both apps’ round two before reading any time.

Both apps make new recordings public by default. We set Loom’s to restricted before each recording. The signed-in owner played every recording. For Stop, Loom’s link was restricted and Clips’ was still public; for reopening, both were restricted. One more Clips take, restricted from the start, played after 4.76 s. It isn’t scored.

| Job              | Loom (ms)      | Hosted Clips (ms) |
| ---------------- | -------------- | ----------------- |
| Start            | 4798,4814,4766 | 4340,4480,4566    |
| Stop to playback | 6924,5584,5624 | 4331,4826,4159    |
| Reopen           | 1772,1990,1807 | 1164,1125,1440    |

Loom scored 80.7 (B) and Clips 100 (A). Loom’s stop times varied by 24% of the middle time and Clips’ reopening times by 27%.

The December 27 middle times were 4926 ms and 4472 ms to start, 5687 ms and 6916 ms from Stop, and 1769 ms and 3569 ms to reopen (Loom, then Clips). The two runs differ in more than the date. Stop was the Escape key then. That run’s script also waited for the reopened video to report its length before pressing Play, and Clips changed its recording page later that day. We can’t separate how much of the change in Clips’ times comes from each.

## Local Clips and online Loom, December 27, 2026

Clips is ours. Its server and storage ran on the same Mac, avoiding an internet round trip. Loom ran online. Both recorded a synthetic animated report in a 1500 × 966 browser tab without a camera or microphone. The Mac had an M4, 16 GB of memory, macOS 26.6.2 and Chrome 159. The connection measured 790.5 Mbps up and 764.5 Mbps down.

We excluded practice. Loom went first, then Clips, then Loom. We waited 11.5 seconds after recording started before returning to stop. Starting includes Loom’s countdown. Stopping includes saving, processing and pressing Play when ready. We reopened each recording in a new tab in the same session.

| Job                         | Loom (ms)                             | Clips (ms)                            |
| --------------------------- | ------------------------------------- | ------------------------------------- |
| Start recording             | 4917.395125, 4968.708791, 4958.16375  | 3442.420792, 3448.122458, 3451.110167 |
| Stop and play the recording | 4989.273042, 5469.090917, 5372.211542 | 2141.054333, 2126.578167, 2127.770459 |
| Reopen the recording        | 1852.166375, 1817.405041, 1822.230625 | 764.509709, 797.393625, 703.039583    |

In round three Clips started playback before reporting the duration. An untimed check confirmed 11.751 seconds at 1500 × 966. The recording grades are separate from the editing test against Cap.
