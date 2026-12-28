# Ableton Live and openDAW on December 27, 2026

On one M4 Mac with 16 GB of memory and macOS 26.6.2, we imported 16 synthetic stereo WAV files of 90 seconds each into the Ableton Live 12 Suite desktop trial and openDAW in Chrome 159. openDAW took the same files in an uncompressed ZIP. We repeated the imports using screen recordings because the earlier software checks could lag behind the screen. We stopped at the first frame showing all 16 tracks in place with the import dialog gone. The median was 192.8 ms in Live and 5594.9 ms in openDAW. In a separate check, both apps started playback on the first press of the space bar. Live was still drawing its waveforms. We timed each stereo mix through the last change to the complete WAV on disk, leaving out time spent entering the path. We checked the 44.1 kHz, 16-bit files after timing. We repeated the exports because the original clocks stopped at different points. We kept all five rounds for reopening each app’s own saved session. Live’s reopening times ranged from 0.82 to 1.01 seconds. We alternated which app went first.

Milliseconds in round order. Import uses T1–T3, export uses A1–A3 and reopen uses R1–R5.

| App          | Job                      | Times                                                     |
| ------------ | ------------------------ | --------------------------------------------------------- |
| Ableton Live | Import 16 audio tracks   | 149.1, 192.8, 195.7                                       |
| Ableton Live | Export a stereo WAV file | 852.9670238494873, 784.4617366790771, 777.8174877166748   |
| Ableton Live | Reopen the saved session | 816, 826, 1009, 827, 848                                  |
| openDAW      | Import 16 audio tracks   | 5491.0, 5594.9, 5609.6                                    |
| openDAW      | Export a stereo WAV file | 2378.124475479126, 2366.2283420562744, 2403.6521911621094 |
| openDAW      | Reopen the saved session | 2487, 2444, 2458, 2465, 2469                              |

The import times measure when the tracks appeared. In the three timed Live imports we pressed Space 822 to 870 ms after that frame. In a separate playback check, we pressed Space 137 ms after the tracks appeared in Live and at the end of import in openDAW. Both playheads advanced. Live continued analysing the audio for about 14 seconds in the timed imports. We excluded that background work and the separate playback checks from the scores.

The three jobs together gave Ableton Live 100 (A) and openDAW 19.42 (D).
