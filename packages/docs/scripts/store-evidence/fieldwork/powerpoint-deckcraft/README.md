# PowerPoint and DeckCraft for Mac

December 27, 2026

We used PowerPoint for Mac 16.118 and DeckCraft’s Mac app 0.20.0 on one Mac with an M4 Max. Both opened fresh copies of the same 66 MB presentation with 31 slides and no speaker notes. We alternated which app went first.

Opening ended when the first slide and the slide list were fully drawn. We read that from the saved screen recordings with one rule for both apps, ignoring DeckCraft’s update notice and PowerPoint’s welcome tip and empty notes pane. The times are the first recorded frame with the finished slide and list, to the nearest millisecond. In round 11, DeckCraft’s notice arrived in the same frame as the finished slide.

Duplicating started with Command-D in PowerPoint and one click on Duplicate Selected Slides in DeckCraft. It ended with the last change to the slide list. For saving, we changed a word throughout the deck, pressed Command-S and waited for the finished file.

Milliseconds in round order

| App                  | Task                          | Rounds           | Times                                  |
| -------------------- | ----------------------------- | ---------------- | -------------------------------------- |
| Microsoft PowerPoint | Open a 31-slide presentation  | 2, 3, 4, 10, 11  | 3133, 2990, 2795, 3551, 3885           |
| Microsoft PowerPoint | Duplicate all 31 slides       | 5, 7, 10, 13, 14 | 3127.3, 3135.1, 1536.0, 1604.5, 1735.6 |
| Microsoft PowerPoint | Save the changed presentation | 2, 3, 4          | 604.3, 682.6, 653.3                    |
| DeckCraft            | Open a 31-slide presentation  | 2, 3, 4, 10, 11  | 2786, 2848, 962, 2730, 3058            |
| DeckCraft            | Duplicate all 31 slides       | 5, 7, 10, 13, 14 | 579.5, 598.8, 574.3, 550.7, 572.0      |
| DeckCraft            | Save the changed presentation | 2, 3, 4          | 1465.2, 1313.3, 1292.1                 |

## What we left out

- Other work was running on this Mac. Before each timed job we wanted the processor at least half idle over the previous 10 seconds. Rounds 8 and 9 failed, with PowerPoint’s duplicate at 5,512 and 8,116 ms. Round 6 was incomplete.
- Round 13 is included for duplicating, although the processor was only 40% idle before DeckCraft’s turn. Without it, both grades stay the same. Two more DeckCraft duplicates on a busy Mac took 592.0 and 590.6 ms.
- We used the first five valid rounds for opening. The other three were 2931, 8687 and 3755 ms in PowerPoint and 3313, 2788 and 2879 ms in DeckCraft. Using all eight changes neither grade.
- To the last change anywhere on screen, opening took 4142.1, 3005.8, 3529.5, 3568.2 and 3917.6 ms in PowerPoint and 2978.4, 3730.8, 1036.5, 3754.5 and 3058.1 ms in DeckCraft. Those times include DeckCraft’s update notice.
- Replacing a word throughout the deck took under 0.4 seconds in both apps, too quick to grade.
- Round 1 is not counted because another job was copying files on this Mac.
