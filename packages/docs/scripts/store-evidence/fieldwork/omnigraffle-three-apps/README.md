# OmniGraffle, Excalidraw and Graphviz Online

December 28, 2026, 03:04 to 03:10 PT. One Mac mini (Macmini9,1, M1, 16 GB), macOS 26.6.2, 1920 × 1080, Chrome 159 at 60% zoom. OmniGraffle 7.26.1 (existing trial), excalidraw.com build 2026-12-17-6917251 and the live dreampuf.github.io/GraphvizOnline. A 20 × 15 grid graph with 300 nodes and 450 connections.

Each time ran to the last visible canvas change on a ScreenCaptureKit stream, after 3.5 quiet seconds. The order was OmniGraffle, Excalidraw, Graphviz; then Excalidraw, Graphviz, OmniGraffle; then Graphviz, OmniGraffle, Excalidraw. All 27 checks passed (300 labels, 450 connections after every job).

## Times in milliseconds, in round order

| App             | Job                                                 | Round 1 | Round 2 | Round 3 |
| --------------- | --------------------------------------------------- | ------: | ------: | ------: |
| OmniGraffle     | Open a flowchart with 300 nodes and 450 connections |    1426 |    1434 |    1412 |
| OmniGraffle     | Change one label in a 300-node flowchart            |     159 |     162 |     158 |
| OmniGraffle     | Replace the flowchart with a second 300-node graph  |     426 |     425 |     434 |
| Excalidraw      | Open a flowchart with 300 nodes and 450 connections |     604 |     602 |     600 |
| Excalidraw      | Change one label in a 300-node flowchart            |     161 |     169 |     161 |
| Excalidraw      | Replace the flowchart with a second 300-node graph  |     395 |     403 |     392 |
| Graphviz Online | Open a flowchart with 300 nodes and 450 connections |     280 |     293 |     277 |
| Graphviz Online | Change one label in a 300-node flowchart            |    1694 |    1703 |    1677 |
| Graphviz Online | Replace the flowchart with a second 300-node graph  |    1705 |    1693 |    1687 |

Excalidraw scores 85.8 (B), OmniGraffle 64.4 (C) and Graphviz Online 35.5 (D).

## Limits

- Open is not identical: OmniGraffle and Excalidraw took Return on the file panel. Graphviz Online has no file open, so it took Return on an address carrying the graph.
- The label clock starts at typing with node 150 already selected. OmniGraffle and Excalidraw typed "New 150" and Escape; Graphviz Online typed "New" over "Node". About 108 ms of the first two is the scripted typing.
- Replace: select all, delete and paste objects, or select all and paste DOT text.
- Excalidraw's arrows are not bound to its boxes; connections were checked by geometry. Graphviz lays out the grid itself.
- The websites were live, and cached after one practice turn.
- These times can't be compared with the Graphviz and Mermaid test on Linux.
