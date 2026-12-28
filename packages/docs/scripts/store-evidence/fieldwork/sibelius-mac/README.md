# Editing a 1,920-bar score on a Mac

December 27, 2026

MuseScore Studio was quick to open the long score and paste all its notes, but slow to transpose it and add staccato. Sibelius First was quick to transpose and add staccato, but slow to open the score and paste.

We tested the free Sibelius First 26.11 and MuseScore Studio 4.7.8 on one M4 Mac. We timed each job to the last visible change and checked the result on screen. Our four-staff MusicXML score had 1,920 bars and 61,440 notes, far longer than most scores. Gaps will usually be smaller on shorter pieces. We didn’t time the full edition of Sibelius. To time pasting, we transposed the score and then pasted the original 1,920 bars back over it. Which app went first alternated each round.

## Pasting

The paste rounds ran later on December 27. In both apps we transposed the whole score to E major, then pasted the C major original (bars 1–1,920, all four staves, copied before the transpose) over it, starting at beat 1 of bar 1. Timing ran from the paste key to the last visible change. After all six rounds the score had 1,920 bars, in C major through bar 1,920.

Order: MuseScore 1, Sibelius First 1, Sibelius First 2, MuseScore 2, MuseScore 3, Sibelius First 3. Three Sibelius First attempts don’t count: our script stopped waiting after 300 seconds in two, and we stopped one during setup because a click was landing on a note instead of the empty bar.

Earlier paste times from the same day were for a different amount of work, so they aren’t used.

For the MuseScore transpose, the three rounds are within 0.5% of each other and the three saved end pictures are identical. They show E major with everything selected, but only the first 24 or so bars.

Milliseconds in round order

- Sibelius First — Open the MusicXML score · 9974.3, 10007, 10124.3
- Sibelius First — Paste all the notes · 110596, 110168, 110315
- Sibelius First — Transpose all 61,440 notes · 2526.9, 2518.5, 2513.6
- Sibelius First — Add staccato to every note · 1611.8, 1628.4, 1615.2
- MuseScore Studio — Open the MusicXML score · 1927.9, 1941.7, 1946.6
- MuseScore Studio — Paste all the notes · 1934, 1945, 1940
- MuseScore Studio — Transpose all 61,440 notes · 25844.3, 25922.7, 25971.1
- MuseScore Studio — Add staccato to every note · 2459, 2442.6, 2436.8
