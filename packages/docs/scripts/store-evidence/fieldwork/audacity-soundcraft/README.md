# Audacity and SoundCraft speed test

December 25, 2026. We timed the apps on two Mac minis of the same model (M4, 16 GB of memory, macOS 26.6.2): Audacity 4.0.2 on one, SoundCraft 0.21.0 in Chrome on the other. Each app did every job five times and the middle time counts. The clock stops when the picture has stopped changing or the file is complete. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. A separate reader checked the pictures without seeing the times and confirmed where our timer stopped.

The recording is one stereo WAV file, 30 minutes long, 518 MB, 48 kHz, 24-bit. The mix uses 12 stereo WAV files of 35 MB each. These results cover only these files.

- **Opening:** the app’s waits from the first click on the File menu until the whole waveform is shown and answers two clicks.
- **Limiting and exporting:** the app’s waits from selecting the whole recording, through the limiter and the export windows, until the new WAV file is completely written.
- **Mixing:** the app’s waits from the first click on the File menu until the new file is completely written. Importing and lining up the tracks isn’t counted.

Time spent typing or moving the pointer isn’t counted.

| Job                                                | Audacity     | SoundCraft    |
| -------------------------------------------------- | ------------ | ------------- |
| Open a 30-minute recording                         | 3.20 seconds | 2.75 seconds  |
| Limit a 30-minute recording to −6 dB and export it | 6.95 seconds | 49.26 seconds |
| Mix 12 two-minute tracks into one WAV file         | 2.84 seconds | 4.69 seconds  |

These are the middle times of five rounds, as we measured them. [All 30 counted times in milliseconds](runs.csv)

SoundCraft gets 0.11 seconds added to the limit job and the mix before grading. Its progress sign finishes slightly before the save window appears, and our timer watches that sign. We decided this before the first practice. That makes its times 49.37 and 4.80 seconds for the grade.

For each job, we divide an app’s time by the fastest time plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

| App        | Score   | Without any one round | 5% faster or slower on either Mac |
| ---------- | ------- | --------------------- | --------------------------------- |
| Audacity   | 96.2, A | 96.1 to 96.3          | 94.6 to 97.9                      |
| SoundCraft | 44.4, D | 44.4 to 44.5          | 43.0 to 46.0                      |

The letters stay the same in every one of these checks. They compare these two apps only. We haven’t timed Audition yet.

## Details

- SoundCraft’s opening times are a bit lower, but a stricter check of when its picture was really finished turns the order around, so we don’t name a faster app there.
- The limiter was set to −6 dB beforehand in both apps. SoundCraft imported the recording into an empty session, Audacity opened it directly.
- SoundCraft’s D comes mostly from the limit job. Without that job it would get 78.3, a B.
- Counted per click instead of per job, Audacity gets 100 and SoundCraft 48.2, the same letters.
- A correction made after one calculator had already shown the times: the figure for how much our own checks took up on SoundCraft’s Mac came from the wrong formula. We corrected it (0.1% to 0.3% of the time, limit 5%). It only decides whether the two may be compared, never enters a grade, and no time was changed.
- One Audacity round was thrown out before the counted ones: our own check of the output folder stopped it before the input. Neither app crashed in a counted round.
- SoundCraft ran out of memory once, in an untimed rehearsal on December 24. Exporting the 30-minute recording stopped with “audio I/O failed: out of memory”, in a browser session we had already used for other rehearsals. We don’t know the cause. In a new session the same export worked, and it worked in all five counted rounds.

## Credits

- “Frost Waltz” and “Reawakening” by Kevin MacLeod ([incompetech.com](https://incompetech.com)), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We cut, looped and filtered them and made them quieter.
- The [LibriVox reading of “Farthest North” by Charles Lanman](https://archive.org/details/farthestnorth_2506_librivox). We joined the first parts, made them louder and cut them to 30 minutes.
