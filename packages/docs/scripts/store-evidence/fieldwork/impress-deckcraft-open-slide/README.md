# LibreOffice Impress, DeckCraft and Open Slide

December 30, 2026, on one Mac mini (M4, 16 GB of memory, macOS 26.6.2).

LibreOffice Impress 26.8.4.1, DeckCraft web 0.20.0 in the edition Get installs (deckcraft.zip from release v0.2.2425, SHA-256 5bbeeb25045d41a6af3ce8fe2c66ee28a28027eae1d42ca4a87c32a7995fd01a) and Open Slide 2.6.0 on its local development server. The last two ran in Chrome 159.0.8154.113. The apps took turns for three rounds with the 465-slide deck from the page's other tests.

Milliseconds in round order

| App                 | Open and jump to slide 465 | Save as a PDF       | Save a .pptx copy |
| ------------------- | -------------------------- | ------------------- | ----------------- |
| LibreOffice Impress | 3874, 3918, 3919           | 29763, 29846, 29791 | 687, 682, 680     |
| DeckCraft           | 2744, 2798, 2736           | 99277, 99481, 99451 | 411, 414, 425     |
| Open Slide          | 4562, 4557, 4578           | 7853, 7767, 7782    | 2259, 2245, 2244  |

Impress scores 52.5 (C), DeckCraft 43.0 (D) and Open Slide 52.3 (C), so Impress and Open Slide are about level. Leaving out any one round gives the same letters.

## How opening is made up

| App                 | Opening          | Jump to the last slide |
| ------------------- | ---------------- | ---------------------- |
| LibreOffice Impress | 3039, 3076, 3079 | 835, 842, 840          |
| DeckCraft           | 2095, 2113, 2092 | 649, 685, 644          |
| Open Slide          | 4086, 4100, 4076 | 476, 457, 502          |

Parts are rounded, so a sum can differ by 1 ms. Impress and DeckCraft open the file from the file window. Open Slide can't open PowerPoint files, so it starts with the click on a copy of the deck rebuilt in its own format. Its jump is the End key plus a click on slide 465's thumbnail.

## When timing starts and ends

- Keys count from key-down. Clicks count from button press, including the 31 to 35 ms the button was held. A one-second hold outside the counted rounds showed that Impress's Save button and Open Slide's .pptx button act on release. Taking the hold out of every timed click gives the same letters and order, so it stays in for every app.
- Each part of opening and jumping ends at the first screen frame where the slide, every visible thumbnail and the rest of the app window match their final state. The menu bar, the Dock, pointer and hover marks, scrollbar and highlight fades, the caret and notices that close by themselves don't count.
- Exports end at the last change in the file's size, checked every 2 ms. The size then had to stay the same for 6 seconds, which isn't in the time.
- Every visit started a new app process with its own profile. Each app had one uncounted visit first.

## What to know

- PowerPoint wasn't timed because this Mac had no license for it. The page's PowerPoint times come from a faster Mac, so these grades can't be compared with PowerPoint's.
- Every PDF had 465 pages and every PowerPoint copy 465 slides. PDF sizes were 38,253,105 bytes from Impress, 285,179,196 from DeckCraft and 54,508,293 from Open Slide.
- The largest spread was 3.4%, in DeckCraft's .pptx copy, so no rounds were added.
- At least 75% of the processor was idle before every job.
