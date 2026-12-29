# PowerPoint, DeckCraft web and Open Slide with a 465-slide deck

December 27 and 28, 2026 · PowerPoint for Mac 16.118, DeckCraft web 0.20.0 and `@open-slide/core` 2.6.0 on its development server, on one Mac with an M4 Max (48 GB, macOS 27.2) in Chrome 159.0.8154.113.

## Jobs

- Open and jump to slide 465, and save as a PDF: PowerPoint and DeckCraft's five rounds are the December 27 ones from [the two-app test](../powerpoint-deckcraft-web/README.md). Open Slide ran both on December 28.
- Save a .pptx copy: all three on December 28. The clock starts at the Save click in the save panel.
- The third job was first to duplicate every slide. Open Slide can't, so saving a .pptx copy replaced it, chosen before anyone timed the save. PowerPoint's and DeckCraft's duplicating times (2,334 and 495 ms medians) were already known, and PowerPoint lost that job.
- Open Slide can't open .pptx files. It used a copy of the deck rebuilt from the same slides, and its opening takes one more click. Font embedding was off in PowerPoint's copy, so it saved without a question.

## Times in milliseconds

| App        | Job                        | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 |
| ---------- | -------------------------- | ------: | ------: | ------: | ------: | ------: |
| PowerPoint | Open and jump to slide 465 |    2271 |    2383 |    2297 |    2168 |    2126 |
| DeckCraft  | Open and jump to slide 465 |    3163 |    3217 |    3201 |    3360 |    3206 |
| Open Slide | Open and jump to slide 465 |    3444 |    3459 |    3557 |         |         |
| PowerPoint | Save as a PDF              |    4166 |    4907 |    4287 |    4773 |    4900 |
| DeckCraft  | Save as a PDF              |  219899 |  220932 |  220190 |  221704 |  222179 |
| Open Slide | Save as a PDF              |    8811 |    8758 |    8823 |         |         |
| PowerPoint | Save a .pptx copy          |     450 |     513 |     831 |     570 |     506 |
| DeckCraft  | Save a .pptx copy          |     255 |     385 |     239 |     535 |     312 |
| Open Slide | Save a .pptx copy          |    2286 |    2304 |    2310 |    2398 |    2763 |

PowerPoint scores 92.95 (A), DeckCraft 25.36 (D) and Open Slide 40.74 (D). Save times varied by 74%, 95% and 21% of the median.

## Rounds left out, and what they would change

- Two save rounds were repeated because processor idle differed by more than 10 points between the apps: 577 / 147 / 2391 ms and 1473 / 484 / 2312 ms (PowerPoint / DeckCraft / Open Slide). The limit was set beforehand, but the script worked out each round's difference after the times were recorded.
- PowerPoint's score in other versions: without round 2, 89.33 (B); leaving out any other round, 90.96 to 95.84 (A); first repeated round in place of its repeat, 88.45 (B); second in place of its repeat, 94.76 (A); both in place, 85.05 (B); all seven rounds, 89.74 (B). Both Ds hold in every version.
- Five earlier .pptx rounds aren't used: PowerPoint's clock started after its font question, and the last two ran on a busy Mac.
- Free disk space was logged at the start of each save round, not at each save. The last began 0.1 GB above the 15 GB floor, so its three saves can't be shown to have stayed above it.
- One attempt before the first round saved under a wrong name because something else replaced the shared clipboard. No time was recorded.
