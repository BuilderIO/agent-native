# Editing a 1,920-bar score on a Mac

December 27, 2026

MuseScore Studio opened the score in 1.94 seconds against 10.01 for Sibelius First. Sibelius First transposed it in 2.52 seconds against 25.92 for MuseScore Studio. In this test Sibelius First earned a C and MuseScore Studio a D.

We tested the free Sibelius First 26.11 and MuseScore Studio 4.7.8 on one M4 Mac, alternating which went first. We timed each job to the last visible change and checked the finished score. Our four-staff MusicXML score had 1,920 bars and 61,440 notes, far longer than most scores. Gaps will usually be smaller on shorter pieces. We didn’t time the full edition of Sibelius. In practice MuseScore pasted the notes in 2.2 seconds. Sibelius First was still working after 5.5 minutes when we stopped it. We replaced paste with adding staccato to every note. Neither grade includes paste, which helps Sibelius First.

Milliseconds in round order

- Sibelius First — Open the MusicXML score · 9974.3, 10007, 10124.3
- Sibelius First — Transpose all 61,440 notes · 2526.9, 2518.5, 2513.6
- Sibelius First — Add staccato to every note · 1611.8, 1628.4, 1615.2
- MuseScore Studio — Open the MusicXML score · 1927.9, 1941.7, 1946.6
- MuseScore Studio — Transpose all 61,440 notes · 25844.3, 25922.7, 25971.1
- MuseScore Studio — Add staccato to every note · 2459, 2442.6, 2436.8
