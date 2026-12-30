# Google Slides and DeckCraft

Google Slides: December 27, 2026. DeckCraft: December 28, 2026.

We opened fresh copies of the same 465-slide PowerPoint presentation in Chrome 159.0.8154.113. Google Slides ran online and DeckCraft web 0.20.0 ran from a copy on the Mac. The apps ran on two Mac minis of the same model (M4, 16 GB of memory), with the same deck, the same steps and the same timing code for DeckCraft.

Milliseconds in round order

| App           | Task                       | Times                                                |
| ------------- | -------------------------- | ---------------------------------------------------- |
| Google Slides | Open and jump to slide 465 | 2056.697, 2725, 2352                                 |
| Google Slides | Download a PDF             | 22395.119, 19014.267, 17897.731, 19320.28, 21398.197 |
| Google Slides | Download a PowerPoint file | 5143.06, 5707.388, 6420.918, 9140.878, 6111.533      |
| DeckCraft     | Open and jump to slide 465 | 2506, 2550, 2467                                     |
| DeckCraft     | Download a PDF             | 100263, 100441, 100577, 100031, 100596               |
| DeckCraft     | Download a PowerPoint file | 178, 194, 180, 199, 177                              |

DeckCraft scores 57.4 (C) and Google Slides 35.8 (D). On December 30, 2026, we corrected Google Slides’ second and third opening times, and a second reader confirmed all three.

## Why DeckCraft was timed again

Both apps first ran on December 27, taking turns and starting with Google. That test used DeckCraft's web edition from its makers. Get installs Agent-Native's own build of 0.20.0 (deckcraft.zip from release v0.2.2425, SHA-256 5bbeeb25045d41a6af3ce8fe2c66ee28a28027eae1d42ca4a87c32a7995fd01a), and it makes PDFs in about half the time. The page now uses that build's times.

The December 27 times for the makers' edition are kept here as a record. They give DeckCraft 46.2 (D).

| Task                       | Makers' edition, December 27                               |
| -------------------------- | ---------------------------------------------------------- |
| Open and jump to slide 465 | 2429.437, 2441.247, 2426.728                               |
| Download a PDF             | 195480.171, 196412.441, 196967.862, 196690.034, 197904.056 |
| Download a PowerPoint file | 181.431, 154.433, 159.035, 181.798, 182.023                |

Before the new rounds, we ran the makers' edition once on the second Mac. It took 2431, 195903 and 163 ms, so the two Macs are close enough to compare.

## What to know

- We stopped the clock when the last slide and its logo appeared with its thumbnail selected. For exports we timed through the completed download.
- Every counted export had 465 pages or slides.
- Google converted the file before timing and lost 310 slide numbers. DeckCraft substituted fonts.
- We retried a placeholder PDF from Google in round one.
- We ran three rounds and added two for both exports. On December 27 they were needed because times varied by more than 15%. On December 28 we added them so both apps have the same number. The first three times were already known, and all five count.
- The range divided by the median was 65.4% for Google's PowerPoint file, 23.3% for its PDF, 28.4% for its opening, 12.2% for DeckCraft's PowerPoint file and 0.6% for its PDF. Google's PowerPoint download includes the network wait.
- Other programs used 3% to 6% of the processor during DeckCraft's December 28 rounds.
- We compared six picture-heavy pages from both DeckCraft PDFs at 200% zoom and more. The pictures looked the same. Get's file is smaller (285 MB against 394 MB) because it stores 42 pictures as JPEG, where the makers' edition stores every photo without loss.
- The text differs. Get's build uses a bolder font, and some labels wrap differently. On slide 18, one label takes three lines instead of two. The text can be selected in both files.
