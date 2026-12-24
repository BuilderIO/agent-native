# Warp and Ghostty

December 23, 2026 · We timed how long each terminal took to work through three huge streams of text: a server log of about 403 million lines (31.8 GB), colored test output (6.8 GB) and a Japanese product list (12.9 GB). Both ran in full-screen mode, where the terminal doesn’t keep earlier lines to scroll back to. Warp normally shows output in blocks, and we didn’t time that. We didn’t time short outputs, typing, scrolling or startup. We ran these tests on a rented Mac, not on one of our own: a Mac mini with M4, 16 GB, macOS 26.6.2. Warp 0.2026.12.16.08.18.00 and Ghostty 1.4.0, signed out. Three rounds, taking turns to go first. Each time runs from the first text sent to the terminal’s answer after the last line, which doesn’t promise a finished picture on screen. Both apps had the same text area, 128 columns by 47 rows. For that we hid Warp’s tab sidebar and set its window size; its window was 63 pixels taller. One round was thrown out for both apps and repeated, because macOS recorded activity in its notices during the round. Practice was repeated after a fault in our method. macOS recorded update activity during the third counted round. Our records don’t show during which job. Warp opened with a second, idle tab by default. We didn’t measure that tab’s processor use separately. An earlier series of three rounds was thrown out before anyone read its times, because two macOS notices overlapped a corner of Warp’s text area.

All three texts are made up by our own script and are the same for both terminals.

[Every counted round](runs.csv). For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

| App     | Score    | Leaving out one round |
| ------- | -------- | --------------------- |
| Ghostty | 100, A   | 100                   |
| Warp    | 23.85, D | 23.76 to 24.05        |
