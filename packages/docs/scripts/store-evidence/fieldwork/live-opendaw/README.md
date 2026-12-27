# Ableton Live and openDAW on December 27, 2026

On one M4 Mac with 16 GB of memory and macOS 26.6.2, we imported 16 synthetic stereo WAV files of 90 seconds each into the Ableton Live 12 Suite desktop trial and openDAW in Chrome 159. openDAW took the same files in an uncompressed ZIP. We stopped when all tracks were in place and ready to play. Pressing the space bar immediately afterwards started playback in every round. Live continued analysing for about 11 seconds after that. We didn’t measure when its waveforms appeared. We timed each stereo mix through the last change to the complete WAV on disk, leaving out time spent entering the path. We checked the 44.1 kHz, 16-bit files after timing. We repeated import and export for both apps because the first clocks stopped at different points. We used the three new rounds for those tasks and kept the five original rounds for reopening each app’s own saved session. Live’s reopening times ranged from 0.82 to 1.01 seconds. We alternated which app went first.

Milliseconds in round order. Import and export use A1–A3. Reopen uses R1–R5.

| App          | Job                      | Times                                                     |
| ------------ | ------------------------ | --------------------------------------------------------- |
| Ableton Live | Import 16 audio tracks   | 1886.92307472229, 2046.0009574890137, 2067.086935043335   |
| Ableton Live | Export a stereo WAV file | 852.9670238494873, 784.4617366790771, 777.8174877166748   |
| Ableton Live | Reopen the saved session | 816, 826, 1009, 827, 848                                  |
| openDAW      | Import 16 audio tracks   | 5450.26707649231, 5505.249261856079, 5561.355113983154    |
| openDAW      | Export a stereo WAV file | 2378.124475479126, 2366.2283420562744, 2403.6521911621094 |
| openDAW      | Reopen the saved session | 2487, 2444, 2458, 2465, 2469                              |
