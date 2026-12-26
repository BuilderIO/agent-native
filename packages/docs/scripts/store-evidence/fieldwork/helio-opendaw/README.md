# Helio and openDAW speed test

- **Date:** December 26, 2026
- **Machine:** Ubuntu 24.04.4 LTS (x86_64), 8 vCPU (AMD EPYC), 32 GB RAM, no discrete graphics card, local Xvfb 1440x900x24 display; dummy 48 kHz JACK server (`jackd --no-realtime -d dummy -r 48000 -p 1024`) for Helio WAV export.
- **Apps timed (one open at a time, fresh profile per run):**
  - **Helio 3.18:** native Linux Release64 build from official GitHub tag `3.18` (commit `3fd7a39bd60282003ffaed900eb648ac3fcdb710`, default desktop software renderer `useOpenGLRenderer = false`).
  - **openDAW Studio:** live production web app at `https://opendaw.studio/` (release uuid `fd15acfc-48b9-4f13-b96c-326309ab7083`, date `1798199018176`) in windowed Chrome for Testing `159.0.8154.112` with native GTK file dialogs. openDAW’s timeline, piano roll, MIDI editing and offline WAV mixdown use 2D canvas and CPU audio rather than WebGL2 (its WebGL2 contexts are only used by its optional Shadertoy device/video renderer).
  - **Ableton Live:** not timed because we don’t have a signed-in copy.
- **Shared test files (self-made CC0):**
  - MIDI score: `dense-24k.mid` (SHA-256 `15b63b91b820e45246c64a8c96cf7884f297f2a15ef2dbf96fa199d23e1003dc`), Format 0 single-track MIDI, 24,000 notes (2,000 twelve-note chords, step 60 ticks, duration 40 ticks at 480 TPQ, exact integers at both Helio 960 TPQ and openDAW 96 TPQ), 120 BPM, 125.00 s, pitches MIDI 42 to 87 (F#2 to D#6), velocity 96.
  - SoundFont: `bench-sine.sf2` (SHA-256 `394c429ab52a1d992edcf36e6ca17c121359d4ab633b6e84f7e0ad70686a87ab`), 3,006-byte SoundFont 2.01 containing one looped 48 kHz 440.000 Hz sine wave (1,200 samples), key range 0 to 127, release ~62 ms, preset `BenchSine` (bank 0, preset 0), loaded into each app’s built-in SoundFont player before timing started.

## Jobs and clock rules (fixed before Round 1)

All screen jobs were timed by the same 60 Hz X11 frame-stability watcher (`XGetImage`) with a 2,000 ms stillness threshold and an automatic 1,000 ms post-timer stillness check (any pixel change after the timer stopped voided the round; 0 px on all 6 counted runs).

1. **Import a 24,000-note MIDI file into the piano roll:**
   - Helio: clicking Open in the file chooser until the piano roll stops changing for 2,000 ms.
   - openDAW: sum of two waits: pressing Return in the native Open dialog until import finishes and the timeline settles for 2,000 ms, plus double-clicking the imported MIDI region header until the Note Editor piano roll renders and settles for 2,000 ms (Editor tab activated during untimed setup).
2. **Select all 24,000 notes and transpose up one semitone (F#2..D#6 to G2..E6):**
   - Both apps: sum of two waits with the piano roll focused: `Ctrl+A` until selection paints and settles for 2,000 ms, plus `Up` arrow until the transposed notes paint and settle for 2,000 ms.
3. **Export the 125-second song as 16-bit, 48 kHz stereo WAV:**
   - File-dialog navigation is not timed in either app.
   - Helio: clicking Render (after untimed track assignment to SoundFont Player and path selection) until the WAV file size and mtime stop changing for 2,000 ms.
   - openDAW: sum of two waits after untimed selection of Mixdown 16 Bit: clicking Export until offline mixdown completes and the Save button appears and settles for 2,000 ms, plus (after untimed Save dialog path entry) pressing Return until the WAV file size and mtime stop changing for 2,000 ms.

## Rounds, verification, and scores

Three alternating rounds ran on December 26, 2026 (`Round 1: Helio -> openDAW`, `Round 2: openDAW -> Helio`, `Round 3: Helio -> openDAW`), with zero voided runs. Every run passed automatic WAV checks (RIFF/WAVE 16-bit 48 kHz stereo PCM, ~125 s, transposed chord-4 Goertzel DFT ratio > 2.0: 10.91 in Helio, 3.54 in openDAW) and an uncounted post-export MIDI check (`24,000/24,000` notes shifted +1 semitone with intact onset and duration). A spectral check across all 1,999 dense chords confirmed 0 chords below -15 dBFS and all 12 simultaneous voices present in both apps; Helio’s higher loudness (-6.67 vs -9.04 dBFS RMS) reflects hotter default SoundFont gain (5.97% vs 0.35% peak samples clipped).

An independent AI reader (separate model family, no access to the kit or times) judged all 24 randomized end pictures and passed all 18 checkpoints (6 runs x 3 jobs), noting that openDAW’s piano roll shows part of the pitch range on screen and its pitch box does not confirm the transpose on its own (confirmed by the exported MIDI check). A second independent AI agent recalculated all medians, spreads, ratios, scores, letters and leave-one-out ranges from the raw round files.

| App            | Import median | Transpose median | WAV export median | Score | Letter | Leave-one-out  |
| -------------- | ------------: | ---------------: | ----------------: | ----: | ------ | -------------- |
| Helio 3.18     |      222.1 ms |         262.4 ms |          639.7 ms |   100 | A      | 100 to 100 (A) |
| openDAW Studio |     3666.1 ms |        8157.0 ms |        26822.8 ms |   4.8 | D      | 4.5 to 4.8 (D) |

Raw per-round times are in [`runs.csv`](./runs.csv).
