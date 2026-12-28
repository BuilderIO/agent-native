# PowerPoint for Mac and DeckCraft’s web edition

December 27, 2026

We used PowerPoint for Mac 16.118 and DeckCraft’s web edition 0.20.0 on one Mac with an M4 Max. DeckCraft ran locally in a visible Chrome window with a new profile, and each visit started a fresh Chrome. Both apps opened fresh copies of the same 465-slide presentation without speaker notes. We alternated which app went first and checked a picture of the result after each job.

Opening is two timed steps added together. The first runs from opening the file to the last large change on screen. The second runs from pressing End to the last large change, with slide 465 showing. Duplicating started with Command-D in PowerPoint and a click on Duplicate Selected Slides in DeckCraft, with all slides selected, and ended with the last large change on screen. Both apps then showed 930 slides. The PDF ran from the final click to the complete file on disk.

Milliseconds in round order

| App                  | Task                       | Rounds         | Times                                  | Median | Range / median |
| -------------------- | -------------------------- | -------------- | -------------------------------------- | ------ | -------------- |
| Microsoft PowerPoint | Open and jump to slide 465 | 2, 3, 4, 5, 6  | 2271, 2383, 2297, 2168, 2126           | 2271   | 11.3%          |
| Microsoft PowerPoint | Duplicate all 465 slides   | 2, 3, 4, 5, 6  | 2138, 2001, 3009, 2334, 2340           | 2334   | 43.2%          |
| Microsoft PowerPoint | Save as a PDF              | 6, 7, 8, 9, 10 | 4166, 4907, 4287, 4773, 4900           | 4773   | 15.5%          |
| DeckCraft            | Open and jump to slide 465 | 2, 3, 4, 5, 6  | 3163, 3217, 3201, 3360, 3206           | 3206   | 6.1%           |
| DeckCraft            | Duplicate all 465 slides   | 2, 3, 4, 5, 6  | 562, 506, 495, 460, 473                | 495    | 20.6%          |
| DeckCraft            | Save as a PDF              | 6, 7, 8, 9, 10 | 219899, 220932, 220190, 221704, 222179 | 220932 | 1%             |

PowerPoint scores 63.41 and DeckCraft 25.36.

## PDFs

- PowerPoint offers two kinds of PDF. We counted “Best for printing”, which it makes on the Mac. Each file’s details name macOS as its maker.
- In rounds 1 to 5 our click missed that choice, so Microsoft’s online service made the file. Those times depend on the connection and aren’t counted. In rounds 2 to 5 they were 25643, 19567, 57826, 49329 ms. With them, both letters stay the same.
- DeckCraft’s PDFs in rounds 2 to 5 worked, taking 220774, 222049, 221935, 222255 ms. We count the rounds in which PowerPoint also made its file on the Mac.
- All counted PDFs had 465 pages. PowerPoint’s were about 47 MB and DeckCraft’s 394 MB.

## What we left out

- Round 1 isn’t counted. Heavy work on this Mac overlapped PowerPoint’s half only.
- We repeated rounds 2, 4, 5 and 8 after interruptions: someone used the Mac, another app’s message covered the window, an export box was left open or the disk ran low because of another job. We kept those partial times but didn’t count them.
- Saving a change and undoing the duplicate took under one second in both apps, too quick to grade.
- Other work was running on this Mac. We started a job only when the processor was at least half idle.
- After the test we recorded one more opening in each app to check where our timer stops. PowerPoint took 3,793 ms, because its slide list kept redrawing longer than usual, and DeckCraft 3,255 ms. We don’t count them, and they wouldn’t change either letter.
