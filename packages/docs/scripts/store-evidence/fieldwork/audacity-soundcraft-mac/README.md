# Audacity and SoundCraft on a Mac

We tested Audacity 4.0.2 and SoundCraft web 0.21.0 in Chrome for Testing 159 on December 27 and 28, 2026. Both ran on one M4 Mac with 16 GB of memory and macOS 26.6.2. Audacity scored A (100) and SoundCraft D (23.43) in this two-app test. We rebuilt the audio files for this comparison. The Audition guide uses its own recordings and timings.

## Times in milliseconds

| Job                                  | App        | Rounds in order     | Median |
| ------------------------------------ | ---------- | ------------------- | -----: |
| Open a 30-minute WAV                 | Audacity   | 1167, 1200, 1167    |   1167 |
| Open a 30-minute WAV                 | SoundCraft | 1766, 1733, 1733    |   1733 |
| Mix 12 two-minute tracks to one WAV  | Audacity   | 629, 626, 629       |    629 |
| Mix 12 two-minute tracks to one WAV  | SoundCraft | 3289, 3298, 3298    |   3298 |
| Limit to −6 dB and export 30 minutes | Audacity   | 3704, 3730, 3740    |   3730 |
| Limit to −6 dB and export 30 minutes | SoundCraft | 48139, 48077, 48192 |  48139 |

The times exclude menus, dialogs and setup. For the mix, Audacity imported all tracks together and SoundCraft imported them individually before timing began. The first successful mixes were 20 minutes apart because Audacity’s earlier attempts wrote no file. We excluded those attempts.

Audacity’s Limiter used a 20 ms release and SoundCraft’s Maximizer used 50 ms. Both exports peaked at −6.0 dB. All exports were stereo 24-bit WAV files at 48 kHz. SoundCraft’s mix matched the sum of the 12 tracks exactly. Audacity’s differed by −119 dB.
