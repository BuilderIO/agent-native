# Open Slide and DeckCraft speed test on one Mac

December 24, 2026. We timed three jobs in one deck of 93 slides in Open Slide 2.6.0 (the version installed from a terminal) and DeckCraft 0.20.0 (web edition), both from a small server on the same Mac mini with M4, 10 cores and 16 GB, running macOS 26.6.2 and Chrome 159. The apps took turns on the same Mac.

Pitch was timed in the same session, but its picture job could not be timed reliably, so Pitch has no speed grade and none of its times are in this record. The two apps below were compared with each other, not with Pitch.

Counted rounds: 3 for opening and replacing pictures, and 5 for the PDF export. [All counted times in milliseconds](runs.csv)

Median times:

| Job                                     | Open Slide   | DeckCraft    |
| --------------------------------------- | ------------ | ------------ |
| Open a 93-slide deck to the first slide | 0.91 seconds | 1.13 seconds |
| Replace 8 pictures in a 93-slide deck   | 1.10 seconds | 3.48 seconds |
| Export 93 pages as a PDF                | 7.8 seconds  | 42.0 seconds |

The deck is NASA's public 31-slide presentation about the Roman Space Telescope, plus two more sets of those slides with mirrored or cropped pictures. We tripled NASA's 31-slide deck to make a heavier test than a short everyday presentation. The PowerPoint file, roman-093.pptx, is 50,734,892 bytes.

Opening ends with the last visible change on slide 1 or in the previews you can see beside it. We did not wait for all 93 previews. In Open Slide, it starts with the click on the deck. In DeckCraft, it starts when the file is chosen with File > Open > Browse. DeckCraft opened the deck from an editor that was already running, which may help it. Open Slide started from its deck list, freshly loaded.

Open Slide cannot open PowerPoint files, so it got the same slides, pictures and text rebuilt in its own format. DeckCraft opened the PowerPoint file.

For the pictures, we replaced one on each of slides 1, 3, 10, 11, 15, 19, 23 and 27. The new ones were enlarged NASA pictures with grain added, up to 4.6 MB each. We add up eight waits, each from choosing the file until the slide stops changing. Open Slide also has a Save button, so its saving time is included, until it says "Saved". DeckCraft exports the edited deck without a save. Moving between slides, opening menus and the 3 seconds we wait to be sure a slide has stopped changing are not in the times.

For the PDF, we used the edited deck and timed from the last export click until the finished 93-page file was in the Downloads folder. The second we take to check that the file has stopped growing is not in the time.

The two PDFs differ a lot in size, about 73 MB from Open Slide and 414 MB from DeckCraft. Open Slide uses Chrome's own printing. Our test browser saved the file without showing the print window, where you would also click Save.

During the test, macOS looked for updates for up to two minutes while Pitch had its turn. It did not download or install anything.

A separate reader checked the recorded pictures without seeing any times. In two of nine sequences, both from Pitch, the slide looked finished more than 50 ms before our timer stopped. That is a fault in our measuring, not in Pitch. We first planned to give no grade at all if one of the three apps failed a check. Our timer got two of Pitch's steps wrong, so Pitch has no grade. We then decided to compare the other two, before we looked at any times.

We checked that the app was in front before our actions, but didn’t record the screen throughout, so a brief interruption could have gone unnoticed.
