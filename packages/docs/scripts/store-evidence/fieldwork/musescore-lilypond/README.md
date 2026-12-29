# MuseScore Studio and LilyPond speed test · December 26, 2026

## Result

| App                      | Score | Letter | Leaving out one round |
| ------------------------ | ----- | ------ | --------------------- |
| MuseScore Studio 4.7.8   | 100.0 | A      | 100.0                 |
| LilyPond and Frescobaldi | 5.9   | D      | 5.8 to 5.9            |

All three jobs counted. The [raw times](runs.csv) are in milliseconds.

We didn’t time Sibelius. The other two apps on this page are graded against each other on the same jobs.

## Seconds per round

| Job                                        | App                      | Round 1 | Round 2 | Round 3 | Median |
| ------------------------------------------ | ------------------------ | ------- | ------- | ------- | ------ |
| Open a 240-measure MusicXML score          | MuseScore Studio         | 1.06    | 1.06    | 1.06    | 1.06   |
|                                            | LilyPond and Frescobaldi | 11.60   | 11.67   | 11.41   | 11.60  |
| Transpose the whole score up a major third | MuseScore Studio         | 0.34    | 0.33    | 0.34    | 0.34   |
|                                            | LilyPond and Frescobaldi | 13.46   | 13.47   | 13.81   | 13.47  |
| Export the transposed score as MIDI        | MuseScore Studio         | 0.28    | 0.28    | 0.28    | 0.28   |
|                                            | LilyPond and Frescobaldi | 6.09    | 6.25    | 6.10    | 6.10   |

## How the score works

For each job, an app gets full credit up to the fastest median plus a tenth of a second, because each job repeats one step (one opening, one transposition, one export), so one tenth. A slower app’s time is divided by that limit. The score is 100 divided by the geometric mean of the three results. A job only counts if at least one app needed a second or more. The middle time of three rounds counts.

## What each job is

The same 240-measure MusicXML score (7,680 notes, two parts) in both apps, on the same 8-core Linux machine. Each app was freshly started for every round, with no document open. Rounds alternated between the apps after untimed practice passes. We looked at the finished pages in every round before reading any times.

- **Open:** from the confirming input (Run in Frescobaldi’s MusicXML import, Return in MuseScore Studio’s open dialog) until the finished pages. Frescobaldi’s import converts the file with musicxml2ly and engraves it by itself.
- **Transpose:** from OK in the transpose dialog in both apps (the whole score, up a major third, C major to E major) until the new pages are finished. In Frescobaldi the score is rewritten as text and then needs one more click (Engrave) before the new pages appear; that click is inside the timed job. LilyPond works out every page again after a change, and that counts.
- **Export MIDI:** from the final click (publish in Frescobaldi, after saving the score beforehand; Save in MuseScore Studio’s export dialog) until the exported MIDI file stops changing. We checked that every file held the same 7,680 transposed notes.

The first two jobs end at the first frame of a screen recording (30 frames a second, the same recording settings in both apps) that shows the finished pages and then stays unchanged for two seconds. Those two seconds are not counted. In Frescobaldi the PDF file time was kept as a cross-check only.

## What to know about the comparison

Our score file had a mistake. It gave each note four times its proper length. MuseScore Studio still laid out 240 bars, but Frescobaldi laid out 960 and had more pages to make, so its times are too long. Even at half those times, it would still get a D. We’re repeating this test with a corrected file.

- The screen was recorded during the first two jobs in both apps, which made engraving in Frescobaldi about 6% slower (9.8 seconds against 9.0 to 9.3 without the recording, for the same engraving step). The times on the page are as measured. Without that effect, LilyPond and Frescobaldi would score 6.1, still a D. We can’t say how much the recording affected MuseScore Studio. One untimed pass without it took 1.53 seconds to open and 1.24 seconds to transpose, but we found the end there with a coarser method, so those two values can’t be compared directly with the counted times.
- The letters stay the same without any one round, and without the fixed 0.4 seconds of pauses inside Frescobaldi’s transposing job (5.9 either way, rounded).
- Round-to-round spread was at most 2.7% in every job and app, so no extra rounds were needed.
- We timed this again because our first script had measured its own fixed pauses between clicks, which made up most of the slower app’s times. The first set of rounds was thrown out and re-run this way.
- Versions: MuseScore Studio 4.7.8, LilyPond 2.24.3, Frescobaldi 3.3.0. The MusicXML file check elsewhere on the Sibelius page used LilyPond 2.26.0, a different version.
- Sibelius itself was not timed, as noted above.
