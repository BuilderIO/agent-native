# Moving, grouping and restoring 560 pictures

December 26, 2026

**Excalidraw and tldraw both felt quick.** Every action took less than a third of a second in both. The only difference that cost tldraw points was restoring 560 deleted pictures, which took 0.31 seconds against 0.08 in Excalidraw. AFFiNE took 3.5 seconds to restore them, 7.0 seconds to move them and 12.1 seconds to group them. Smaller boards may feel the same in all three.

The grades on the tldraw comparison are Excalidraw A (100), tldraw B (83.8) and AFFiNE D (2.7). The ranking and comparisons with Miro, Lucidchart and OmniGraffle keep Excalidraw’s [seating-chart result](../tldraw-excalidraw/README.md).

## What we tested

We used the public web apps in Chrome 159.0.8154.113 on one Apple M4 Mac with 10 CPU cores, 16 GB of memory and macOS 27.2.1. We opened one editor at a time in a fresh browser profile, stayed signed out and took the tab offline after loading. We used AFFiNE’s local Edgeless board. The results cover work on the loaded board. They say nothing about site loading, drawing by hand or collaboration.

Each board contained the same 560 different PNGs, 256 by 160 pixels each. Each picture showed its number in ten blue or orange stripes inside a navy border. We arranged them in seven blocks across and four down, with four columns and five rows per block. We kept the same picture centers in a 1360 by 773 pixel browser view. The editors’ zoom steps gave us pictures about 32 by 20 pixels in AFFiNE, 31 by 19 in tldraw and 26 by 16 in Excalidraw. We checked all 5,600 stripe colors at their expected positions. The check caught pictures covered by a toolbar during setup and rejected an empty board.

1. We selected and deleted everything before starting the clock. We timed Command-Z until all 560 pictures were back in place.
2. With everything selected, we timed a drag 26 pixels right and 12 down, from pressing the mouse button to the entire sheet settling in the new position after release.
3. We timed Command-G until the board showed one group with the pictures still in place. We then cleared the selection and clicked one picture to check that the group selected together.

The clock included freezes. We used Chrome’s timestamp for the first finished picture that stayed correct and waited for two more browser animation frames. A freeze lasting over a second starting in the next two seconds would count through recovery. We excluded the wait to confirm a stable picture. The browser sent frames when the picture changed. We checked page animation callbacks during gaps and stopped on loss of tab focus. A second AI reader picked all nine first-round ends from shuffled board pictures without seeing the times. All nine picks matched.

## Times in milliseconds

| Editor     | Action                     |      Round 1 |      Round 2 |      Round 3 |       Median |
| ---------- | -------------------------- | -----------: | -----------: | -----------: | -----------: |
| tldraw     | Undo deleting 560 pictures |   306.980469 |    309.82666 |    313.65918 |    309.82666 |
| tldraw     | Move all 560 pictures      |   113.773193 |   119.957275 |    95.629395 |   113.773193 |
| tldraw     | Group all 560 pictures     |       70.875 |    63.311768 |    45.655762 |    63.311768 |
| Excalidraw | Undo deleting 560 pictures |    94.834961 |    82.119629 |    67.984375 |    82.119629 |
| Excalidraw | Move all 560 pictures      |     88.74585 |    90.896973 |    79.878906 |     88.74585 |
| Excalidraw | Group all 560 pictures     |    62.837891 |    56.705566 |    62.543701 |    62.543701 |
| AFFiNE     | Undo deleting 560 pictures |  3560.884033 |  3537.846436 |  3539.562256 |  3539.562256 |
| AFFiNE     | Move all 560 pictures      |  6982.416504 |  6940.270264 |  7006.468994 |  6982.416504 |
| AFFiNE     | Group all 560 pictures     | 12086.053223 | 12116.775146 | 12186.146484 | 12116.775146 |

We ran AFFiNE, tldraw and Excalidraw in that order, then tldraw, Excalidraw and AFFiNE, then Excalidraw, AFFiNE and tldraw. Each editor went first once. We practised every job separately before counting.

All three jobs count only because AFFiNE needed over a second for each. For each job we gave full credit up to the fastest median plus 100 milliseconds. We divided each median by that full-credit time, floored the ratio at one and divided 100 by the geometric mean of the three ratios.

The spread exceeded 15% for moving and grouping in tldraw and restoring in Excalidraw. Even using every combination of the fastest and slowest recorded times left the letters unchanged. The rule requires both a spread over 15% and a possible letter change, so we stopped after three rounds. Leaving out any one round also kept all three jobs eligible and all three grades unchanged.

## Identifying the web editions

We recorded the SHA-256 of the JSON array of sorted nonempty script URLs without query strings at load. The same identifiers appeared in every round.

| Site           | Script list SHA-256                                              |
| -------------- | ---------------------------------------------------------------- |
| app.affine.pro | 24ecded46b195731a0534dc664b259c4b361a23d6d92bd2939d3429f0eb7aa09 |
| www.tldraw.com | b83bd196804254227ecaebbf97c327f65e3ddb91d3e05e58b21ab0c2256f3086 |
| excalidraw.com | 235c2b6d3bdcd2756a11956cad60926f59acc6f68e76af6bf93050f20f76f90c |
