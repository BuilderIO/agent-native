# PowerPoint, DeckCraft web and Open Slide with a 465-slide deck

December 30, 2026 · PowerPoint for Mac 16.118, DeckCraft web 0.20.0 and `@open-slide/core` 2.6.0 on its development server, on one Mac with an M4 Max (48 GB, macOS 27.2) in Chrome 159.0.8154.113. One session, 16:59 to 18:13 Pacific. All five rounds counted and nothing was dropped.

## Jobs and clocks

- Open and jump to slide 465: open the deck, then press End, timed as two steps and added. Open Slide takes one more click. Each step ends when the result is complete and readable and every visible thumbnail is sharp.
- Save as a PDF and save a .pptx copy: from the final click to the file's last write.
- Keys count from the key going down and clicks from the button's release.
- All three apps started fresh for every round. In the previous test PowerPoint was already running. No app duplicated or undid anything before its PDF.
- Order: PowerPoint, DeckCraft, Open Slide, rotating each round.

## Times in milliseconds

| App        | Job                        | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 |
| ---------- | -------------------------- | ------: | ------: | ------: | ------: | ------: |
| PowerPoint | Open and jump to slide 465 |    2790 |    3250 |    3126 |    2928 |    3201 |
| DeckCraft  | Open and jump to slide 465 |    2975 |    2950 |    3094 |    2962 |    3004 |
| Open Slide | Open and jump to slide 465 |    3340 |    3510 |    3366 |    3348 |    3383 |
| PowerPoint | Save as a PDF              |    3723 |    4032 |    3796 |    3625 |    3915 |
| DeckCraft  | Save as a PDF              |  207668 |  207982 |  205667 |  210847 |  207237 |
| Open Slide | Save as a PDF              |    8620 |    9056 |    8686 |    8542 |    8790 |
| PowerPoint | Save a .pptx copy          |     481 |     528 |     460 |     583 |     585 |
| DeckCraft  | Save a .pptx copy          |     231 |     321 |     272 |     241 |     289 |
| Open Slide | Save a .pptx copy          |    2119 |    2182 |    2124 |    2217 |    2308 |

PowerPoint scores 88.50 (B), DeckCraft 26.57 (D) and Open Slide 41.19 (D). Without round 4, PowerPoint scores 90.31 (A).

## Other readings

| Reading                                                   | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 |
| --------------------------------------------------------- | ------: | ------: | ------: | ------: | ------: |
| PowerPoint open, nothing masked                           |    3156 |    3392 |    3309 |    3295 |    3359 |
| DeckCraft open, nothing masked                            |   11225 |   11188 |   11302 |   11162 |   11204 |
| Open Slide open, nothing masked                           |    6190 |    3719 |    6216 |    6132 |    6208 |
| PowerPoint open, ribbon Copilot button counted            |    2948 |    3375 |    3268 |    3070 |    3493 |
| PowerPoint open, app already running                      |    1765 |    1838 |    1797 |    1945 |    1984 |
| PowerPoint .pptx, finished file first seen under its name |     447 |     436 |     440 |     396 |     431 |
| DeckCraft .pptx, finished file first seen under its name  |     769 |     790 |     812 |     910 |     826 |
| Open Slide .pptx, finished file first seen under its name |    2627 |    2696 |    2599 |    2701 |    2783 |

## What the graded times leave out

Named in the rule before the first round: scrollbar fades, the pointer, hover highlights, notices that go away by themselves (DeckCraft's missing-font notice stays up about 10 seconds) and PowerPoint's button that fades in over the slide.

Added after the times had been seen: Chrome's "Sign in" button shrinking, which belongs to the browser, and a patch of desktop behind PowerPoint's window.

With nothing masked, PowerPoint scores 88.98, DeckCraft 17.87 and Open Slide 34.79. With saves ending when the finished file first appears, PowerPoint scores 99.45 (A), DeckCraft 24.39 and Open Slide 45.70.
