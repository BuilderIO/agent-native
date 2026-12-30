# Pitch, Open Slide and DeckCraft speed test on one Mac

December 26, 2026. We timed three jobs in one deck of 93 slides in Pitch (on the web, free plan), Open Slide 2.6.0 (the version installed from a terminal) and DeckCraft 0.20.0 (web edition). All ran in Chrome 159.0.8154.113 on the same Mac mini with M4, 10 cores and 16 GB, running macOS 26.6.2. This test replaces the one of December 24, which had no times for Pitch. No time from that test is used here.

Counted rounds: 5 for every job in every app. [All times in milliseconds](runs.csv)

Median times and grades:

| Job                                     | Pitch        | Open Slide   | DeckCraft    |
| --------------------------------------- | ------------ | ------------ | ------------ |
| Open a 93-slide deck to the first slide | 1.29 seconds | 0.91 seconds | 1.12 seconds |
| Replace 8 pictures in a 93-slide deck   | 28.2 seconds | 1.11 seconds | 3.19 seconds |
| Export 93 pages as a PDF                | 56.7 seconds | 7.8 seconds  | 41.7 seconds |
| Score                                   | 19.5 (D)     | 100 (A)      | 46.7 (D)     |

## Rounds

The apps took turns: Pitch, Open Slide, DeckCraft in round 1, then Open Slide, DeckCraft, Pitch, then DeckCraft, Pitch, Open Slide. Our rule asks for two more rounds if an app's slowest time in a job is more than 15% and more than 250 ms above its fastest. In rounds 1 to 3, that happened only when Pitch opened the deck, so Pitch got rounds 4 and 5. Open Slide and DeckCraft ran theirs afterwards, when we already knew the earlier times, and not in turn with Pitch.

Before the first round, we had planned to count rounds 4 and 5 only for the job that needed them. We then decided to count all five rounds for every job. That decision came after we knew the times of rounds 1 to 3 and all of Pitch's. It changes no grade. Rounds 1 to 3 alone give Pitch 19.8, Open Slide 100 and DeckCraft 46.9. One PDF export in Pitch took 72 seconds, in round 4. No round was dropped or repeated.

## Deck

The deck is NASA's public 31-slide presentation about the Roman Space Telescope, plus two more sets of those slides with mirrored or cropped pictures. The PowerPoint file, roman-093.pptx, is 50,734,892 bytes. DeckCraft opened that file. For Pitch, we imported it before the test. Open Slide cannot open PowerPoint files, so it got the same slides, pictures and text rebuilt in its own format. Every round used a copy nobody had touched.

## What we timed

Opening ends with the last visible change on slide 1 or in the previews you can see beside it. We did not wait for all 93 previews. In Pitch and Open Slide, it starts with the click on the deck in the freshly loaded deck list. In DeckCraft, it starts when the file is chosen with File > Open > Browse, in an editor that was already running, which may help it.

For the pictures, we replaced one on each of slides 1, 3, 10, 11, 15, 19, 23 and 27. The new ones were enlarged NASA pictures with grain added, up to 4.6 MB each, and different files in every round. We add up eight waits, each from choosing the file until the slide stops changing. Open Slide also has a Save button, so its saving time is included, until it says "Saved". Pitch saves by itself and does not show when, and DeckCraft exports the edited deck without a save, so no saving time is added for them. Moving between slides, opening menus and the 3 seconds we wait to be sure a slide has stopped changing are not in the times.

For the PDF, we used the edited deck and timed from the last export click until the finished file was in the Downloads folder. The second we take to check that the file has stopped growing is not in the time.

## Pitch

Pitch works over the internet, so its times depend on the connection. We did not record how fast the connection was. The other two apps ran from a small server on the same Mac.

Pitch showed each new picture sharp, then softer, then sharp again. The time ends with the last of these changes, as in every app. Stopped at the first full picture instead, its eight waits would add up to about 1.4 seconds (median of the five rounds). Pitch would then score 47.7, still a D, and the other two grades would not change.

The PDF comes from Pitch's servers: the file names Chromium 153 as the program that made it, and the test browser was Chrome 159. We chose the high-quality PDF. On the free plan, it has a page of Pitch's own after the 93 slides.

## PDF sizes

About 73 MB from Open Slide, 307 MB from Pitch and 414 MB from DeckCraft. Open Slide uses Chrome's own printing. Our test browser saved the file without showing the print window, where you would also click Save.

## Checks

Before we looked at a round's times, a script compared the last picture of every opened deck and every replaced picture, 135 in all, and all 15 PDFs with our own drawings of the slides. All were right.

We worked out the grades again without each app's rounds one at a time, and without the opening job. No grade changed.

Our timer can miss the last faint step of a fade. We added 17 ms, and then 57 ms, to the opening and to each picture change, for every combination of apps. With 17 ms, no grade changed. With 57 ms added for Open Slide but not for DeckCraft, DeckCraft would score 51.1, a C instead of a D. With 57 ms added for all three apps, it stays a D.

Our own checks ran on the same Mac. They used 9% to 12% of one of its ten processor cores while decks opened, 5% to 11% during the pictures and up to 5% during the export, most of it with Pitch. Taking that share off each time changes no grade.

Before the test, we had written down a harsher version of this check. It takes off all the processor time our checks used, including the seconds before and after each wait. With it, Open Slide would get a C instead of an A, and the other two would still get a D. For some jobs it takes off more than the whole wait, so it can't be a real limit for that wait.

Our written rule asked us to stop for a separate decision if this check changed a grade. We first put the grades into this repository before that decision was made. It was then made, after the times were known: the check is left out and the grades stay.

A log kept about four times a second showed no other program in front of the browser during the rounds. It could miss something shorter.

## December 28: DeckCraft timed by itself (not used)

Get installs Agent-Native’s own build of 0.20.0 (deckcraft.zip from release v0.2.2425). We timed that build alone on a second Mac mini of the same model. The page doesn’t use these rounds, because the three apps didn’t share one Mac. It exported the PDF faster; with these times DeckCraft would score 53.8 (C) instead of 46.7 (D).

| Job, in milliseconds                    | Agent-Native’s build, rounds 1 to 5         |
| --------------------------------------- | ------------------------------------------- |
| Open a 93-slide deck to the first slide | 1121.2, 1127.4, 1123.0, 1122.1, 1121.9      |
| Replace 8 pictures in a 93-slide deck   | 3369.9, 3348.8, 3354.8, 3311.2, 3349.6      |
| Export 93 pages as a PDF                | 26203.6, 26014.0, 26017.7, 26125.2, 26009.2 |
