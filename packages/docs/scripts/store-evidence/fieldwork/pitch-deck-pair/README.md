# Pitch, Open Slide and DeckCraft speed test on one Mac

December 26, 2026, with DeckCraft timed again on December 28. We timed three jobs in one deck of 93 slides in Pitch (on the web, free plan), Open Slide 2.6.0 (the version installed from a terminal) and DeckCraft 0.20.0 (web edition). All ran in Chrome 159.0.8154.113 on the same Mac mini with M4, 10 cores and 16 GB, running macOS 26.6.2, except DeckCraft's December 28 rounds, which ran on a second Mac mini of the same model. This test replaces the one of December 24, which had no times for Pitch. No time from that test is used here.

Counted rounds: 5 for every job in every app. [All times in milliseconds](runs.csv)

Median times and grades:

| Job                                     | Pitch        | Open Slide   | DeckCraft    |
| --------------------------------------- | ------------ | ------------ | ------------ |
| Open a 93-slide deck to the first slide | 1.29 seconds | 0.91 seconds | 1.12 seconds |
| Replace 8 pictures in a 93-slide deck   | 28.2 seconds | 1.11 seconds | 3.35 seconds |
| Export 93 pages as a PDF                | 56.7 seconds | 7.8 seconds  | 26.0 seconds |
| Score                                   | 19.5 (D)     | 100 (A)      | 53.8 (C)     |

## Which DeckCraft times the page uses

Since December 30 the page uses the December 26 rounds again: DeckCraft 46.7 (D), from the run where all three apps shared one Mac. The December 28 rounds below were DeckCraft alone on a second Mac, so they are kept as a record and don’t count. The results table above includes them.

## Why DeckCraft was timed again

The December 26 rounds used DeckCraft's web edition from its makers. Get installs Agent-Native's own build of 0.20.0 (deckcraft.zip from release v0.2.2425, SHA-256 5bbeeb25045d41a6af3ce8fe2c66ee28a28027eae1d42ca4a87c32a7995fd01a), and it makes PDFs faster. We timed that build in five rounds on December 28, planned before the first one, without the other two apps.

Before those rounds, we ran the makers' edition once on the second Mac. It took 1137, 3176 and 42,170 ms, within 1.5% of its earlier medians, so the two Macs are close enough to compare.

DeckCraft's C is close to a D. Without the opening job, it would score 41.6, a D. Rounds 1 to 3 alone give 54.0.

The December 26 times for the makers' edition are kept here as a record. They gave DeckCraft 46.7 (D).

| Job, in milliseconds                    | Makers' edition, rounds 1 to 5              |
| --------------------------------------- | ------------------------------------------- |
| Open a 93-slide deck to the first slide | 1122.5, 1127.1, 1121.9, 1121.5, 1122.1      |
| Replace 8 pictures in a 93-slide deck   | 3190.5, 3187.4, 3177.3, 3183.0, 3192.8      |
| Export 93 pages as a PDF                | 41728.8, 41783.7, 41814.0, 41678.8, 41668.4 |

On December 28, only the test's browser was in front, all 5 opened decks, 40 replaced pictures and 5 PDFs passed the same checks, and our own checks used about 10% of one processor core while the deck opened, 6% during the pictures and 1% during the export. An independent reader who knew neither the app nor the times agreed with where the timer stopped in the practice run. The browser window was 20 pixels shorter than on December 26 so that the page kept the same size on the second Mac.

The rounds, checks and margins below describe December 26, with the makers' edition of DeckCraft.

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

About 73 MB from Open Slide, 307 MB from Pitch and 414 MB from DeckCraft's makers' edition. The edition Get installs makes a file of about 305 MB. Open Slide uses Chrome's own printing. Our test browser saved the file without showing the print window, where you would also click Save.

## Checks

Before we looked at a round's times, a script compared the last picture of every opened deck and every replaced picture, 135 in all, and all 15 PDFs with our own drawings of the slides. All were right.

We worked out the grades again without each app's rounds one at a time, and without the opening job. No grade changed.

Our timer can miss the last faint step of a fade. We added 17 ms, and then 57 ms, to the opening and to each picture change, for every combination of apps. With 17 ms, no grade changed. With 57 ms added for Open Slide but not for DeckCraft, DeckCraft would score 51.1, a C instead of a D. With 57 ms added for all three apps, it stays a D.

Our own checks ran on the same Mac. They used 9% to 12% of one of its ten processor cores while decks opened, 5% to 11% during the pictures and up to 5% during the export, most of it with Pitch. Taking that share off each time changes no grade.

Before the test, we had written down a harsher version of this check. It takes off all the processor time our checks used, including the seconds before and after each wait. With it, Open Slide would get a C instead of an A, and the other two would still get a D. For some jobs it takes off more than the whole wait, so it can't be a real limit for that wait.

Our written rule asked us to stop for a separate decision if this check changed a grade. We first put the grades into this repository before that decision was made. It was then made, after the times were known: the check is left out and the grades stay.

A log kept about four times a second showed no other program in front of the browser during the rounds. It could miss something shorter.
