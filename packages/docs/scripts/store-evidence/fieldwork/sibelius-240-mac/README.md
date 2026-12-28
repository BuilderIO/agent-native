# Sibelius First, MuseScore Studio and LilyPond on a Mac · December 27, 2026

## Result

| App                       | Score | Letter |
| ------------------------- | ----- | ------ |
| MuseScore Studio 4.7.8    | 95.89 | A      |
| Sibelius First 26.11      | 86.64 | B      |
| LilyPond with Frescobaldi | 14.41 | D      |

All three jobs counted. The [raw times](runs.csv) are in milliseconds.

## Setup

One M4 Mac with 16 GB of memory and macOS 26.6.2. Sibelius First 26.11.0.13211, MuseScore Studio 4.7.8, Frescobaldi 4.0.8 with LilyPond 2.26.0. The same 240-bar, 7,680-note score in all three, with the note lengths that the [December 26 Linux test](../musescore-lilypond/README.md) had wrong now fixed. We didn’t time the full edition of Sibelius.

Five rounds each, and the middle time counts. Each app stayed running, hidden with no document open, between rounds. Order by round (F Frescobaldi, S Sibelius First, M MuseScore Studio): FSM, SMF, MFS, FSM, SMF.

All three opened the same MusicXML file. Frescobaldi converted it with musicxml2ly every round.

| Job                  | LilyPond with Frescobaldi                              | Sibelius First               | MuseScore Studio          |
| -------------------- | ------------------------------------------------------ | ---------------------------- | ------------------------- |
| Open: starts at      | Run in the import window                               | Return in the import options | Return in the open panel  |
| Transpose: starts at | Return in the dialog, then Cmd-M (Engrave) 0.2 s later | OK                           | OK                        |
| MIDI: starts at      | Cmd-M (engraving writes the MIDI)                      | Return in the save dialog    | Return in the save dialog |

Opening and transposing end at the last visible change in a screen recording (30 frames a second). MIDI ends when the file is last written. All 15 MIDI files matched the score on all 7,680 notes, pitch and start. In Sibelius First and MuseScore Studio the score is already on screen 0.1 seconds before the counted end of opening; the last change is a small later one.

## End point correction

The first reading counted any change of more than 12 pixels in a 640×360 copy of the recording. After Frescobaldi’s pages appeared, 19 to 34 scattered pixels of video noise changed 0.2 to 1.5 seconds later and were counted. The limit was raised to 40 pixels for all three apps, after the rounds. Limits of 40, 60, 100 and 200 give the same times, and no Sibelius First or MuseScore Studio time changes at any of them.

The first readings for Frescobaldi were 5.63, 5.53, 5.53, 5.90 and 5.00 seconds to open and 4.20, 3.20, 4.10, 3.43 and 4.07 to transpose. With those, its score would be 12.36, still a D. Rounds 4 and 5 were added because the transposing times spread by 24.6%, which turned out to be this noise. They still count.

## What to know about the comparison

- Leaving out any one round changes no letter. LilyPond with Frescobaldi ranges from 14.18 to 14.43.
- The MIDI times spread by 18% in Sibelius First and 23% in MuseScore Studio, which is under 0.02 seconds.
- Transposing in Frescobaldi needs one more step (Engrave), and that step is inside its time.
- Frescobaldi makes a MIDI file each time it engraves, so its MIDI job is one more engrave. Even with no time at all for that job it would score 31, a D.
- The score text needed a small edit to make Frescobaldi write MIDI. That was done outside the timed jobs.
