# Adobe Audition, Audacity and SoundCraft speed test

December 25–26, 2026. We timed the apps on three Mac minis of the same model (M4, 16 GB of memory, macOS 26.6.2): Adobe Audition 27.0.1, Audacity 4.0.2 and SoundCraft 0.21.0 in Chrome, one app per machine. Each app did every job five times and the middle time counts. The main figure uses the timer’s own end for all three apps, stopping when the picture has stopped changing or the file is complete. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. A separate reader checked the pictures without seeing the times and confirmed where our timer stopped.

The recording is one stereo WAV file, 30 minutes long, 518 MB, 48 kHz, 24-bit. The mix uses 12 stereo WAV files of 35 MB each. These results cover only these files.

- **Opening:** the app’s waits from the first click on the File menu until the whole waveform is shown and answers two clicks.
- **Limiting and exporting:** the app’s waits from selecting the whole recording, through the limiter and the export windows, until the new WAV file is completely written.
- **Mixing:** the app’s waits from the first click on the File menu until the new file is completely written. Importing and lining up the tracks isn’t counted.

Time spent typing or moving the pointer isn’t counted.

| Job                                                | Adobe Audition | Audacity     | SoundCraft    |
| -------------------------------------------------- | -------------- | ------------ | ------------- |
| Open a 30-minute recording                         | 2.46 seconds   | 3.20 seconds | 2.75 seconds  |
| Limit a 30-minute recording to −6 dB and export it | 6.93 seconds   | 6.95 seconds | 49.26 seconds |
| Mix 12 two-minute tracks into one WAV file         | 3.15 seconds   | 2.84 seconds | 4.69 seconds  |

These are the middle times of five rounds, as we measured them. [All 45 counted times in milliseconds](runs.csv)

SoundCraft gets 0.11 seconds added to the limit job and the mix before grading. Its progress sign finishes slightly before the save window appears, and our timer watches that sign. We decided this before the first practice. That makes its times 49.37 and 4.80 seconds for the grade.

For each job, we divide an app’s time by the fastest time plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

| App            | Score   | Without any one round | 5% faster or slower on any Mac |
| -------------- | ------- | --------------------- | ------------------------------ |
| Adobe Audition | 97.7, A | 97.7 to 97.9          | 92.1 to 100.0 (A)              |
| Audacity       | 92.8, A | 92.8 to 92.9          | 87.2 to 95.9 (B to A)          |
| SoundCraft     | 43.3, D | 43.3 to 43.4          | 39.2 to 47.4 (D)               |

The letters stay the same when leaving out any one round. Under a 5% speed difference between machines, Audacity’s score moves between B and A while Audition stays A and SoundCraft stays D.

## A December 31 check that we have not used for grades

All three apps ran five rounds on one Mac, with the scoring rules written beforehand, and met them. It put Adobe Audition at 100.0 (A), Audacity at 89.0 (B) and SoundCraft at 33.9 (D). Median open, limit and mix times were 2.90, 5.79 and 1.66 seconds for Audition, 3.71, 6.74 and 1.76 for Audacity, and 3.76, 49.54 and 4.30 for SoundCraft.

Audacity’s lower score comes from the limit job: Audition was faster there than in the published run (5.79 against 6.93 seconds), while Audacity was not slower (6.74 against 6.95).

An unrelated text recognition job overlapped all five rounds and averaged about one processor core. Its effect on any job is unknown. It was not part of the scoring rules, and we withheld the check from grading later because of it. The published grades and times above are unchanged.

## Second figure (macOS Open and Save window exceptions)

The main figure uses the timer’s own end for all three apps. As a second check, we excluded proven late macOS Open and Save window repaints (Favorites sidebar redraw, fading scroll bar, or a 1-pixel horizontal divider shift) where the matched dialog window was newly opened for that step:

- **Adobe Audition:** 97.7, A (one counted step shifted, round 1 limiting, −2.03 seconds; the median of five rounds stayed 6.93 seconds).
- **Audacity:** 94.1, A (all five opening rounds shifted by 0.10 to 0.13 seconds, lowering the opening median from 3.20 to 3.07 seconds; 5% machine range 88.4 to 97.2, B to A). The exception couldn't be checked for Audacity's limit and mix steps; the timer's end is used.
- **SoundCraft:** 43.3, D (timer's end used).

Neither any letter nor the fastest app on any job changes between the main figure and the second figure.

## Details

- Audition and Audacity are within 0.03 seconds on limiting (6.93 against 6.95 seconds), so we don’t name a faster app there.
- In Audition, our script answered the quick on-screen prompts during the rounds and rehearsal without opening pictures. Afterwards, we compared every round’s pictures against practice by pixel count and had an independent reader check the finished job pictures and save steps from all five rounds, with zero failures.
- Audition took 5.38 seconds to open and 6.51 seconds to mix in round 5, and 8.96 seconds to limit in round 1. The middle time of five rounds counts, and leaving out any one round keeps all three letters unchanged.
- The limiter was set to −6 dB beforehand in all three apps (Audition’s Hard Limiter at −6.0 dB, 0.0 dB boost, 7 ms look-ahead, 100 ms release, Peak, Link on). SoundCraft imported the recording into an empty session; Audition and Audacity opened it directly.
- SoundCraft’s D comes mostly from the limit job. Without that job it would get 75.5, a B.
- Our own checks took 0.1% to 0.3% of the measured time across all three apps (0.16% to 0.23% in Audition; limit 5%).
- One Audacity round was thrown out before the counted ones: our own check of the output folder stopped it before the input. No Audition or SoundCraft rounds were thrown out, and none of the three apps crashed in a counted round.
- One SoundCraft export failed in an untimed rehearsal on December 24. Exporting the 30-minute recording stopped with “audio I/O failed: out of memory”, in a browser session we had already used for other rehearsals. We don’t know the cause. In a new session the same export worked, and it worked in all five counted rounds.

## Credits

- “Frost Waltz” and “Reawakening” by Kevin MacLeod ([incompetech.com](https://incompetech.com)), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We cut, looped and filtered them and made them quieter.
- The [LibriVox reading of “Farthest North” by Charles Lanman](https://archive.org/details/farthestnorth_2506_librivox). We joined the first parts, made them louder and cut them to 30 minutes.
