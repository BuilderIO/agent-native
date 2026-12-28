# Helio and openDAW on a Mac

Median of three rounds per job · Mac · December 27, 2026

On December 27, 2026, we timed Helio 3.18 and the openDAW Studio website (release fd15acfc, in Chrome 159.0.8154.113) on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. We built Helio for this Mac from the maker’s 3.18 source code. Both apps used the same MIDI file of 24,000 notes, 125 seconds long. Each app did each job three times, we alternated which went first, and the middle time counts. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. Importing ran until the notes were showing in the note editor. Moving selected every note and raised it one semitone. Exporting ran until the stereo WAV file was written. File windows weren’t timed.

This was a separate test from the one with Ableton Live. A screen timer waited for two still seconds after each step and didn’t count openDAW’s small animation after moving notes. Both apps moved all 24,000 notes to the right pitch and time. Note lengths weren’t exact: Helio shortened every note, and openDAW changed 528. One openDAW round was run again because our timer stopped early. This test covers three MIDI jobs on one made-up song; recording and mixing weren’t timed. Helio is our -O3 arm64 build of commit 3fd7a39, not the maker's download. Helio stored every note as 30 ticks where the file had 40; openDAW wrote 528 notes as 35. All six WAV files were 16-bit, 48 kHz stereo, about 125 seconds. A step ended at the last screen change of 200 pixels or more; counting every pixel, openDAW's move took 9.3 to 9.6 seconds. Scores: Helio 100 (A), openDAW 9.4 (D). The site shows openDAW's grade from the Ableton Live test.

This replaces the [Linux comparison](../helio-opendaw/README.md) on the site.

| App        | Task                                                    | Round 1 | Round 2 | Round 3 |
| ---------- | ------------------------------------------------------- | ------: | ------: | ------: |
| Helio 3.18 | Import a 24,000-note MIDI file into the piano roll      |   424.0 |   440.5 |   408.4 |
| Helio 3.18 | Select all 24,000 notes and transpose up one semitone   |   515.7 |   521.3 |   511.3 |
| Helio 3.18 | Export the 125-second song as 16-bit, 48 kHz stereo WAV |   608.2 |   603.7 |   603.5 |
| openDAW    | Import a 24,000-note MIDI file into the piano roll      |  2254.6 |  2418.4 |  2427.5 |
| openDAW    | Select all 24,000 notes and transpose up one semitone   |  6828.9 |  6779.2 |  6676.9 |
| openDAW    | Export the 125-second song as 16-bit, 48 kHz stereo WAV | 17079.1 | 16154.2 | 16475.5 |
