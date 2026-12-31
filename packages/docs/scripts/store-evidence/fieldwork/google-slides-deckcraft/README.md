# Google Slides and DeckCraft

December 27, 2026

We opened fresh copies of the same 465-slide PowerPoint presentation in Chrome 159 on one Mac. Google Slides ran online and DeckCraft web 0.20.0 ran locally. Google converted the file before timing and lost 310 slide numbers. DeckCraft substituted fonts. We stopped when the last slide and its logo appeared with its thumbnail selected. For exports we timed through the completed download. We retried a placeholder PDF from Google in round one. All 20 completed exports had 465 pages or slides and matched the text each app had imported. We alternated which app went first, starting with Google. We ran three rounds and added two for both exports because times varied by more than 15%. Google’s PowerPoint download included the network wait and ranged from 5.1 to 9.1 seconds. The range divided by the median was 65.4% for that download, 23.3% for Google’s PDF, 28.4% for its opening and 15.2% for DeckCraft’s PowerPoint file.

Milliseconds in round order

| App           | Task                       | Times                                                      |
| ------------- | -------------------------- | ---------------------------------------------------------- |
| Google Slides | Open and jump to slide 465 | 2056.697, 2725, 2352                                       |
| Google Slides | Download a PDF             | 22395.119, 19014.267, 17897.731, 19320.28, 21398.197       |
| Google Slides | Download a PowerPoint file | 5143.06, 5707.388, 6420.918, 9140.878, 6111.533            |
| DeckCraft     | Open and jump to slide 465 | 2429.437, 2441.247, 2426.728                               |
| DeckCraft     | Download a PDF             | 195480.171, 196412.441, 196967.862, 196690.034, 197904.056 |
| DeckCraft     | Download a PowerPoint file | 181.431, 154.433, 159.035, 181.798, 182.023                |

DeckCraft scores 46.2 (D) and Google Slides 35.8 (D). On December 30, 2026, we corrected Google Slides’ second and third opening times, and a second reader confirmed all three.

## December 28: DeckCraft timed by itself (not used)

Get installs Agent-Native’s own build of 0.20.0 (deckcraft.zip from release v0.2.2425). We timed that build alone on a second Mac mini of the same model. The page doesn’t use these rounds, because the two apps didn’t share one Mac. It made the PDF faster; with these times DeckCraft would score 57.4 (C) instead of 46.2 (D).

| Task                       | Agent-Native’s build                   |
| -------------------------- | -------------------------------------- |
| Open and jump to slide 465 | 2506, 2550, 2467                       |
| Download a PDF             | 100263, 100441, 100577, 100031, 100596 |
| Download a PowerPoint file | 178, 194, 180, 199, 177                |
