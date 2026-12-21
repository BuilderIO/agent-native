# Navigating a three-slide deck

December 21, 2026 · Apple M4 Max · macOS 27.2 · [All 24 measurements in milliseconds](powerpoint-open-slide.json)

| Editor task                              | PowerPoint for Mac median | Open Slide median | Valid pairs |
| ---------------------------------------- | ------------------------: | ----------------: | ----------: |
| Click the first thumbnail from slide 3   |                 81.471 ms |         80.300 ms |      6 of 6 |
| Press Down Arrow from slide 1 to slide 2 |                 59.806 ms |         50.087 ms |      6 of 6 |

The median gaps of 1.17 ms and 9.72 ms were smaller than even the shortest intervals between successive captures for the respective tasks, 13.76 ms and 12.86 ms. We couldn’t resolve a speed difference. This two-editor check leaves out DeckCraft and carries no performance grade.

## Deck and setup

We made a new deck in the local Store build of Open Slide 2.6.0 in Chrome 159.0.8154.108. We replaced the starter text, removed the starter note, saved each slide and exported an editable PPTX. We reopened the original deck in Open Slide and opened the export in PowerPoint for Mac 16.118 (26121439). We matched all 32 served assets to the local build. Both editors used 1,402 × 1,078 point windows with the thumbnail sidebar visible and formatting pane closed.

The deck contained three 16:9 slides with no transitions. Each had three editable text blocks. We verified the exported file and checked the text order and line breaks in both editors. Canvas scaling and font rendering differed. This test does not establish export fidelity.

| Slide | Label | Title       | Subtitle      |
| ----- | ----- | ----------- | ------------- |
| 1     | A01   | North ridge | Amber marker  |
| 2     | B02   | East harbor | Blue beacon   |
| 3     | C03   | South trail | Green lantern |

## Timing and controls

For the thumbnail jump we put the pointer over the first thumbnail before timing and started on mouse down. The timer includes a 25 ms click. For the keyboard task we selected thumbnail 1 and started on Down Arrow dispatch. Both tasks used a monotonic clock and stopped when two consecutive ScreenCaptureKit captures matched the target. The measured 660 × 350 point region contained all three text blocks. We checked each editor against its own reference images.

We excluded one warmup pair per task. PowerPoint went first in odd thumbnail pairs and even keyboard pairs. The arrays follow pair order. Each median averages the third and fourth values after sorting. We kept every measured pair regardless of speed.

We required the expected foreground app, matching starting and ending slides, a delayed confirmation, normal memory pressure and unchanged page-out and swap counters. All 84 starting, final and delayed images, including warmups, matched their references exactly. Times include screen capture and verification overhead. They exclude setup, delayed confirmation, launch, authoring, export and slideshow playback.
