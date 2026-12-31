# Pitch and DeckCraft on 465 slides

December 27, 2026

We used one 465-slide PowerPoint file in both apps in Chrome 159.0.8154.113 on a Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. The file is 51.5 MB. It repeats the 93-slide deck from our [December 26 test](../pitch-deck-pair/README.md) five times. Pitch worked online, with the file already imported. DeckCraft web 0.20.0 ran from a copy on that Mac and opened the file from its disk.

Milliseconds in round order

| App       | Task                        | Times            |
| --------- | --------------------------- | ---------------- |
| Pitch     | Open a 465-slide deck       | 932, 958, 973    |
| Pitch     | Jump to slide 465           | 1613, 1621, 1623 |
| Pitch     | Duplicate all 465 slides    | 2240, 2232, 2261 |
| Pitch     | Undo duplicating 465 slides | 2132, 2513, 2153 |
| DeckCraft | Open a 465-slide deck       | 1793, 1795, 1834 |
| DeckCraft | Jump to slide 465           | 583, 659, 527    |
| DeckCraft | Duplicate all 465 slides    | 403, 474, 422    |
| DeckCraft | Undo duplicating 465 slides | 359, 330, 336    |

## How we timed it

- Opening started with the click that opened the deck, from Pitch's deck list or DeckCraft's file picker. It ended when slide 1 and the slide list beside it were fully drawn.
- Jumping started when we pressed End. It ended when slide 465 and the slide list were fully drawn.
- We selected all 465 slides before the clock started. We duplicated them with Command-D in Pitch, and with copy and paste in DeckCraft. Undo was one shortcut in both.
- Every time ends at the last change in the slide and slide list. The quiet wait we used to confirm that isn't in the time.
- After duplicating we checked for 930 slides, and after undoing for 465.

## What to know

- In the first runs, opening and jumping were recorded together, and a wait in our script got into Pitch's times. We timed those two jobs again, three rounds each in both apps, and use only the new times.
- Pitch's times for undoing varied by more than 15%, as did DeckCraft's for jumping and duplicating, so we ran a fourth round. It gave Pitch 1019, 1613, 2230 and 2145 ms and DeckCraft 1801, 647, 413 and 333 ms, in the order of the table. The table and grades use the first three. Counting the fourth gives the same letters. We didn't run a fifth. Whatever its times, Pitch would score 37.3 to 38.5 and DeckCraft 87.5 to 87.9.
- We read Pitch's opening times again. A second reader confirmed 932, 958 and 973 ms for the first three rounds, and we read the fourth, 1019 ms, the same way. Our earlier readings were 1495, 1235, 1454 and 1546 ms.
- Pitch also redraws some faint edges late. A second reader compared stills of each round at full size, before and after, and saw no difference, so opening stays at 958 ms. The reader had already seen the earlier times and the size of the change, and only the order of each pair was hidden. Stills can’t rule out a faint shimmer in live playback.
- Three Pitch attempts opened the wrong deck or missed a click. We threw them out and ran them again.
- We tried 465 slides as repeated links to the same slides first. DeckCraft opened those as 93, so we made real copies.
