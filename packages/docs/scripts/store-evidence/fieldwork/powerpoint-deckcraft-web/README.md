# PowerPoint for Mac and DeckCraft’s web edition

December 30, 2026 · PowerPoint for Mac 16.118 and DeckCraft’s web edition 0.20.0 in Chrome 159.0.8154.113, running locally, on one Mac with an M4 Max (48 GB, macOS 27.2). Both used the same 465-slide presentation. These rounds replace the December 27 ones.

## How each job was timed

- Open and jump to slide 465: two timed steps added together, opening the file and then pressing End. Each step ends when the slide and every visible slide thumbnail are drawn. Both apps were not running before each opening, and DeckCraft had a new Chrome profile.
- Duplicate all 465 slides: Command-D in PowerPoint, a click on Duplicate Selected Slides in DeckCraft. It ends when the thumbnails and the slide count have changed. In all three rounds PowerPoint’s thumbnail and slide count were right, but the main view kept showing a different slide.
- Save as a PDF: from the final click to the finished file. Every PDF had 465 pages. PowerPoint’s is “Best for printing”, made on the Mac. Both apps had duplicated and undone the slides just before.
- Each job’s clock starts at the event the app acts on. Keys act when they go down. The timed buttons and menu items act on release (the Mac’s own buttons, and DeckCraft’s egui controls), so the time the button was held is left out. “From press” keeps it in.
- Scrollbar fades, the pointer and notices that go away by themselves don’t count. A button that fades in near the slide’s lower right corner after PowerPoint’s thumbnails isn’t counted either; counting it would put PowerPoint’s opening at 3523 ms, with the same letter.

## Times in milliseconds

Graded times, from the event the app acts on. Rounds are numbered as run.

| App                  | Job                        | Rounds  | Times                  | Median | From press, median |
| -------------------- | -------------------------- | ------- | ---------------------- | ------ | ------------------ |
| Microsoft PowerPoint | Open and jump to slide 465 | 1, 2, 3 | 3400, 3381, 3149       | 3381   | 3381               |
| Microsoft PowerPoint | Duplicate all 465 slides   | 2, 3, 5 | 1847, 1738, 1838       | 1838   | 1838               |
| Microsoft PowerPoint | Save as a PDF              | 2, 3, 5 | 3996, 3913, 3924       | 3924   | 3969               |
| DeckCraft            | Open and jump to slide 465 | 1, 2, 3 | 3068, 3161, 3056       | 3068   | 3109               |
| DeckCraft            | Duplicate all 465 slides   | 2, 3, 5 | 484, 551, 493          | 493    | 535                |
| DeckCraft            | Save as a PDF              | 2, 3, 5 | 212851, 215928, 219258 | 215928 | 215969             |

PowerPoint scores 67.11 (C) and DeckCraft 26.51 (D). Timing from press gives 68.96 and 26.61, with the same letters.

A second reader timed the opening and duplicating from the saved frames and got the same medians. PDF times end at a file write, which saved frames can’t show.

Opening the same deck a second time in the running app, which isn’t graded, took PowerPoint 2090 ms and DeckCraft 2595 ms.

## What we left out

- Rounds were repeated or dropped when other work on the Mac, a window covering the app or a full disk got in the way. No round was dropped for its time. The plan was cut to three rounds during the test.
- After the test, DeckCraft got a new PDF export. It was tried on December 28 on a different, slower Mac, where the same 465 slides took about 104 seconds. That time isn’t part of the grade.
