# Selecting audio and moving the cursor

December 21, 2026 · M4 Max · Audition 2027 (27.0.1.2) and SoundCraft 0.21.0 for Mac. We kept six pairs for Select All and five for End. We alternated which app went first after warmup and timed input through the second matching screen capture.

Use an identical 30-second, 48 kHz stereo 16-bit PCM WAV with 1,440,000 sample frames. Open in Audition Waveform and import into a blank single-track SoundCraft session, which showed 48 kHz and 24-bit. Use 1,600 × 1,028 point windows at the default waveform scale. Click the waveform and press Home to start with all three fields at zero. Press Command-A or End separately. Verify start, end and length together in a 203 × 41 point area. Expected seconds are 0, 30, 30 and 30, 30, 0 respectively. End round 4 fell below the CPU threshold. We kept both Audition observations over 200 ms. We did not time playback, recording or export.

These results apply only to the signed Mac releases. Both apps used the same input (SHA-256 `6c38465c7d7fe48381c431405d7f193ee0f722d2a82207d7d70cc8a452ba357d`). Each action had one excluded warmup pair and six alternating measured pairs. We dropped both results if memory pressure left normal, paging or swap counters changed, or CPU idle averaged below 50%. Each app had its own reference images. We required a matching start, two consecutive matching target captures and a further match at least 280 ms later. Times include input, drawing and capture. These narrow checks carry no speed grade.

## Accepted observations in milliseconds

| Mac app        | Task                           | Paired rounds in order                          |
| -------------- | ------------------------------ | ----------------------------------------------- |
| Adobe Audition | Select all 30 seconds          | 45.758, 47.202, 60.476, 55.311, 233.388, 58.846 |
| Adobe Audition | Place the cursor at 30 seconds | 69.790, 45.431, 56.755, 210.017, 48.699         |
| SoundCraft     | Select all 30 seconds          | 61.348, 62.208, 45.493, 38.860, 71.711, 39.083  |
| SoundCraft     | Place the cursor at 30 seconds | 49.519, 56.532, 39.924, 35.765, 37.043          |

The median gap for selecting the whole file was under 4 ms. SoundCraft showed the end position sooner in four of five pairs. These times cover the selection readouts only.
