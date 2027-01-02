# Google Slides and DeckCraft

December 27, 2026

We opened fresh copies of the same 465-slide PowerPoint presentation in Chrome 159 on one Mac. Google Slides ran online and DeckCraft web 0.20.0 ran locally. Google converted the file before timing and lost 310 slide numbers. DeckCraft substituted fonts. Each open was one timed step. We opened the presentation, pressed End about two seconds later, while Google Slides was still loading, and stopped when slide 465 and its logo appeared with its thumbnail selected and, in Google Slides, the button beside the title had appeared. This times opening and jumping to the last slide together, not opening alone. For exports we timed through the completed download. We retried a placeholder PDF from Google in round one. All 20 completed exports had 465 pages or slides and matched the text each app had imported. We alternated which app went first, starting with Google. We ran three rounds and added two for both exports because times varied by more than 15%. Google’s PowerPoint download included the network wait and ranged from 5.1 to 9.1 seconds. The range divided by the median was 65.4% for that download, 23.3% for Google’s PDF and 15.2% for DeckCraft’s PowerPoint file.

Milliseconds in round order

| App           | Task                       | Times                                                      |
| ------------- | -------------------------- | ---------------------------------------------------------- |
| Google Slides | Open and jump to slide 465 | 3475, 3246, 3570                                           |
| Google Slides | Download a PDF             | 22395.119, 19014.267, 17897.731, 19320.28, 21398.197       |
| Google Slides | Download a PowerPoint file | 5143.06, 5707.388, 6420.918, 9140.878, 6111.533            |
| DeckCraft     | Open and jump to slide 465 | 2429.437, 2441.247, 2426.728                               |
| DeckCraft     | Download a PDF             | 195480.171, 196412.441, 196967.862, 196690.034, 197904.056 |
| DeckCraft     | Download a PowerPoint file | 181.431, 154.433, 159.035, 181.798, 182.023                |

## How we read the opening times

On December 30 a second reader, who didn’t know the earlier results while reading, read the saved recordings of this run again. Times are from the opening input: a mouse press on a link to the deck in Google Slides, and the file handed to the file chooser in DeckCraft. Our script also pressed End during every open, 1.77 to 2.01 seconds after that input, so each time is opening and then jumping to slide 465.

| App           | Round | Last frame | Time (ms) | What ends it                                       |
| ------------- | ----- | ---------- | --------- | -------------------------------------------------- |
| DeckCraft     | 1     | f0012      | 2429      | Thumbnails 464 and 465 are drawn                   |
| DeckCraft     | 2     | f0012      | 2441      | Thumbnails 464 and 465 are drawn                   |
| DeckCraft     | 3     | f0012      | 2427      | Thumbnails 464 and 465 are drawn                   |
| Google Slides | 1     | f0064      | 3475      | The Move-to-folder button appears beside the title |
| Google Slides | 2     | f0068      | 3246      | The Move-to-folder button appears beside the title |
| Google Slides | 3     | f0052      | 3570      | The Move-to-folder button appears beside the title |

We count a control that appears as part of opening. We didn’t count later changes: DeckCraft’s missing-fonts notice closing, Google’s “Saved to Drive” text going away and a tooltip with the slide count fading.

## Replaced Google Slides opening times

| Times (ms)       | Published by                  | Why replaced                                        |
| ---------------- | ----------------------------- | --------------------------------------------------- |
| 2057, 2359, 2218 | #12445, and again from #12887 | They stop before the Move-to-folder button appears. |
| 2057, 2725, 2352 | #12808, until #12887          | They stop before the Move-to-folder button appears. |

Leaving the button out, the second reader got 2157, 2725 and about 2380 ms, with the last thumbnail drawing in rounds 2 and 3. That matches 2725 in the second set, but not its first round, and its third only roughly. Nobody recorded why the first set ended where it did.

## December 28: DeckCraft timed by itself (not used)

Get installs Agent-Native’s own build of 0.20.0 (deckcraft.zip from release v0.2.2425). We timed that build alone on a second Mac mini of the same model. The page doesn’t use these rounds, because the two apps didn’t share one Mac. It made the PDF faster; with these times DeckCraft would score 57.8 (C) instead of 46.2 (D).

| Task                       | Agent-Native’s build                   |
| -------------------------- | -------------------------------------- |
| Open and jump to slide 465 | 2506, 2550, 2467                       |
| Download a PDF             | 100263, 100441, 100577, 100031, 100596 |
| Download a PowerPoint file | 178, 194, 180, 199, 177                |

## December 30: reloading DeckCraft

We reloaded our own build of DeckCraft 0.20.0, with our changes, in Chrome. Our unsaved changes were gone without a warning. The makers don’t host DeckCraft anywhere; their web edition is a download you run yourself, and we didn’t test it here.
