# Recording locally with Cap and online with Loom

December 27, 2026

**Cap started recording sooner and played the video sooner both times.** Cap saves on the Mac. Loom uploads the recording, and its start time includes a countdown. Loom’s table grade comes from its separate comparison with Clips.

We recorded the same animated report without sound or camera on an M4 Mac with macOS 27.3. Cap Studio 0.7.1 ran locally. Loom ran in Chrome 159 on a trial using only free features. We timed Start or Share until recording began, Stop then Play until the picture moved, and opening the saved file or link then pressing Play until the picture moved. We left out the recording itself. We checked Cap’s playback about every 150 milliseconds, which can only make it look slower. Loom’s reopening times ranged from 1.74 to 2.62 seconds, a spread of 50% of the median. We kept all three rounds. Even without its three-second countdown, Loom would still get a D.

| App  | Job                           | Milliseconds in round order  |
| ---- | ----------------------------- | ---------------------------- |
| Cap  | Start recording               | 598.414, 609.675, 606.564    |
| Cap  | Stop and play the recording   | 592.133, 594.921, 592.367    |
| Cap  | Reopen and play the recording | 577.389, 588.214, 583.57     |
| Loom | Start recording               | 5014.732, 4896.199, 4948.569 |
| Loom | Stop and play the recording   | 5635.847, 5462.207, 5292.454 |
| Loom | Reopen and play the recording | 1766.987, 2621.086, 1737.729 |

Loom went first in rounds 1 and 3, Cap in round 2. We excluded setup, the 11.5 seconds recorded and the gap between jobs. The connection measured 733 Mbps up and 793 Mbps down. Loom’s upload and processing count. Cap opened a local .cap file.

Starting takes one action. Stopping and playing takes two, as does reopening and playing. The allowances were 100, 200 and 200 milliseconds. Cap scored 100 (A) and Loom 20.94 (D) in this comparison only.
