# Editing a 1,920-bar score on a Mac

December 27, 2026

MuseScore Studio was quick to open the long score and paste all its notes, but slow to transpose it and add staccato. Sibelius First was quick to transpose and add staccato, but slow to open the score and paste.

We tested the free Sibelius First 26.11 and MuseScore Studio 4.7.8 on one M4 Mac. We timed each job to the last visible change and checked the result on screen. Our four-staff MusicXML score had 1,920 bars and 61,440 notes, far longer than most scores. Gaps will usually be smaller on shorter pieces. We didn’t time the full edition of Sibelius. To time pasting, we transposed the score and then pasted the original notes back over it. In MuseScore the paste started at the second note. Which app went first alternated for the other jobs. It didn’t strictly alternate for pasting, because we had to repeat some Sibelius First tries after our test setup failed.

## Pasting

The paste rounds ran later on December 27 on the same Mac (M4, 16 GB, macOS 26.6.2) with Sibelius First 26.11.0 and MuseScore Studio 4.7.8. We selected all, copied, transposed the score to E major and timed Command-V of the C major original over it, until the last visible change. In MuseScore we had clicked the first note of bar 1, so the pasted notes start at the second.

Order: MuseScore 1, Sibelius First 1, MuseScore 2, MuseScore 3, Sibelius First 2, Sibelius First 3. The rounds didn’t strictly alternate because Sibelius First attempts were retried. None of the retried attempts counts: our script gave up after 60 seconds without a visible change, we stopped one during setup to fix the script, a leftover autosave window stopped two, and one found Sibelius already running.

**Unexplained earlier trial.** Before these rounds, a paste in Sibelius First was still running after more than 5.5 minutes. It was not a recorded round: it left one written note and no keystrokes, log or screen frames. Frames taken around that time show the score not transposed and 1,921 bars. We can’t say it was the same job or explain the difference, so it doesn’t count.

For the MuseScore transpose, the three rounds are within 0.5% of each other and the three saved end pictures are identical. They show E major with everything selected, but only the first 24 or so bars.

Milliseconds in round order

- Sibelius First — Open the MusicXML score · 9974.3, 10007, 10124.3
- Sibelius First — Paste all the notes · 109337.2, 110285.8, 110360.9
- Sibelius First — Transpose all 61,440 notes · 2526.9, 2518.5, 2513.6
- Sibelius First — Add staccato to every note · 1611.8, 1628.4, 1615.2
- MuseScore Studio — Open the MusicXML score · 1927.9, 1941.7, 1946.6
- MuseScore Studio — Paste all the notes · 2143.3, 2158.2, 2160.5
- MuseScore Studio — Transpose all 61,440 notes · 25844.3, 25922.7, 25971.1
- MuseScore Studio — Add staccato to every note · 2459, 2442.6, 2436.8
