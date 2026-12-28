# LibreOffice Impress, DeckCraft and Open Slide

December 28, 2026, on one Mac mini (M4, 16 GB of memory, macOS 26.6.2).

LibreOffice Impress 26.8.4.1, DeckCraft web 0.20.0 in the edition Get installs (deckcraft.zip from release v0.2.2425, SHA-256 5bbeeb25045d41a6af3ce8fe2c66ee28a28027eae1d42ca4a87c32a7995fd01a) and Open Slide 2.6.0 on its local development server. The last two ran in Chrome 159.0.8154.113. The apps took turns for three rounds with the 465-slide deck from the page's other tests.

Milliseconds in round order

| App                 | Open and jump to slide 465 | Save as a PDF          | Save a .pptx copy |
| ------------------- | -------------------------- | ---------------------- | ----------------- |
| LibreOffice Impress | 2569, 2603, 2596           | 29862, 30146, 30094    | 661, 678, 676     |
| DeckCraft           | 2791, 2743, 2747           | 100075, 100417, 100083 | 378, 417, 421     |
| Open Slide          | 4432, 4432, 4452           | 7730, 7770, 7801       | 2297, 2235, 2287  |

Impress scores 58.5 (C), DeckCraft 42.6 (D) and Open Slide 51.6 (C). Leaving out any one round gives the same letters.

## How opening is made up

| App                 | Opening          | Jump to the last slide |
| ------------------- | ---------------- | ---------------------- |
| LibreOffice Impress | 2391, 2430, 2411 | 178, 173, 185          |
| DeckCraft           | 2128, 2090, 2110 | 663, 653, 636          |
| Open Slide          | 4071, 4066, 4089 | 361, 367, 364          |

Parts are rounded, so a sum can differ by 1 ms. Impress and DeckCraft start when the file is confirmed in the file window. Open Slide can't open PowerPoint files, so it starts with the click on a copy of the deck rebuilt in its own format. Its jump is the End key plus a click on slide 465's thumbnail.

## What to know

- PowerPoint wasn't timed because this Mac had no license for it. The page's PowerPoint times come from a faster Mac, so these grades can't be compared with PowerPoint's.
- Exports end at the last change in the file's size, checked every 2 ms. The size then had to stay the same for 6 seconds, which isn't in the time.
- Every PDF had 465 pages and every PowerPoint copy 465 slides. PDF sizes were 38,253,105 bytes from Impress, 285,179,196 from DeckCraft and 54,508,293 from Open Slide.
- The largest spread was 10.2%, in DeckCraft's .pptx copy, so no rounds were added.
- At least 92% of the processor was idle before every job.
- Two earlier Impress attempts aren't counted. A script fault stopped one, and a first-run welcome window was left open in the other. They took 2665 and 2617 ms to open and jump.
