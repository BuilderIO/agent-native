# Ableton Live, Helio and openDAW on a Mac

Five rounds per job · Mac · December 28, 2026

On December 28, 2026 we timed Ableton Live 12.4.17 Suite (trial), Helio 3.18 and the openDAW Studio website (release fd15acfc, in Chrome 159.0.8154.113) on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. We built Helio for this Mac from the maker’s 3.18 source code. All three used the same MIDI file of 24,000 notes, 125 seconds long. Each app did each job five times, the app order changed between rounds, and the middle time counts. Each app gets a tenth of a second per job without a deduction, and a job only counts if at least one app needed a second or more. Importing means opening the file and then the note editor, added together. Live also needed one click to accept the file’s tempo. Moving means selecting every note and raising it one semitone, added together. Exporting ran until the stereo WAV file was written. Choosing files wasn’t timed. Live played the notes with its default instrument, and openDAW and Helio with a simple tone.

A step ends at the last change on screen before two still seconds; an export ends when the file is written. Live moved all 24,000 notes exactly. openDAW changed the length of 528, and we checked Helio’s notes by start and pitch. One Live export took about 2.2 seconds against about 1.5 in the others; we kept all five. In a separate test on December 27, showing 16 imported audio tracks took Live about a fifth of a second and openDAW about five and a half seconds. It doesn’t count toward these grades. Recording and mixing weren’t timed.

| App          | Task                                                    | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 |
| ------------ | ------------------------------------------------------- | ------: | ------: | ------: | ------: | ------: |
| Ableton Live | Import a 24,000-note MIDI file into the piano roll      |   745.1 |   717.1 |   705.8 |   741.6 |   678.7 |
| Ableton Live | Select all 24,000 notes and transpose up one semitone   |   294.1 |   302.4 |   282.6 |   326.2 |   292.1 |
| Ableton Live | Export the 125-second song as 16-bit, 48 kHz stereo WAV |  1423.3 |  1516.9 |  1484.3 |  2204.2 |  1524.6 |
| openDAW      | Import a 24,000-note MIDI file into the piano roll      |  2286.9 |  2454.9 |  2312.7 |  2336.5 |  2346.9 |
| openDAW      | Select all 24,000 notes and transpose up one semitone   |  6406.9 |  6305.7 |  7332.3 |  6914.6 |  7187.2 |
| openDAW      | Export the 125-second song as 16-bit, 48 kHz stereo WAV | 16274.5 | 16603.5 | 16345.6 | 17427.8 | 16439.3 |
| Helio        | Import a 24,000-note MIDI file into the piano roll      |   458.1 |   448.9 |   430.6 |   459.6 |   441.3 |
| Helio        | Select all 24,000 notes and transpose up one semitone   |   498.3 |   532.2 |   508.7 |   522.3 |   478.0 |
| Helio        | Export the 125-second song as 16-bit, 48 kHz stereo WAV |   610.7 |   609.5 |   606.0 |   609.9 |   613.9 |

Times are in milliseconds. Practice is left out. Scores: Helio A (91.8), Ableton Live C (71.0), openDAW D (8.3). All 15 WAV files were 16-bit, 48 kHz stereo (Live 125.000 s, openDAW 125.306 s, Helio 124.981 s). The Mac's output was set to 48 kHz for the test. Rounds 4 and 5 were added because openDAW's first three move times spread 16%. A step ends at the last screen change of 89 pixels or more at 1280 x 720.

## Earlier test, Dec 27, 2026 (no longer graded)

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
