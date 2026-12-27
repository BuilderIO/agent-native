# OmniGraffle and Excalidraw

Excalidraw opened the 2,400-shape drawing in 0.92 seconds. OmniGraffle took 9.80 seconds just to show its window. Duplicating and deleting 10,000 shapes each took over 10 seconds in OmniGraffle and under a second in Excalidraw.

December 27, 2026 · We ran OmniGraffle 7.26.1 and Excalidraw in Chrome 159 on one Mac with macOS 26.6.2. We loaded Excalidraw before going offline. We made the same drawings in each app’s own format. Both apps were already running. Opening ended when OmniGraffle’s window appeared because we couldn’t record its screen. For Excalidraw, we waited for the drawing to appear. That gives OmniGraffle a head start. We repeated opening after an earlier test included starting OmniGraffle.

We selected all 10,000 shapes before starting the clock. We timed from the key press until there were 20,000 shapes or the canvas was empty. We checked OmniGraffle’s selection status and Excalidraw’s canvas. The timing tools were already running, so the clocks exclude script startup and waits. We replaced Move with Delete before round one because moving the selection with one key press timed out in OmniGraffle practice. We dropped PNG export because the apps started writing at different stages of the save dialog. We alternated which app went first and kept all three rounds. Excalidraw’s Delete times ranged from 144 to 191 ms, a spread of 32.4% of the median. The 47 ms difference was within our 100 ms allowance.

Milliseconds in round order. OmniGraffle went first in rounds one and three. Excalidraw went first in round two.

| App         | Job                              | Rounds              |
| ----------- | -------------------------------- | ------------------- |
| OmniGraffle | Open a drawing with 2,400 shapes | 9812, 9802, 9792    |
| OmniGraffle | Duplicate 10,000 shapes          | 10542, 10822, 10417 |
| OmniGraffle | Delete 10,000 shapes             | 13865, 14259, 14325 |
| Excalidraw  | Open a drawing with 2,400 shapes | 914, 917, 923       |
| Excalidraw  | Duplicate 10,000 shapes          | 1066, 983, 981      |
| Excalidraw  | Delete 10,000 shapes             | 191, 144, 145       |
